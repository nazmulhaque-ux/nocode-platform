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
  name: 'applicationRegistry',
  dataCategory: 'system',
  createdBy: true,
  updatedBy: true,
  logging: true,
  indexes: [
    {
      unique: true,
      fields: ['workspaceId', 'slug'],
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
    },
    {
      name: 'description',
      type: 'text',
      interface: 'textarea',
    },
    {
      name: 'purpose',
      type: 'text',
      interface: 'textarea',
    },
    {
      name: 'status',
      type: 'string',
      allowNull: false,
      defaultValue: 'draft',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Status")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Draft")}}', value: 'draft' },
          { label: '{{t("Active")}}', value: 'active' },
          { label: '{{t("Deprecated")}}', value: 'deprecated' },
          { label: '{{t("Archived")}}', value: 'archived' },
        ],
      },
    },
    {
      name: 'lifecycleStage',
      type: 'string',
      allowNull: false,
      defaultValue: 'idea',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Lifecycle stage")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Idea")}}', value: 'idea' },
          { label: '{{t("Development")}}', value: 'development' },
          { label: '{{t("Testing")}}', value: 'testing' },
          { label: '{{t("Production")}}', value: 'production' },
          { label: '{{t("Retired")}}', value: 'retired' },
        ],
      },
    },
    {
      name: 'criticality',
      type: 'string',
      allowNull: false,
      defaultValue: 'low',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Criticality")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Low")}}', value: 'low' },
          { label: '{{t("Medium")}}', value: 'medium' },
          { label: '{{t("High")}}', value: 'high' },
          { label: '{{t("Critical")}}', value: 'critical' },
        ],
      },
    },
    {
      name: 'dataClassification',
      type: 'string',
      allowNull: false,
      defaultValue: 'internal',
      interface: 'select',
      uiSchema: {
        type: 'string',
        title: '{{t("Data classification")}}',
        'x-component': 'Select',
        enum: [
          { label: '{{t("Public")}}', value: 'public' },
          { label: '{{t("Internal")}}', value: 'internal' },
          { label: '{{t("Confidential")}}', value: 'confidential' },
          { label: '{{t("Restricted")}}', value: 'restricted' },
        ],
      },
    },
    {
      name: 'businessUnit',
      type: 'string',
      interface: 'input',
    },
    {
      name: 'expectedUserCount',
      type: 'integer',
      interface: 'integer',
    },
    {
      name: 'reviewDate',
      type: 'dateOnly',
      interface: 'date',
    },
    {
      name: 'workspace',
      type: 'belongsTo',
      target: 'workspaces',
      foreignKey: 'workspaceId',
      interface: 'obo',
      onDelete: 'RESTRICT',
    },
    {
      name: 'businessOwner',
      type: 'belongsTo',
      target: 'users',
      foreignKey: 'businessOwnerId',
      interface: 'obo',
    },
    {
      name: 'technicalOwner',
      type: 'belongsTo',
      target: 'users',
      foreignKey: 'technicalOwnerId',
      interface: 'obo',
    },
    {
      name: 'dataOwner',
      type: 'belongsTo',
      target: 'users',
      foreignKey: 'dataOwnerId',
      interface: 'obo',
    },
    {
      name: 'environments',
      type: 'hasMany',
      target: 'environmentRegistry',
      foreignKey: 'applicationId',
      sourceKey: 'id',
    },
    {
      name: 'releases',
      type: 'hasMany',
      target: 'releaseRegistry',
      foreignKey: 'applicationId',
      sourceKey: 'id',
    },
    {
      // Compliance requirements, recovery objectives, template source, etc.
      name: 'metadata',
      type: 'json',
      defaultValue: {},
    },
  ],
});
