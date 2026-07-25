/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { Plugin } from '@nocobase/server';
import type { DestroyOptions } from '@nocobase/database';
import { AUDIT_TRAIL_COLLECTION, DatabaseAuditLogger } from './database-audit-logger';

const NAMESPACE = 'audit-trail';
/**
 * Internal option that lets retention pruning delete records while the
 * append-only hooks continue to reject every other update/delete.
 */
const ALLOW_RETENTION_DELETE = '_auditTrailRetentionDelete';

const APPEND_ONLY_MESSAGE =
  'The audit trail is append-only; records cannot be modified or deleted through the API. Use retention pruning for lifecycle management.';

export class PluginAuditTrailServer extends Plugin {
  logger: DatabaseAuditLogger;

  async beforeLoad() {
    // Read-only access for auditors/administrators; no create/update/destroy
    // action is registered, so the trail can only be read via the API.
    this.app.acl.registerSnippet({
      name: `pm.${this.name}`,
      actions: [`${AUDIT_TRAIL_COLLECTION}:list`, `${AUDIT_TRAIL_COLLECTION}:get`, `${AUDIT_TRAIL_COLLECTION}:verify`],
    });
  }

  async load() {
    // Install the durable logger unless another logger is already registered
    // (e.g. a commercial audit plugin), so we never silently override one.
    if (!this.app.auditManager.logger) {
      this.logger = new DatabaseAuditLogger(this.db, this.app.lockManager, this.app.log);
      this.app.auditManager.setLogger(this.logger);
    }

    this.enforceAppendOnly();

    // Only list/get are exposed as resource actions; plus a read-only verify.
    this.app.resourcer.define({
      name: AUDIT_TRAIL_COLLECTION,
      only: ['list', 'get'],
      actions: {
        verify: async (ctx, next) => {
          const result = this.logger
            ? await this.logger.verify()
            : { valid: false, checked: 0, reason: 'audit logger not active' };
          ctx.body = result;
          await next();
        },
      },
    });
  }

  /**
   * Reject every update/delete on the audit trail except retention pruning,
   * which passes the ALLOW_RETENTION_DELETE option. This is defence in depth
   * on top of not exposing write actions over the API.
   */
  private enforceAppendOnly() {
    const reject = () => {
      throw new Error(APPEND_ONLY_MESSAGE);
    };
    this.db.on(`${AUDIT_TRAIL_COLLECTION}.beforeUpdate`, reject);
    this.db.on(`${AUDIT_TRAIL_COLLECTION}.beforeBulkUpdate`, reject);
    this.db.on(`${AUDIT_TRAIL_COLLECTION}.beforeDestroy`, (model, options) => {
      if (!options?.[ALLOW_RETENTION_DELETE]) {
        reject();
      }
    });
    this.db.on(`${AUDIT_TRAIL_COLLECTION}.beforeBulkDestroy`, (options) => {
      if (!options?.[ALLOW_RETENTION_DELETE]) {
        reject();
      }
    });
  }

  /**
   * Delete records older than `before` (retention). Removes an oldest-first
   * prefix of the chain; verify() tolerates this by treating the earliest
   * remaining record as an anchor. Returns the number of records removed.
   */
  async pruneOlderThan(before: Date): Promise<number> {
    const repo = this.db.getRepository(AUDIT_TRAIL_COLLECTION);
    const options: DestroyOptions & Record<string, unknown> = {
      filter: { createdAt: { $lt: before } },
      [ALLOW_RETENTION_DELETE]: true,
    };
    return repo.destroy(options);
  }

  /** i18n namespace for user-facing strings in this plugin. */
  static get namespace() {
    return NAMESPACE;
  }
}

export default PluginAuditTrailServer;
