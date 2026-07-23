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
  name: 'workspaces',
  dataCategory: 'system',
  createdBy: true,
  updatedBy: true,
  logging: true,
  indexes: [
    {
      unique: true,
      fields: ['organizationId', 'slug'],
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
      name: 'name',
      type: 'string',
      allowNull: false,
      interface: 'input',
      uiSchema: {
        type: 'string',
        title: '{{t("Name")}}',
        'x-component': 'Input',
        required: true,
      },
    },
    {
      name: 'slug',
      type: 'string',
      allowNull: false,
      interface: 'input',
      uiSchema: {
        type: 'string',
        title: '{{t("Slug")}}',
        'x-component': 'Input',
        required: true,
      },
    },
    {
      name: 'description',
      type: 'text',
      interface: 'textarea',
    },
    {
      name: 'status',
      type: 'string',
      allowNull: false,
      defaultValue: 'active',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Status")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Active")}}', value: 'active' },
          { label: '{{t("Suspended")}}', value: 'suspended' },
          { label: '{{t("Archived")}}', value: 'archived' },
        ],
      },
    },
    {
      name: 'organization',
      type: 'belongsTo',
      target: 'organizations',
      foreignKey: 'organizationId',
      interface: 'obo',
      onDelete: 'RESTRICT',
    },
    {
      name: 'owner',
      type: 'belongsTo',
      target: 'users',
      foreignKey: 'ownerId',
      interface: 'obo',
    },
    {
      name: 'applications',
      type: 'hasMany',
      target: 'applicationRegistry',
      foreignKey: 'workspaceId',
      sourceKey: 'id',
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
    },
  ],
});
