/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import type { Counter } from '@nocobase/cache';
import type { Logger } from '@nocobase/logger';

export interface SignInRateLimiterConfig {
  /** Failed attempts per account within the window before lockout. 0 disables. */
  maxAttemptsPerAccount: number;
  /** Failed attempts per client IP within the window before throttling. 0 disables. */
  maxAttemptsPerIp: number;
  /** Length of the failure-counting window, in seconds. */
  attemptWindowSeconds: number;
  /** How long an account/IP stays locked once the limit is hit, in seconds. */
  lockoutSeconds: number;
}

export interface SignInRateLimitVerdict {
  limited: boolean;
  retryAfterSeconds?: number;
}

const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  if (value === undefined || value === '') {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    return fallback;
  }
  return parsed;
};

export const signInRateLimiterConfigFromEnv = (env: NodeJS.ProcessEnv = process.env): SignInRateLimiterConfig => ({
  maxAttemptsPerAccount: parsePositiveInt(env.AUTH_SIGNIN_MAX_ATTEMPTS_PER_ACCOUNT, 5),
  maxAttemptsPerIp: parsePositiveInt(env.AUTH_SIGNIN_MAX_ATTEMPTS_PER_IP, 30),
  attemptWindowSeconds: parsePositiveInt(env.AUTH_SIGNIN_ATTEMPT_WINDOW_SECONDS, 900),
  lockoutSeconds: parsePositiveInt(env.AUTH_SIGNIN_LOCKOUT_SECONDS, 900),
});

/**
 * Fixed-window sign-in throttle with account lockout.
 *
 * Counters live in a `Counter` (memory by default, Redis when the cache
 * default store is redis), so multi-instance deployments share state when
 * Redis is configured. Two dimensions are tracked:
 *
 * - per-account: after `maxAttemptsPerAccount` failures within the window the
 *   account is locked for `lockoutSeconds`, even for correct passwords —
 *   this defeats online password guessing against one account;
 * - per-IP: after `maxAttemptsPerIp` failures within the window the client IP
 *   is locked for `lockoutSeconds` — this slows credential stuffing across
 *   many accounts.
 */
export class SignInRateLimiter {
  constructor(
    private readonly counter: Counter,
    readonly config: SignInRateLimiterConfig,
    private readonly logger?: Logger,
  ) {}

  get enabled(): boolean {
    return this.config.maxAttemptsPerAccount > 0 || this.config.maxAttemptsPerIp > 0;
  }

  async check(account: string, ip: string): Promise<SignInRateLimitVerdict> {
    if (this.config.maxAttemptsPerAccount > 0 && account) {
      if ((await this.counter.get(this.lockKey('acct', account))) > 0) {
        return { limited: true, retryAfterSeconds: this.config.lockoutSeconds };
      }
    }
    if (this.config.maxAttemptsPerIp > 0 && ip) {
      if ((await this.counter.get(this.lockKey('ip', ip))) > 0) {
        return { limited: true, retryAfterSeconds: this.config.lockoutSeconds };
      }
    }
    return { limited: false };
  }

  async onFailure(account: string, ip: string): Promise<void> {
    const windowTtlMs = this.config.attemptWindowSeconds * 1000;
    const lockoutTtlMs = this.config.lockoutSeconds * 1000;

    if (this.config.maxAttemptsPerAccount > 0 && account) {
      const failures = await this.counter.incr(this.failKey('acct', account), windowTtlMs);
      if (failures >= this.config.maxAttemptsPerAccount) {
        await this.counter.incr(this.lockKey('acct', account), lockoutTtlMs);
        await this.counter.reset(this.failKey('acct', account));
        this.logger?.warn(`sign-in lockout applied to account after ${failures} failed attempts`, {
          module: 'auth',
          submodule: 'sign-in-rate-limiter',
        });
      }
    }

    if (this.config.maxAttemptsPerIp > 0 && ip) {
      const failures = await this.counter.incr(this.failKey('ip', ip), windowTtlMs);
      if (failures >= this.config.maxAttemptsPerIp) {
        await this.counter.incr(this.lockKey('ip', ip), lockoutTtlMs);
        await this.counter.reset(this.failKey('ip', ip));
        this.logger?.warn(`sign-in lockout applied to client IP after ${failures} failed attempts`, {
          module: 'auth',
          submodule: 'sign-in-rate-limiter',
        });
      }
    }
  }

  async onSuccess(account: string): Promise<void> {
    if (account) {
      await this.counter.reset(this.failKey('acct', account));
    }
  }

  private failKey(dimension: 'acct' | 'ip', value: string): string {
    return `signin:fail:${dimension}:${value}`;
  }

  private lockKey(dimension: 'acct' | 'ip', value: string): string {
    return `signin:lock:${dimension}:${value}`;
  }
}
