/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { Plugin } from '@nocobase/server';
import type { Model, Transactionable } from '@nocobase/database';
import {
  APPLICATION_CRITICALITIES,
  APPLICATION_LIFECYCLE_STAGES,
  APPLICATION_STATUSES,
  DATA_CLASSIFICATIONS,
  DEFAULT_ORGANIZATION_SLUG,
  DEFAULT_WORKSPACE_SLUG,
  ENVIRONMENT_STATUSES,
  ENVIRONMENT_TYPES,
  ORGANIZATION_STATUSES,
  RELEASE_STATUSES,
  SEMVER_PATTERN,
  SLUG_PATTERN,
  WORKSPACE_STATUSES,
} from '../constants';

const REGISTRY_RESOURCES = [
  'organizations',
  'workspaces',
  'applicationRegistry',
  'environmentRegistry',
  'releaseRegistry',
] as const;

type RegistryResource = (typeof REGISTRY_RESOURCES)[number];

interface EnumRule {
  field: string;
  values: readonly string[];
}

const ENUM_RULES: Record<RegistryResource, EnumRule[]> = {
  organizations: [{ field: 'status', values: ORGANIZATION_STATUSES }],
  workspaces: [{ field: 'status', values: WORKSPACE_STATUSES }],
  applicationRegistry: [
    { field: 'status', values: APPLICATION_STATUSES },
    { field: 'lifecycleStage', values: APPLICATION_LIFECYCLE_STAGES },
    { field: 'criticality', values: APPLICATION_CRITICALITIES },
    { field: 'dataClassification', values: DATA_CLASSIFICATIONS },
  ],
  environmentRegistry: [
    { field: 'type', values: ENVIRONMENT_TYPES },
    { field: 'status', values: ENVIRONMENT_STATUSES },
  ],
  releaseRegistry: [{ field: 'status', values: RELEASE_STATUSES }],
};

/** Children that must be empty before a row may be destroyed. */
const DESTROY_GUARDS: Partial<Record<RegistryResource, { child: string; foreignKey: string }[]>> = {
  organizations: [{ child: 'workspaces', foreignKey: 'organizationId' }],
  workspaces: [{ child: 'applicationRegistry', foreignKey: 'workspaceId' }],
  applicationRegistry: [
    { child: 'environmentRegistry', foreignKey: 'applicationId' },
    { child: 'releaseRegistry', foreignKey: 'applicationId' },
  ],
  environmentRegistry: [{ child: 'releaseRegistry', foreignKey: 'environmentId' }],
};

export class PluginPlatformRegistryServer extends Plugin {
  async beforeLoad() {
    this.app.acl.registerSnippet({
      name: `pm.${this.name}`,
      actions: REGISTRY_RESOURCES.flatMap((resource) => [
        `${resource}:list`,
        `${resource}:get`,
        `${resource}:create`,
        `${resource}:update`,
        `${resource}:destroy`,
      ]),
    });

    this.app.auditManager.registerActions(
      REGISTRY_RESOURCES.flatMap((resource) => [`${resource}:create`, `${resource}:update`, `${resource}:destroy`]),
    );
  }

  async load() {
    for (const resource of REGISTRY_RESOURCES) {
      this.db.on(`${resource}.beforeValidate`, async (model: Model) => {
        this.validateSlug(resource, model);
        this.validateEnums(resource, model);
        if (resource === 'releaseRegistry') {
          this.validateVersion(model);
        }
      });
    }

    for (const [resource, guards] of Object.entries(DESTROY_GUARDS)) {
      this.db.on(`${resource}.beforeDestroy`, async (model: Model, options: Transactionable) => {
        for (const guard of guards) {
          const count = await this.db.getRepository(guard.child).count({
            filter: { [guard.foreignKey]: model.get('id') },
            transaction: options?.transaction,
          });
          if (count > 0) {
            throw new Error(
              `Cannot delete this ${resource} record: ${count} dependent ${guard.child} record(s) exist. Archive it instead, or remove the dependents first.`,
            );
          }
        }
      });
    }
  }

  async install() {
    await this.seedDefaults();
  }

  /**
   * Ensure a default organization/workspace exists so the hierarchy is
   * always navigable. Idempotent — safe to call repeatedly.
   */
  async seedDefaults() {
    const orgRepo = this.db.getRepository('organizations');
    let organization = await orgRepo.findOne({ filter: { slug: DEFAULT_ORGANIZATION_SLUG } });
    if (!organization) {
      organization = await orgRepo.create({
        values: {
          name: 'Default organization',
          slug: DEFAULT_ORGANIZATION_SLUG,
          status: 'active',
        },
      });
    }

    const workspaceRepo = this.db.getRepository('workspaces');
    const workspace = await workspaceRepo.findOne({
      filter: { slug: DEFAULT_WORKSPACE_SLUG, organizationId: organization.get('id') },
    });
    if (!workspace) {
      await workspaceRepo.create({
        values: {
          name: 'Default workspace',
          slug: DEFAULT_WORKSPACE_SLUG,
          status: 'active',
          organizationId: organization.get('id'),
        },
      });
    }
  }

  private validateSlug(resource: RegistryResource, model: Model) {
    const slug = model.get('slug');
    if (slug === undefined || slug === null) {
      return;
    }
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
      throw new Error(
        `Invalid slug "${String(
          slug,
        )}" for ${resource}: use 2-63 lowercase letters, digits or hyphens, starting and ending with a letter or digit.`,
      );
    }
  }

  private validateEnums(resource: RegistryResource, model: Model) {
    for (const rule of ENUM_RULES[resource]) {
      const value = model.get(rule.field);
      if (value === undefined || value === null) {
        continue;
      }
      if (typeof value !== 'string' || !rule.values.includes(value)) {
        throw new Error(
          `Invalid value "${String(value)}" for ${resource}.${rule.field}; allowed values: ${rule.values.join(', ')}.`,
        );
      }
    }
  }

  private validateVersion(model: Model) {
    const version = model.get('version');
    if (version === undefined || version === null) {
      return;
    }
    if (typeof version !== 'string' || !SEMVER_PATTERN.test(version)) {
      throw new Error(`Invalid release version "${String(version)}": expected a semantic version such as 1.2.3.`);
    }
  }
}

export default PluginPlatformRegistryServer;
