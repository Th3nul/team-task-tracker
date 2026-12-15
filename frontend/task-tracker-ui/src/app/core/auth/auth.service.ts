import {
  DestroyRef,
  Injectable,
  computed,
  inject,
  signal
} from '@angular/core';

import type { Session } from '@supabase/supabase-js';

import { SUPABASE_CLIENT } from './supabase-client';

import {
  LoginCredentials,
  RegisterCredentials,
  RegistrationResult
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SUPABASE_CLIENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly currentSession = signal<Session | null>(null);
  private readonly initializing = signal(true);

  private readonly identityVersionState = signal(0);

  readonly identityVersion =
    this.identityVersionState.asReadonly();

  readonly session = this.currentSession.asReadonly();
  readonly loading = this.initializing.asReadonly();

  private readonly initializationFailure = signal(false);

  readonly initializationError =
    this.initializationFailure.asReadonly();

  readonly user = computed(() =>
    this.session()?.user ?? null
  );

  readonly isAuthenticated = computed(() =>
    this.session() !== null
  );

  readonly accessToken = computed(() =>
    this.session()?.access_token ?? null
  );

  readonly userId = computed(() =>
    this.user()?.id ?? null
  );

  readonly email = computed(() =>
    this.user()?.email ?? null
  );

  private readonly initialization: Promise<void>;

  constructor() {
    let resolveInitialization!: () => void;

    this.initialization = new Promise<void>(resolve => {
      resolveInitialization = resolve;
    });

    const timeout = setTimeout(() => {
      this.currentSession.set(null);
      this.initializationFailure.set(true);
      this.initializing.set(false);
      resolveInitialization();
    }, 10000);

    const { data } = this.supabase.auth.onAuthStateChange(
      (event, session) => {
        if (this.initializationFailure()) {
          return;
        }

        const previousUserId =
          this.currentSession()?.user.id ?? null;

        const nextUserId = session?.user.id ?? null;

        if (previousUserId !== nextUserId) {
          this.identityVersionState.update(value => value + 1);
        }

        this.currentSession.set(session);

        if (event === 'INITIAL_SESSION') {
          clearTimeout(timeout);
          this.initializing.set(false);
          resolveInitialization();
        }
      }
    );

    this.destroyRef.onDestroy(() => {
      clearTimeout(timeout);
      data.subscription.unsubscribe();
      resolveInitialization();
    });
  }

  ready(): Promise<void> {
    return this.initialization;
  }

  async login(credentials: LoginCredentials): Promise<void> {
    await this.ready();

    if (this.initializationError()) {
      throw new Error(
        'Session initialization failed. Reload the application.'
      );
    }

    const { data, error } =
      await this.supabase.auth.signInWithPassword({
        email: credentials.email.trim(),
        password: credentials.password
      });

    if (error) {
      throw error;
    }

    if (!data.session) {
      throw new Error('No authentication session was returned.');
    }
  }

  async register(
    credentials: RegisterCredentials
  ): Promise<RegistrationResult> {
    await this.ready();

    if (this.initializationError()) {
      throw new Error(
        'Session initialization failed. Reload the application.'
      );
    }

    const { data, error } = await this.supabase.auth.signUp({
      email: credentials.email.trim(),
      password: credentials.password,
      options: {
        data: {
          full_name: credentials.fullName.trim()
        }
      }
    });

    if (error) {
      throw error;
    }

    return {
      requiresEmailConfirmation: data.session === null
    };
  }

  async logout(): Promise<void> {
    await this.ready();

    if (this.initializationError()) {
      throw new Error(
        'Session initialization failed. Reload the application.'
      );
    }

    const { error } = await this.supabase.auth.signOut({
      scope: 'local'
    });

    if (error) {
      throw error;
    }
  }
}
