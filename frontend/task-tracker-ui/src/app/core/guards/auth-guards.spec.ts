import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  provideRouter
} from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../auth/auth.service';
import { authGuard } from './auth.guard';
import { guestGuard } from './guest.guard';

describe('Authentication guards', () => {
  const authenticated = signal(false);

  const auth = {
    isAuthenticated: authenticated,
    ready: vi.fn()
  };

  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  beforeEach(() => {
    vi.resetAllMocks();

    authenticated.set(false);
    auth.ready.mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: auth
        }
      ]
    });
  });

  function runAuthGuard() {
    return TestBed.runInInjectionContext(
      () => authGuard(route, state)
    );
  }

  function runGuestGuard() {
    return TestBed.runInInjectionContext(
      () => guestGuard(route, state)
    );
  }

  it('allows authenticated users into protected routes', async () => {
    authenticated.set(true);

    expect(await runAuthGuard()).toBe(true);
  });

  it('redirects unauthenticated users to login', async () => {
    const result = await runAuthGuard();

    expect(String(result)).toBe('/login');
  });

  it('allows unauthenticated users into guest routes', async () => {
    expect(await runGuestGuard()).toBe(true);
  });

  it('redirects authenticated guests to dashboard', async () => {
    authenticated.set(true);

    expect(String(await runGuestGuard())).toBe('/dashboard');
  });

  it('waits for session initialization before deciding', async () => {
    let finish!: () => void;

    auth.ready.mockReturnValue(
      new Promise<void>(resolve => {
        finish = resolve;
      })
    );

    const pending = runAuthGuard();

    authenticated.set(true);
    finish();

    expect(await pending).toBe(true);
  });

  it('waits for initialization in the guest guard', async () => {
    let finish!: () => void;

    auth.ready.mockReturnValue(
      new Promise<void>(resolve => {
        finish = resolve;
      })
    );

    const pending = runGuestGuard();

    authenticated.set(true);
    finish();

    expect(String(await pending)).toBe('/dashboard');
  });
});
