/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import Database from '@nocobase/database';
import { createMockServer, MockServer } from '@nocobase/test';
import PluginPlatformRegistryServer from '../plugin';

describe('platform-registry', () => {
  let app: MockServer;
  let db: Database;

  beforeEach(async () => {
    app = await createMockServer({
      plugins: ['field-sort', 'users', 'platform-registry'],
    });
    db = app.db;
  });

  afterEach(async () => {
    await app.destroy();
  });

  describe('collections', () => {
    it.each(['organizations', 'workspaces', 'applicationRegistry', 'environmentRegistry', 'releaseRegistry'])(
      'defines the %s collection',
      (name) => {
        expect(db.getCollection(name)).toBeTruthy();
      },
    );
  });

  describe('seeding', () => {
    it('creates a default organization and workspace on install', async () => {
      const organization = await db.getRepository('organizations').findOne({ filter: { slug: 'default' } });
      expect(organization).toBeTruthy();
      expect(organization.get('status')).toBe('active');
      expect(organization.get('key')).toMatch(/^[0-9a-f-]{36}$/);

      const workspace = await db.getRepository('workspaces').findOne({
        filter: { slug: 'default', organizationId: organization.get('id') },
      });
      expect(workspace).toBeTruthy();
    });

    it('is idempotent', async () => {
      const plugin = app.pm.get('platform-registry') as PluginPlatformRegistryServer;
      await plugin.seedDefaults();
      await plugin.seedDefaults();
      const count = await db.getRepository('organizations').count({ filter: { slug: 'default' } });
      expect(count).toBe(1);
    });
  });

  describe('validation', () => {
    it('rejects invalid slugs', async () => {
      await expect(
        db.getRepository('organizations').create({ values: { name: 'Bad', slug: 'Bad Slug!' } }),
      ).rejects.toThrow(/Invalid slug/);
    });

    it('accepts valid slugs', async () => {
      const org = await db.getRepository('organizations').create({ values: { name: 'Acme', slug: 'acme-corp' } });
      expect(org.get('slug')).toBe('acme-corp');
    });

    it('rejects unknown status values', async () => {
      await expect(
        db.getRepository('organizations').create({ values: { name: 'X', slug: 'x1', status: 'nonsense' } }),
      ).rejects.toThrow(/Invalid value/);
    });

    it('enforces slug uniqueness per level', async () => {
      await db.getRepository('organizations').create({ values: { name: 'A', slug: 'dup' } });
      await expect(db.getRepository('organizations').create({ values: { name: 'B', slug: 'dup' } })).rejects.toThrow();
    });

    it('rejects non-semver release versions', async () => {
      const application = await createApplication();
      await expect(
        db.getRepository('releaseRegistry').create({
          values: { version: 'not-a-version', applicationId: application.get('id') },
        }),
      ).rejects.toThrow(/semantic version/);
    });

    it('accepts semver release versions', async () => {
      const application = await createApplication();
      const release = await db.getRepository('releaseRegistry').create({
        values: { version: '1.2.3-beta.1', applicationId: application.get('id') },
      });
      expect(release.get('status')).toBe('pending');
    });
  });

  describe('referential guards', () => {
    it('refuses to destroy an organization that still has workspaces', async () => {
      const organization = await db.getRepository('organizations').findOne({ filter: { slug: 'default' } });
      await expect(db.getRepository('organizations').destroy({ filterByTk: organization.get('id') })).rejects.toThrow(
        /dependent/,
      );
    });

    it('destroys an organization once its workspaces are gone', async () => {
      const org = await db.getRepository('organizations').create({ values: { name: 'Temp', slug: 'temp-org' } });
      await db.getRepository('organizations').destroy({ filterByTk: org.get('id') });
      const found = await db.getRepository('organizations').findOne({ filter: { slug: 'temp-org' } });
      expect(found).toBeNull();
    });

    it('refuses to destroy an application with environments', async () => {
      const application = await createApplication();
      await db.getRepository('environmentRegistry').create({
        values: { name: 'Prod', slug: 'prod', type: 'production', applicationId: application.get('id') },
      });
      await expect(
        db.getRepository('applicationRegistry').destroy({ filterByTk: application.get('id') }),
      ).rejects.toThrow(/dependent/);
    });
  });

  describe('acl', () => {
    it('registers the pm snippet for registry resources', () => {
      const snippet = app.acl.snippetManager.snippets.get('pm.platform-registry');
      expect(snippet).toBeTruthy();
      expect(snippet.actions).toContain('organizations:create');
      expect(snippet.actions).toContain('releaseRegistry:destroy');
    });
  });

  async function createApplication() {
    const workspace = await db.getRepository('workspaces').findOne({ filter: { slug: 'default' } });
    return db.getRepository('applicationRegistry').create({
      values: {
        name: 'Test app',
        slug: `app-${Date.now()}`,
        workspaceId: workspace.get('id'),
      },
    });
  }
});
