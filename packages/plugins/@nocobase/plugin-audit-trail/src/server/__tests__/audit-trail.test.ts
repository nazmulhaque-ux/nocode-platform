/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import Database from '@nocobase/database';
import type { AuditLog } from '@nocobase/server';
import { createMockServer, MockServer } from '@nocobase/test';
import PluginAuditTrailServer from '../plugin';
import { AUDIT_TRAIL_COLLECTION, computeRecordHash, GENESIS_HASH, stableStringify } from '../database-audit-logger';

const makeLog = (overrides: Partial<AuditLog> = {}): AuditLog => ({
  uuid: 'req-1',
  dataSource: 'main',
  resource: 'users',
  action: 'create',
  userId: '1',
  roleName: 'admin',
  ip: '1.2.3.4',
  ua: 'test-agent',
  status: 200,
  metadata: { request: { body: {} } },
  ...overrides,
});

describe('audit-trail hashing (unit)', () => {
  it('stableStringify is key-order independent', () => {
    expect(stableStringify({ a: 1, b: 2 })).toBe(stableStringify({ b: 2, a: 1 }));
    expect(stableStringify({ a: { y: 1, x: 2 } })).toBe(stableStringify({ a: { x: 2, y: 1 } }));
  });

  it('computeRecordHash is deterministic and sensitive to content and prevHash', () => {
    const content = { ...makeLog(), createdAt: '2026-01-01T00:00:00.000Z' };
    const h1 = computeRecordHash(content, GENESIS_HASH);
    const h2 = computeRecordHash(content, GENESIS_HASH);
    expect(h1).toBe(h2);
    expect(computeRecordHash({ ...content, status: 500 }, GENESIS_HASH)).not.toBe(h1);
    expect(computeRecordHash(content, 'different-prev')).not.toBe(h1);
  });
});

describe('audit-trail plugin', () => {
  let app: MockServer;
  let db: Database;
  let plugin: PluginAuditTrailServer;

  beforeEach(async () => {
    app = await createMockServer({
      plugins: ['field-sort', 'audit-trail'],
    });
    db = app.db;
    plugin = app.pm.get('audit-trail') as PluginAuditTrailServer;
  });

  afterEach(async () => {
    await app.destroy();
  });

  const count = () => db.getRepository(AUDIT_TRAIL_COLLECTION).count();
  const all = () => db.getRepository(AUDIT_TRAIL_COLLECTION).find({ sort: ['seq'] });

  it('registers itself as the audit logger', () => {
    expect(app.auditManager.logger).toBe(plugin.logger);
  });

  it('appends a hash-chained record for each log call', async () => {
    await plugin.logger.log(makeLog({ uuid: 'a' }));
    await plugin.logger.log(makeLog({ uuid: 'b' }));
    await plugin.logger.log(makeLog({ uuid: 'c' }));

    const records = await all();
    expect(records).toHaveLength(3);
    expect(records[0].get('prevHash')).toBe(GENESIS_HASH);
    expect(records[1].get('prevHash')).toBe(records[0].get('hash'));
    expect(records[2].get('prevHash')).toBe(records[1].get('hash'));
    // hashes are unique
    const hashes = records.map((r) => r.get('hash'));
    expect(new Set(hashes).size).toBe(3);
  });

  it('verifies an intact chain', async () => {
    for (let i = 0; i < 5; i++) {
      await plugin.logger.log(makeLog({ uuid: `req-${i}` }));
    }
    const result = await plugin.logger.verify();
    expect(result).toEqual({ valid: true, checked: 5 });
  });

  it('detects content tampering (record modified directly in the database)', async () => {
    for (let i = 0; i < 3; i++) {
      await plugin.logger.log(makeLog({ uuid: `req-${i}`, ip: '1.1.1.1' }));
    }
    // Simulate an attacker with direct DB access editing a row, bypassing the
    // ORM hooks entirely.
    const table = db.getCollection(AUDIT_TRAIL_COLLECTION).getRealTableName(true);
    await db.sequelize.query(`UPDATE ${table} SET ip = '9.9.9.9' WHERE seq = 2`);

    const result = await plugin.logger.verify();
    expect(result.valid).toBe(false);
    expect(result.brokenAtSeq).toBe(2);
    expect(result.reason).toMatch(/modified/i);
  });

  it('detects a deleted record (broken chain link)', async () => {
    for (let i = 0; i < 4; i++) {
      await plugin.logger.log(makeLog({ uuid: `req-${i}` }));
    }
    const table = db.getCollection(AUDIT_TRAIL_COLLECTION).getRealTableName(true);
    await db.sequelize.query(`DELETE FROM ${table} WHERE seq = 2`);

    const result = await plugin.logger.verify();
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/chain link broken/i);
  });

  it('rejects updates and deletes through the ORM (append-only)', async () => {
    await plugin.logger.log(makeLog({ uuid: 'x' }));
    const repo = db.getRepository(AUDIT_TRAIL_COLLECTION);
    const record = await repo.findOne({});
    await expect(repo.update({ filterByTk: record.get('seq'), values: { ip: '0.0.0.0' } })).rejects.toThrow(
      /append-only/i,
    );
    await expect(repo.destroy({ filterByTk: record.get('seq') })).rejects.toThrow(/append-only/i);
    expect(await count()).toBe(1);
  });

  it('prunes an oldest-first prefix for retention and the chain still verifies', async () => {
    for (let i = 0; i < 5; i++) {
      await plugin.logger.log(makeLog({ uuid: `req-${i}` }));
    }
    // Backdate the two oldest records so they fall outside the retention window.
    const table = db.getCollection(AUDIT_TRAIL_COLLECTION).getRealTableName(true);
    await db.sequelize.query(`UPDATE ${table} SET "createdAt" = '2000-01-01 00:00:00' WHERE seq IN (1, 2)`);

    const removed = await plugin.pruneOlderThan(new Date('2010-01-01T00:00:00.000Z'));
    expect(removed).toBe(2);
    expect(await count()).toBe(3);

    const result = await plugin.logger.verify();
    expect(result).toEqual({ valid: true, checked: 3 });
  });

  it('exposes a read-only ACL snippet and no write actions', () => {
    const snippet = app.acl.snippetManager.snippets.get('pm.audit-trail');
    expect(snippet).toBeTruthy();
    expect(snippet.actions).toContain('auditTrail:list');
    expect(snippet.actions).not.toContain('auditTrail:create');
  });
});
