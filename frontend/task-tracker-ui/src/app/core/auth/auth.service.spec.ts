import { TestBed } from '@angular/core/testing';
import type {
  AuthChangeEvent,
  Session
} from '@supabase/supabase-js';

import {
  describe,
  it,
  expect,
  beforeEach,
  vi
} from 'vitest';

import { AuthService } from './auth.service';
import { SUPABASE_CLIENT } from './supabase-client';

describe('AuthService', () => {
  let service: AuthService;

  let authCallback: (
    event: AuthChangeEvent,
    session: Session | null
  ) => void;

  const session: Session = {
    access_token: 'test-access-token',
    refresh_token: 'test-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'test-user-id',
      email: 'test@example.com',
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: {
        full_name: 'Test User'
      },
      created_at: '2026-12-13T00:00:00Z'
    }
  };

  const unsubscribe = vi.fn();

  const auth = {
    onAuthStateChange: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn()
  };

  beforeEach(() => {
    vi.resetAllMocks();

    auth.onAuthStateChange.mockImplementation(callback => {
      authCallback = callback;

      return {
        data: {
          subscription: { unsubscribe }
        }
      };
    });

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        {
          provide: SUPABASE_CLIENT,
          useValue: { auth }
        }
      ]
    });

    service = TestBed.inject(AuthService);
  });

  it('creates the authentication service', () => {
    expect(service).toBeTruthy();
  });

  it('starts in the initializing state', () => {
    expect(service.loading()).toBe(true);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('completes initialization without a session', async () => {
    authCallback('INITIAL_SESSION', null);

    await service.ready();

    expect(service.loading()).toBe(false);
    expect(service.session()).toBeNull();
  });

  it('restores an existing session', async () => {
    authCallback('INITIAL_SESSION', session);

    await service.ready();

    expect(service.isAuthenticated()).toBe(true);
    expect(service.session()).toEqual(session);
  });

  it('exposes the authenticated user', () => {
    authCallback('INITIAL_SESSION', session);

    expect(service.user()).toEqual(session.user);
    expect(service.userId()).toBe('test-user-id');
    expect(service.email()).toBe('test@example.com');
  });

  it('exposes the current access token', () => {
    authCallback('INITIAL_SESSION', session);

    expect(service.accessToken()).toBe('test-access-token');
  });

  it('updates the access token after refresh', () => {
    authCallback('INITIAL_SESSION', session);

    authCallback('TOKEN_REFRESHED', {
      ...session,
      access_token: 'refreshed-token'
    });

    expect(service.accessToken()).toBe('refreshed-token');
  });

  it('updates state after a sign-in event', () => {
    authCallback('INITIAL_SESSION', null);
    authCallback('SIGNED_IN', session);

    expect(service.isAuthenticated()).toBe(true);
  });

  it('clears state after a sign-out event', () => {
    authCallback('INITIAL_SESSION', session);
    authCallback('SIGNED_OUT', null);

    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken()).toBeNull();
    expect(service.user()).toBeNull();
  });

  it('waits for initialization before logging in', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { session },
      error: null
    });

    const login = service.login({
      email: 'test@example.com',
      password: 'TestPassword123'
    });

    expect(auth.signInWithPassword).not.toHaveBeenCalled();

    authCallback('INITIAL_SESSION', null);

    await login;

    expect(auth.signInWithPassword).toHaveBeenCalledOnce();
  });

  it('passes login credentials to Supabase', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signInWithPassword.mockResolvedValue({
      data: { session },
      error: null
    });

    await service.login({
      email: ' test@example.com ',
      password: 'TestPassword123'
    });

    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'TestPassword123'
    });
  });

  it('propagates login errors', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: new Error('Invalid login credentials')
    });

    await expect(service.login({
      email: 'test@example.com',
      password: 'wrong-password'
    })).rejects.toThrow('Invalid login credentials');
  });

  it('rejects login without a returned session', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: null
    });

    await expect(service.login({
      email: 'test@example.com',
      password: 'TestPassword123'
    })).rejects.toThrow(
      'No authentication session was returned.'
    );
  });

  it('passes registration metadata to Supabase', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signUp.mockResolvedValue({
      data: { session },
      error: null
    });

    await service.register({
      fullName: ' Test User ',
      email: ' test@example.com ',
      password: 'TestPassword123'
    });

    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'TestPassword123',
      options: {
        data: {
          full_name: 'Test User'
        }
      }
    });
  });

  it('detects required email confirmation', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signUp.mockResolvedValue({
      data: { session: null },
      error: null
    });

    const result = await service.register({
      fullName: 'Test User',
      email: 'test@example.com',
      password: 'TestPassword123'
    });

    expect(result.requiresEmailConfirmation).toBe(true);
  });

  it('detects registration with an immediate session', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signUp.mockResolvedValue({
      data: { session },
      error: null
    });

    const result = await service.register({
      fullName: 'Test User',
      email: 'test@example.com',
      password: 'TestPassword123'
    });

    expect(result.requiresEmailConfirmation).toBe(false);
  });

  it('propagates registration errors', async () => {
    authCallback('INITIAL_SESSION', null);

    auth.signUp.mockResolvedValue({
      data: { session: null },
      error: new Error('Registration failed')
    });

    await expect(service.register({
      fullName: 'Test User',
      email: 'test@example.com',
      password: 'TestPassword123'
    })).rejects.toThrow('Registration failed');
  });

  it('logs out using the local session scope', async () => {
    authCallback('INITIAL_SESSION', session);

    auth.signOut.mockResolvedValue({
      error: null
    });

    await service.logout();

    expect(auth.signOut).toHaveBeenCalledWith({
      scope: 'local'
    });
  });

  it('propagates logout errors', async () => {
    authCallback('INITIAL_SESSION', session);

    auth.signOut.mockResolvedValue({
      error: new Error('Logout failed')
    });

    await expect(service.logout())
      .rejects.toThrow('Logout failed');
  });

  it('unsubscribes when the service is destroyed', () => {
    TestBed.resetTestingModule();

    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('times out when initialization stalls', async () => {
    TestBed.resetTestingModule();

    vi.useFakeTimers();

    try {
      TestBed.configureTestingModule({
        providers: [
          AuthService,
          {
            provide: SUPABASE_CLIENT,
            useValue: { auth }
          }
        ]
      });

      const stalledService = TestBed.inject(AuthService);

      await vi.advanceTimersByTimeAsync(10000);
      await stalledService.ready();

      expect(stalledService.loading()).toBe(false);
      expect(stalledService.initializationError()).toBe(true);
      expect(stalledService.isAuthenticated()).toBe(false);

      authCallback('INITIAL_SESSION', session);

      expect(stalledService.isAuthenticated()).toBe(false);

      await expect(stalledService.login({
        email: 'test@example.com',
        password: 'TestPassword123'
      })).rejects.toThrow('Session initialization failed');

      expect(auth.signInWithPassword).not.toHaveBeenCalled();
    } finally {
      TestBed.resetTestingModule();
      vi.useRealTimers();
    }
  });

  it('completes initialization without an error', async () => {
    authCallback('INITIAL_SESSION', session);

    await service.ready();

    expect(service.initializationError()).toBe(false);
    expect(service.loading()).toBe(false);
    expect(service.isAuthenticated()).toBe(true);
  });
});
