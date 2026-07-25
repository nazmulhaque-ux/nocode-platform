/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { MemoryCounter } from '@nocobase/cache';
import { createMockServer, MockServer } from '@nocobase/test';
import { SignInRateLimiter, signInRateLimiterConfigFromEnv } from '../sign-in-rate-limiter';

describe('sign-in rate limiter (unit)', () => {
  const config = {
    maxAttemptsPerAccount: 3,
    maxAttemptsPerIp: 5,
    attemptWindowSeconds: 60,
    lockoutSeconds: 60,
  };

  let limiter: SignInRateLimiter;

  beforeEach(() => {
    limiter = new SignInRateLimiter(new MemoryCounter(), config);
  });

  it('locks an account after the configured number of failures', async () => {
    for (let i = 0; i < config.maxAttemptsPerAccount; i++) {
      expect((await limiter.check('alice', '1.1.1.1')).limited).toBe(false);
      await limiter.onFailure('alice', '1.1.1.1');
    }
    const verdict = await limiter.check('alice', '1.1.1.1');
    expect(verdict.limited).toBe(true);
    expect(verdict.retryAfterSeconds).toBe(config.lockoutSeconds);
  });

  it('does not lock other accounts', async () => {
    for (let i = 0; i < config.maxAttemptsPerAccount; i++) {
      await limiter.onFailure('alice', '1.1.1.1');
    }
    expect((await limiter.check('bob', '2.2.2.2')).limited).toBe(false);
  });

  it('locks a client IP across accounts after the configured number of failures', async () => {
    for (let i = 0; i < config.maxAttemptsPerIp; i++) {
      await limiter.onFailure(`user-${i}`, '9.9.9.9');
    }
    expect((await limiter.check('fresh-account', '9.9.9.9')).limited).toBe(true);
    expect((await limiter.check('fresh-account', '8.8.8.8')).limited).toBe(false);
  });

  it('resets the account failure counter on success', async () => {
    await limiter.onFailure('alice', '1.1.1.1');
    await limiter.onFailure('alice', '1.1.1.1');
    await limiter.onSuccess('alice');
    for (let i = 0; i < config.maxAttemptsPerAccount - 1; i++) {
      await limiter.onFailure('alice', '1.1.1.1');
    }
    expect((await limiter.check('alice', '1.1.1.1')).limited).toBe(false);
  });

  it('can be disabled with zero limits', async () => {
    const disabled = new SignInRateLimiter(new MemoryCounter(), {
      ...config,
      maxAttemptsPerAccount: 0,
      maxAttemptsPerIp: 0,
    });
    expect(disabled.enabled).toBe(false);
  });

  it('reads configuration from the environment with sane fallbacks', () => {
    const parsed = signInRateLimiterConfigFromEnv({
      AUTH_SIGNIN_MAX_ATTEMPTS_PER_ACCOUNT: '7',
      AUTH_SIGNIN_MAX_ATTEMPTS_PER_IP: 'not-a-number',
      AUTH_SIGNIN_ATTEMPT_WINDOW_SECONDS: '',
      AUTH_SIGNIN_LOCKOUT_SECONDS: '-4',
    } as NodeJS.ProcessEnv);
    expect(parsed).toEqual({
      maxAttemptsPerAccount: 7,
      maxAttemptsPerIp: 30,
      attemptWindowSeconds: 900,
      lockoutSeconds: 900,
    });
  });
});

describe('sign-in rate limiting (integration)', () => {
  let app: MockServer;
  let agent;
  const envBackup: Record<string, string | undefined> = {};
  const envOverrides: Record<string, string> = {
    INIT_ROOT_EMAIL: 'test@nocobase.com',
    INIT_ROOT_USERNAME: 'test',
    INIT_ROOT_PASSWORD: 'Correct-Password-1',
    INIT_ROOT_NICKNAME: 'Test',
    AUTH_SIGNIN_MAX_ATTEMPTS_PER_ACCOUNT: '3',
    AUTH_SIGNIN_MAX_ATTEMPTS_PER_IP: '100',
    AUTH_SIGNIN_ATTEMPT_WINDOW_SECONDS: '60',
    AUTH_SIGNIN_LOCKOUT_SECONDS: '60',
  };

  beforeEach(async () => {
    for (const [key, value] of Object.entries(envOverrides)) {
      envBackup[key] = process.env[key];
      process.env[key] = value;
    }
    app = await createMockServer({
      plugins: ['field-sort', 'auth', 'users', 'system-settings'],
    });
    agent = app.agent();
  });

  afterEach(async () => {
    for (const [key, value] of Object.entries(envBackup)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    await app.db.clean({ drop: true });
    await app.destroy();
  });

  const signIn = (password: string) =>
    agent.post('/auth:signIn').set({ 'X-Authenticator': 'basic' }).send({
      account: 'test',
      password,
    });

  it('returns 429 after repeated failures, even for the correct password', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await signIn('wrong-password');
      expect(res.statusCode).toEqual(401);
    }
    const blocked = await signIn('Correct-Password-1');
    expect(blocked.statusCode).toEqual(429);
    expect(blocked.headers['retry-after']).toBe('60');
  });

  it('allows sign-in and resets the counter below the threshold', async () => {
    await signIn('wrong-password');
    await signIn('wrong-password');
    const ok = await signIn('Correct-Password-1');
    expect(ok.statusCode).toEqual(200);
    // Counter was reset by the success; two more failures stay under the limit.
    await signIn('wrong-password');
    await signIn('wrong-password');
    const okAgain = await signIn('Correct-Password-1');
    expect(okAgain.statusCode).toEqual(200);
  });

  it('does not count 400 validation errors as failed attempts', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await agent.post('/auth:signIn').set({ 'X-Authenticator': 'basic' }).send({});
      expect(res.statusCode).toEqual(400);
    }
    const ok = await signIn('Correct-Password-1');
    expect(ok.statusCode).toEqual(200);
  });
});
