/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { createHash } from 'crypto';
import type { AuditLog, AuditLogger } from '@nocobase/server';
import type Database from '@nocobase/database';
import type { LockManager } from '@nocobase/lock-manager';
import type { SystemLogger } from '@nocobase/logger';

export const AUDIT_TRAIL_COLLECTION = 'auditTrail';
export const GENESIS_HASH = '0'.repeat(64);
const APPEND_LOCK_KEY = 'audit-trail:append';
const APPEND_LOCK_TTL = 10_000;

/** Fields that are bound into the tamper-evidence hash, in a fixed order. */
const HASHED_FIELDS = [
  'uuid',
  'dataSource',
  'resource',
  'action',
  'requestSource',
  'sourceCollection',
  'sourceRecordUK',
  'targetCollection',
  'targetRecordUK',
  'userId',
  'roleName',
  'ip',
  'ua',
  'status',
] as const;

/**
 * Deterministic JSON: object keys sorted recursively so the same logical value
 * always serialises to the same string (and therefore the same hash),
 * regardless of key insertion order.
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  const entries = Object.keys(value as Record<string, unknown>)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify((value as Record<string, unknown>)[key])}`);
  return `{${entries.join(',')}}`;
}

export interface AuditRecordContent {
  uuid?: string;
  dataSource?: string;
  resource?: string;
  action?: string;
  requestSource?: string;
  sourceCollection?: string;
  sourceRecordUK?: string;
  targetCollection?: string;
  targetRecordUK?: string;
  userId?: string;
  roleName?: string;
  ip?: string;
  ua?: string;
  status?: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

/**
 * Compute the SHA-256 hash that links a record into the chain. The hash covers
 * the record content, its createdAt timestamp, its serialised metadata and the
 * previous record's hash, so any change to content or to chain position is
 * detectable.
 */
export function computeRecordHash(content: AuditRecordContent, prevHash: string): string {
  const payload: Record<string, unknown> = { prevHash, createdAt: content.createdAt };
  for (const field of HASHED_FIELDS) {
    payload[field] = content[field] ?? null;
  }
  payload.metadata = content.metadata ?? null;
  return createHash('sha256').update(stableStringify(payload)).digest('hex');
}

export interface VerifyResult {
  valid: boolean;
  checked: number;
  brokenAtSeq?: number;
  reason?: string;
}

/**
 * Durable, append-only, hash-chained implementation of the core AuditLogger.
 *
 * Appends are serialised through the lock manager so the chain stays
 * consistent even though AuditManager emits log() calls without awaiting them,
 * and across instances when a distributed lock adapter (e.g. Redis) is
 * configured. A logging failure is swallowed (logged to the app logger) so it
 * can never take down the request that triggered it.
 */
export class DatabaseAuditLogger implements AuditLogger {
  constructor(
    private readonly db: Database,
    private readonly lockManager: LockManager,
    private readonly logger?: SystemLogger,
  ) {}

  async log(auditLog: AuditLog): Promise<void> {
    try {
      await this.lockManager.runExclusive(
        APPEND_LOCK_KEY,
        async () => {
          const repo = this.db.getRepository(AUDIT_TRAIL_COLLECTION);
          const last = await repo.findOne({ sort: ['-seq'] });
          const prevHash = last ? (last.get('hash') as string) : GENESIS_HASH;
          const createdAt = new Date().toISOString();
          const content: AuditRecordContent = {
            uuid: auditLog.uuid,
            dataSource: auditLog.dataSource,
            resource: auditLog.resource,
            action: auditLog.action,
            requestSource: auditLog.requestSource,
            sourceCollection: auditLog.sourceCollection,
            sourceRecordUK: auditLog.sourceRecordUK,
            targetCollection: auditLog.targetCollection,
            targetRecordUK: auditLog.targetRecordUK,
            userId: auditLog.userId,
            roleName: auditLog.roleName,
            ip: auditLog.ip,
            ua: auditLog.ua,
            status: auditLog.status,
            metadata: auditLog.metadata,
            createdAt,
          };
          const hash = computeRecordHash(content, prevHash);
          await repo.create({ values: { ...content, prevHash, hash } });
        },
        APPEND_LOCK_TTL,
      );
    } catch (error) {
      this.logger?.error('failed to persist audit trail record', {
        module: 'audit-trail',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Walk the stored chain in order and confirm every record's hash and its
   * link to the preceding record. Tolerates a pruned prefix (retention): the
   * earliest remaining record is treated as an anchor and only its own hash is
   * recomputed, not its link to a now-deleted predecessor.
   */
  async verify(): Promise<VerifyResult> {
    const repo = this.db.getRepository(AUDIT_TRAIL_COLLECTION);
    const records = await repo.find({ sort: ['seq'] });
    let previous: { hash: string } | null = null;
    let checked = 0;

    for (const record of records) {
      const seq = record.get('seq') as number;
      const storedHash = record.get('hash') as string;
      const prevHash = record.get('prevHash') as string;
      const content: AuditRecordContent = {
        uuid: record.get('uuid'),
        dataSource: record.get('dataSource'),
        resource: record.get('resource'),
        action: record.get('action'),
        requestSource: record.get('requestSource'),
        sourceCollection: record.get('sourceCollection'),
        sourceRecordUK: record.get('sourceRecordUK'),
        targetCollection: record.get('targetCollection'),
        targetRecordUK: record.get('targetRecordUK'),
        userId: record.get('userId'),
        roleName: record.get('roleName'),
        ip: record.get('ip'),
        ua: record.get('ua'),
        status: record.get('status'),
        metadata: record.get('metadata'),
        createdAt: this.toIso(record.get('createdAt')),
      };

      const recomputed = computeRecordHash(content, prevHash);
      if (recomputed !== storedHash) {
        return { valid: false, checked, brokenAtSeq: seq, reason: 'record content or hash was modified' };
      }
      if (previous && prevHash !== previous.hash) {
        return { valid: false, checked, brokenAtSeq: seq, reason: 'chain link broken (record inserted or deleted)' };
      }
      previous = { hash: storedHash };
      checked += 1;
    }

    return { valid: true, checked };
  }

  private toIso(value: unknown): string {
    if (value instanceof Date) {
      return value.toISOString();
    }
    return String(value);
  }
}
