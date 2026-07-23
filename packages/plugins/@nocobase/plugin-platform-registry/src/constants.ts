/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

export const NAMESPACE = 'platform-registry';

/** Lowercase URL-safe identifier: letters/digits, single hyphens inside. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Semantic version, optionally with prerelease/build metadata. */
export const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export const ORGANIZATION_STATUSES = ['active', 'suspended', 'archived'] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const WORKSPACE_STATUSES = ['active', 'suspended', 'archived'] as const;
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export const APPLICATION_STATUSES = ['draft', 'active', 'deprecated', 'archived'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_LIFECYCLE_STAGES = ['idea', 'development', 'testing', 'production', 'retired'] as const;
export type ApplicationLifecycleStage = (typeof APPLICATION_LIFECYCLE_STAGES)[number];

export const APPLICATION_CRITICALITIES = ['low', 'medium', 'high', 'critical'] as const;
export type ApplicationCriticality = (typeof APPLICATION_CRITICALITIES)[number];

export const DATA_CLASSIFICATIONS = ['public', 'internal', 'confidential', 'restricted'] as const;
export type DataClassification = (typeof DATA_CLASSIFICATIONS)[number];

export const ENVIRONMENT_TYPES = ['development', 'testing', 'uat', 'staging', 'production', 'dr'] as const;
export type EnvironmentType = (typeof ENVIRONMENT_TYPES)[number];

export const ENVIRONMENT_STATUSES = ['active', 'suspended', 'archived'] as const;
export type EnvironmentStatus = (typeof ENVIRONMENT_STATUSES)[number];

export const RELEASE_STATUSES = ['pending', 'approved', 'deployed', 'rolled_back', 'failed'] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const DEFAULT_ORGANIZATION_SLUG = 'default';
export const DEFAULT_WORKSPACE_SLUG = 'default';
