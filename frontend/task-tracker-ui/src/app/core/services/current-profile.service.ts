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

  readonly profile = computed(() => {
    const profile = this.current();

    return profile?.id === this.auth.userId()
      ? profile
      : null;
  });

  readonly loading = signal(false);
  readonly error = signal('');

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

  private requestId = 0;

  async load(): Promise<void> {
    const userId = this.auth.userId();

    if (!userId) {
      this.clear();
      return;
    }

    const requestId = ++this.requestId;

    this.loading.set(true);
    this.error.set('');

    try {
      const profile = await firstValueFrom(
        this.api.getProfile()
      );

      if (
        requestId === this.requestId &&
        userId === this.auth.userId()
      ) {
        this.current.set(profile);
      }
    } catch {
      if (requestId === this.requestId) {
        this.error.set(
          'Unable to load your profile. Please try again.'
        );
      }
    } finally {
      if (requestId === this.requestId) {
        this.loading.set(false);
      }
    }
  }

  async update(fullName: string): Promise<void> {
    const userId = this.auth.userId();

    if (!userId) {
      throw new Error('Authentication required.');
    }

    const requestId = ++this.requestId;

    this.loading.set(false);

    const profile = await firstValueFrom(
      this.api.updateProfile({
        fullName: fullName.trim()
      })
    );

    if (
      requestId === this.requestId &&
      userId === this.auth.userId()
    ) {
      this.current.set(profile);
      this.error.set('');
    }
  }

  clear(): void {
    this.requestId++;
    this.current.set(null);
    this.loading.set(false);
    this.error.set('');
  }
}
