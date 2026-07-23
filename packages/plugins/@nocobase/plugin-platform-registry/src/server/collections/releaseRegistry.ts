/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { defineCollection } from '@nocobase/database';

export default defineCollection({
  dumpRules: {
    group: 'required',
  },
  migrationRules: ['overwrite', 'schema-only'],
  shared: true,
  name: 'releaseRegistry',
  dataCategory: 'system',
  createdBy: true,
  updatedBy: true,
  logging: true,
  indexes: [
    {
      unique: true,
      fields: ['applicationId', 'version'],
    },
  ],
  fields: [
    {
      name: 'id',
      type: 'bigInt',
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
      interface: 'id',
    },
    {
      name: 'key',
      type: 'uuid',
      allowNull: false,
      unique: true,
      interface: 'uuid',
    },
    {
      name: 'version',
      type: 'string',
      allowNull: false,
      interface: 'input',
      uiSchema: {
        type: 'string',
        title: '{{t("Version")}}',
        'x-component': 'Input',
        required: true,
      },
    },
    {
      name: 'status',
      type: 'string',
      allowNull: false,
      defaultValue: 'pending',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Status")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Pending")}}', value: 'pending' },
          { label: '{{t("Approved")}}', value: 'approved' },
          { label: '{{t("Deployed")}}', value: 'deployed' },
          { label: '{{t("Rolled back")}}', value: 'rolled_back' },
          { label: '{{t("Failed")}}', value: 'failed' },
        ],
      },
    },
    {
      name: 'notes',
      type: 'text',
      interface: 'textarea',
    },
    {
      // Reference to the packaged application artifact (e.g. .nbdump path or
      // object-storage key). The artifact itself is not stored in this row.
      name: 'packageRef',
      type: 'string',
      interface: 'input',
    },
    {
      name: 'deployedAt',
      type: 'date',
      interface: 'datetime',
    },
    {
      name: 'application',
      type: 'belongsTo',
      target: 'applicationRegistry',
      foreignKey: 'applicationId',
      interface: 'obo',
      onDelete: 'RESTRICT',
    },
    {
      name: 'environment',
      type: 'belongsTo',
      target: 'environmentRegistry',
      foreignKey: 'environmentId',
      interface: 'obo',
      onDelete: 'RESTRICT',
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
    },
  ],
});
