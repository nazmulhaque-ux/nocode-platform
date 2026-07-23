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
  name: 'organizations',
  dataCategory: 'system',
  createdBy: true,
  updatedBy: true,
  logging: true,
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
      // Stable public identifier, safe to expose in URLs and packages.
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
      unique: true,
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
      uiSchema: {
        type: 'string',
        title: '{{t("Description")}}',
        'x-component': 'Input.TextArea',
      },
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
      name: 'owner',
      type: 'belongsTo',
      target: 'users',
      foreignKey: 'ownerId',
      interface: 'obo',
      uiSchema: {
        type: 'object',
        title: '{{t("Owner")}}',
        'x-component': 'AssociationField',
      },
    },
    {
      name: 'workspaces',
      type: 'hasMany',
      target: 'workspaces',
      foreignKey: 'organizationId',
      sourceKey: 'id',
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
    },
  ],
});
