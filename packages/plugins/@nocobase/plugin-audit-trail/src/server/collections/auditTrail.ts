/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { defineCollection } from '@nocobase/database';

/**
 * Append-only, hash-chained audit records.
 *
 * `seq` gives a strict total order; `hash` is a SHA-256 over the record's
 * content plus the previous record's `hash` (`prevHash`), forming a chain so
 * that deleting, reordering or modifying any record breaks verification of all
 * later records. Records are never updated or deleted through the ORM — the
 * plugin blocks those operations with database hooks.
 */
export default defineCollection({
  dumpRules: {
    group: 'log',
  },
  migrationRules: ['schema-only', 'skip'],
  shared: true,
  name: 'auditTrail',
  dataCategory: 'system',
  // `seq` is the sole primary key; do not let the ORM add its own `id`.
  autoGenId: false,
  createdBy: false,
  updatedBy: false,
  updatedAt: false,
  timestamps: false,
  fields: [
    {
      name: 'seq',
      type: 'bigInt',
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    // The request id from the core AuditManager (not unique — one request can
    // in principle emit multiple audited actions).
    { name: 'uuid', type: 'string', index: true },
    { name: 'dataSource', type: 'string' },
    { name: 'resource', type: 'string', index: true },
    { name: 'action', type: 'string', index: true },
    { name: 'requestSource', type: 'string' },
    { name: 'sourceCollection', type: 'string' },
    { name: 'sourceRecordUK', type: 'string' },
    { name: 'targetCollection', type: 'string' },
    { name: 'targetRecordUK', type: 'string' },
    { name: 'userId', type: 'string', index: true },
    { name: 'roleName', type: 'string' },
    { name: 'ip', type: 'string' },
    { name: 'ua', type: 'text' },
    { name: 'status', type: 'integer' },
    { name: 'metadata', type: 'json' },
    { name: 'createdAt', type: 'date', index: true },
    // Tamper-evidence chain.
    { name: 'prevHash', type: 'string' },
    { name: 'hash', type: 'string', unique: true },
  ],
});
