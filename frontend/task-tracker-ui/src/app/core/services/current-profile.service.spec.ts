import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../auth/auth.service';
import { ProfileService } from './profile.service';
import { CurrentProfileService } from './current-profile.service';
import type { Profile } from '../models';

describe('CurrentProfileService', () => {
  let service: CurrentProfileService;

  const profile: Profile = {
    id: 'test-user-id',
    fullName: 'Test Owner',
    createdAt: '2026-12-13T00:00:00Z',
    updatedAt: '2026-12-13T00:00:00Z'
  };

  const userId = signal<string | null>('test-user-id');
  const email = signal<string | null>('test@example.com');

  const user = signal<{
    user_metadata: Record<string, unknown>
  } | null>({
    user_metadata: {
      full_name: 'Metadata User'
    }
  });

  const api = {
    getProfile: vi.fn(),
    updateProfile: vi.fn()
  };

  const identityVersion = signal(0);

  beforeEach(() => {
    identityVersion.set(0);
    vi.resetAllMocks();

    userId.set('test-user-id');
    email.set('test@example.com');

    user.set({
      user_metadata: {
        full_name: 'Metadata User'
      }
    });

    api.getProfile.mockReturnValue(of(profile));
    api.updateProfile.mockReturnValue(of(profile));

    TestBed.configureTestingModule({
      providers: [
        CurrentProfileService,
        {
          provide: AuthService,
          useValue: { userId, identityVersion, email, user }
        },
        {
          provide: ProfileService,
          useValue: api
        }
      ]
    });

    service = TestBed.inject(CurrentProfileService);
  });

  it('starts without a loaded profile', () => {
    expect(service.profile()).toBeNull();
    expect(service.loading()).toBe(false);
  });

  it('uses metadata as the initial display name', () => {
    expect(service.fullName()).toBe('Metadata User');
    expect(service.initials()).toBe('MU');
  });

  it('falls back to the email prefix', () => {
    user.set(null);

    expect(service.fullName()).toBe('test');
    expect(service.initials()).toBe('T');
  });

  it('uses a generic name when identity is unavailable', () => {
    user.set(null);
    email.set(null);

    expect(service.fullName()).toBe('User');
    expect(service.initials()).toBe('U');
  });

  it('loads the current profile', async () => {
    await service.load();

    expect(service.profile()).toEqual(profile);
    expect(service.fullName()).toBe('Test Owner');
    expect(service.initials()).toBe('TO');
  });

  it('exposes loading while the request is pending', async () => {
    const response = new Subject<Profile>();

    api.getProfile.mockReturnValue(response);

    const pending = service.load();

    expect(service.loading()).toBe(true);

    response.next(profile);
    response.complete();

    await pending;

    expect(service.loading()).toBe(false);
  });

  it('handles profile retrieval errors', async () => {
    api.getProfile.mockReturnValue(
      throwError(() => new Error('Network failure'))
    );

    await service.load();

    expect(service.error()).toBe(
      'Unable to load your profile. Please try again.'
    );

    expect(service.loading()).toBe(false);
  });

  it('clears errors after a successful retry', async () => {
    api.getProfile.mockReturnValueOnce(
      throwError(() => new Error('Failed'))
    );

    await service.load();

    expect(service.error()).not.toBe('');

    await service.load();

    expect(service.error()).toBe('');
    expect(service.profile()).toEqual(profile);
  });

  it('updates the profile and trims the full name', async () => {
    api.updateProfile.mockReturnValue(
      of({
        ...profile,
        fullName: 'Updated Owner'
      })
    );

    await service.update(' Updated Owner ');

    expect(api.updateProfile).toHaveBeenCalledWith({
      fullName: 'Updated Owner'
    });

    expect(service.fullName()).toBe('Updated Owner');
    expect(service.initials()).toBe('UO');
  });

  it('propagates update errors without replacing the profile', async () => {
    await service.load();

    api.updateProfile.mockReturnValue(
      throwError(() => new Error('Update failed'))
    );

    await expect(service.update('New Name'))
      .rejects.toThrow('Update failed');

    expect(service.profile()).toEqual(profile);
  });

  it('clears cached profile information', async () => {
    await service.load();

    service.clear();

    expect(service.profile()).toBeNull();
    expect(service.loading()).toBe(false);
    expect(service.error()).toBe('');
  });

  it('does not request profiles for unauthenticated users', async () => {
    userId.set(null);

    await service.load();

    expect(api.getProfile).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated profile updates', async () => {
    userId.set(null);

    await expect(service.update('New Name'))
      .rejects.toThrow('Authentication required.');

    expect(api.updateProfile).not.toHaveBeenCalled();
  });

  it('does not expose another user cached profile', async () => {
    await service.load();

    userId.set('different-user-id');

    expect(service.profile()).toBeNull();
  });

  it('ignores stale profile responses after clearing', async () => {
    const response = new Subject<Profile>();

    api.getProfile.mockReturnValue(response);

    const pending = service.load();

    service.clear();

    response.next(profile);
    response.complete();

    await pending;

    expect(service.profile()).toBeNull();
  });

  it('ignores stale responses after switching accounts', async () => {
    const response = new Subject<Profile>();

    api.getProfile.mockReturnValue(response);

    const pending = service.load();

    userId.set('different-user-id');

    response.next(profile);
    response.complete();

    await pending;

    expect(service.profile()).toBeNull();
  });

  it('hides cached profile after a same-user session change', async () => {
    await service.load();
    identityVersion.update(v => v + 1);
    expect(service.profile()).toBeNull();
    expect(service.loading()).toBe(false);
  });
  it('rejects a profile belonging to another user', async () => {
    api.getProfile.mockReturnValue(of({...profile, id: 'other-user'}));
    await service.load();
    expect(service.profile()).toBeNull();
    expect(service.error()).not.toBe('');
  });
  it('ignores a pending profile load from an earlier session', async () => {
    const response = new Subject<Profile>();
    api.getProfile.mockReturnValue(response);
    const pending = service.load();
    identityVersion.update(v => v + 1);
    response.next(profile);
    await pending;
    expect(service.profile()).toBeNull();
  });
  it('rejects a stale profile update', async () => {
    const response = new Subject<Profile>();
    api.updateProfile.mockReturnValue(response);
    const pending = service.update('New Name');
    const assertion = expect(pending).rejects.toThrow('Profile context has changed.');
    identityVersion.update(v => v + 1);
    response.next(profile);
    await assertion;
    expect(service.profile()).toBeNull();
  });
  it('rejects an update response for another user', async () => {
    api.updateProfile.mockReturnValue(of({...profile, id: 'other-user'}));
    await expect(service.update('New Name')).rejects.toThrow('Invalid profile response.');
  });
});
