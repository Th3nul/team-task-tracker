import {
  Injectable,
  computed,
  inject,
  signal
} from '@angular/core';

import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { ProfileService } from './profile.service';
import type { Profile } from '../models';

@Injectable({ providedIn: 'root' })
export class CurrentProfileService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ProfileService);

  private readonly current = signal<Profile | null>(null);
  private readonly ownerId = signal<string | null>(null);
  private readonly ownerVersion = signal(-1);

  private readonly loadingState = signal(false);
  private readonly errorState = signal('');

  private requestId = 0;

  private identityVersion(): number {
    return this.auth.identityVersion?.() ?? 0;
  }

  private readonly active = computed(() =>
    this.ownerId() !== null &&
    this.ownerId() === this.auth.userId() &&
    this.ownerVersion() === this.identityVersion()
  );

  readonly profile = computed(() => {
    const profile = this.current();

    return this.active() &&
      profile?.id === this.auth.userId()
      ? profile
      : null;
  });

  readonly loading = computed(() =>
    this.active() && this.loadingState()
  );

  readonly error = computed(() =>
    this.active() ? this.errorState() : ''
  );

  readonly fullName = computed(() => {
    const metadataName =
      this.auth.user()?.user_metadata?.['full_name'];

    return this.profile()?.fullName?.trim() ||
      (typeof metadataName === 'string'
        ? metadataName.trim()
        : '') ||
      this.auth.email()?.split('@')[0] ||
      'User';
  });

  readonly initials = computed(() =>
    this.fullName()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'U'
  );

  private begin(userId: string, version: number): number {
    if (
      this.ownerId() !== userId ||
      this.ownerVersion() !== version
    ) {
      this.current.set(null);
      this.errorState.set('');
    }

    this.ownerId.set(userId);
    this.ownerVersion.set(version);

    return ++this.requestId;
  }

  private isCurrent(
    requestId: number,
    userId: string,
    version: number
  ): boolean {
    return requestId === this.requestId &&
      userId === this.auth.userId() &&
      version === this.identityVersion();
  }

  async load(): Promise<void> {
    const userId = this.auth.userId();

    if (!userId) {
      this.clear();
      return;
    }

    const version = this.identityVersion();
    const requestId = this.begin(userId, version);

    this.loadingState.set(true);
    this.errorState.set('');

    try {
      const profile = await firstValueFrom(
        this.api.getProfile()
      );

      if (!this.isCurrent(requestId, userId, version)) {
        return;
      }

      if (profile.id !== userId) {
        this.current.set(null);
        throw new Error('Invalid profile response.');
      }

      this.current.set(profile);
    } catch {
      if (this.isCurrent(requestId, userId, version)) {
        this.errorState.set(
          'Unable to load your profile. Please try again.'
        );
      }
    } finally {
      if (this.isCurrent(requestId, userId, version)) {
        this.loadingState.set(false);
      }
    }
  }

  async update(fullName: string): Promise<void> {
    const userId = this.auth.userId();

    if (!userId) {
      throw new Error('Authentication required.');
    }

    const version = this.identityVersion();
    const requestId = this.begin(userId, version);

    this.loadingState.set(false);

    const profile = await firstValueFrom(
      this.api.updateProfile({
        fullName: fullName.trim()
      })
    );

    if (!this.isCurrent(requestId, userId, version)) {
      throw new Error('Profile context has changed.');
    }

    if (profile.id !== userId) {
      throw new Error('Invalid profile response.');
    }

    this.current.set(profile);
    this.errorState.set('');
  }

  clear(): void {
    this.requestId++;
    this.current.set(null);
    this.ownerId.set(null);
    this.ownerVersion.set(-1);
    this.loadingState.set(false);
    this.errorState.set('');
  }
}
