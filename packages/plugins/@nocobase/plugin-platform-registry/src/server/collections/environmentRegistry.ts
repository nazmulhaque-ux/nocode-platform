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
  name: 'environmentRegistry',
  dataCategory: 'system',
  createdBy: true,
  updatedBy: true,
  logging: true,
  indexes: [
    {
      unique: true,
      fields: ['applicationId', 'slug'],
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
    },
    {
      name: 'slug',
      type: 'string',
      allowNull: false,
      interface: 'input',
    },
    {
      name: 'type',
      type: 'string',
      allowNull: false,
      defaultValue: 'development',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Environment type")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Development")}}', value: 'development' },
          { label: '{{t("Testing")}}', value: 'testing' },
          { label: '{{t("User acceptance testing")}}', value: 'uat' },
          { label: '{{t("Staging")}}', value: 'staging' },
          { label: '{{t("Production")}}', value: 'production' },
          { label: '{{t("Disaster recovery")}}', value: 'dr' },
        ],
      },
    },
    {
      name: 'status',
      type: 'string',
      allowNull: false,
      defaultValue: 'active',
      interface: 'select',
    },
    {
      name: 'description',
      type: 'text',
      interface: 'textarea',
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
      // Non-secret configuration only (base URL, feature flags, connector
      // binding names). Secrets belong in the environment-variables plugin /
      // external secret managers, referenced here by name.
      name: 'config',
      type: 'json',
      defaultValue: {},
    },
  ],
});
