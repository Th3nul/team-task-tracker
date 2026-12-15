import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MembershipStore } from './membership.store';
import { WorkspaceService } from './workspace.service';
import { WorkspaceMemberService } from './workspace-member.service';
import { AuthService } from '../auth/auth.service';

import type {
  Workspace,
  WorkspaceMember,
  WorkspaceRole
} from '../models';

describe('MembershipStore', () => {
  const date = '2026-12-14T00:00:00Z';

  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering',
    description: null,
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  function member(
    userId: string,
    role: WorkspaceRole,
    fullName: string | null
  ): WorkspaceMember {
    return {
      id: `membership-${userId}`,
      workspaceId: workspace.id,
      userId,
      role,
      fullName,
      joinedAt: date
    };
  }

  const owner = member('user-1', 'OWNER', 'Test Owner');
  const admin = member('user-2', 'ADMIN', 'Alex Admin');
  const contributor = member('user-3', 'MEMBER', 'Sam Developer');
  const viewer = member('user-4', 'VIEWER', null);

  const roster = [owner, admin, contributor, viewer];

  const identityVersion = signal(0);

  let store: MembershipStore;
  let userId: ReturnType<typeof signal<string | null>>;

  const api = {
    getMembers: vi.fn()
  };

  const workspaces = {
    getWorkspace: vi.fn()
  };

  beforeEach(() => {
    vi.resetAllMocks();
    identityVersion.set(0);

    userId = signal<string | null>(owner.userId);

    api.getMembers.mockReturnValue(of(roster));
    workspaces.getWorkspace.mockReturnValue(of(workspace));

    TestBed.configureTestingModule({
      providers: [
        MembershipStore,
        { provide: AuthService, useValue: { userId, identityVersion } },
        { provide: WorkspaceMemberService, useValue: api },
        { provide: WorkspaceService, useValue: workspaces }
      ]
    });

    store = TestBed.inject(MembershipStore);
    TestBed.tick();
  });

  it('starts with empty state', () => {
    expect(store.workspace()).toBeNull();
    expect(store.workspaceId()).toBeNull();
    expect(store.members()).toEqual([]);
    expect(store.role()).toBeNull();
    expect(store.total()).toBe(0);
    expect(store.loading()).toBe(false);
    expect(store.loaded()).toBe(false);
    expect(store.canManage()).toBe(false);
    expect(store.assignableRoles()).toEqual([]);
  });

  it('loads workspace and members', async () => {
    await store.load(workspace.id);

    expect(store.workspace()).toEqual(workspace);
    expect(store.members()).toEqual(roster);
    expect(store.role()).toBe('OWNER');
    expect(store.loaded()).toBe(true);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBe('');

    expect(api.getMembers).toHaveBeenCalledWith(workspace.id);
    expect(workspaces.getWorkspace)
      .toHaveBeenCalledWith(workspace.id);
  });

  it('exposes loading state', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    expect(store.loading()).toBe(true);
    expect(store.canManage()).toBe(false);
    expect(store.members()).toEqual([]);

    response.next(roster);
    response.complete();

    await pending;

    expect(store.loading()).toBe(false);
    expect(store.loaded()).toBe(true);
  });

  it('calculates total members', async () => {
    await store.load(workspace.id);
    expect(store.total()).toBe(4);
  });

  it('calculates administrator count', async () => {
    await store.load(workspace.id);
    expect(store.admins()).toBe(1);
  });

  it('calculates contributor count', async () => {
    await store.load(workspace.id);
    expect(store.contributors()).toBe(1);
  });

  it('calculates viewer count', async () => {
    await store.load(workspace.id);
    expect(store.viewers()).toBe(1);
  });

  it('supports an owner-only workspace', async () => {
    api.getMembers.mockReturnValue(of([owner]));

    await store.load(workspace.id);

    expect(store.total()).toBe(1);
    expect(store.admins()).toBe(0);
    expect(store.contributors()).toBe(0);
    expect(store.viewers()).toBe(0);
    expect(store.canManage()).toBe(true);
  });

  it.each([
    ['OWNER', true],
    ['ADMIN', true],
    ['MEMBER', false],
    ['VIEWER', false]
  ] as const)(
    'enforces management permissions for %s',
    async (role, allowed) => {
      const actor = roster.find(item => item.role === role)!;

      userId.set(actor.userId);
      TestBed.tick();

      await store.load(workspace.id);

      expect(store.role()).toBe(role);
      expect(store.canManage()).toBe(allowed);
    }
  );

  it('allows OWNER to assign three roles', async () => {
    await store.load(workspace.id);

    expect(store.assignableRoles())
      .toEqual(['ADMIN', 'MEMBER', 'VIEWER']);
  });

  it('restricts ADMIN assignable roles', async () => {
    userId.set(admin.userId);
    TestBed.tick();

    await store.load(workspace.id);

    expect(store.assignableRoles())
      .toEqual(['MEMBER', 'VIEWER']);
  });

  it.each([contributor, viewer])(
    'prevents read-only actors assigning roles',
    async actor => {
      userId.set(actor.userId);
      TestBed.tick();

      await store.load(workspace.id);

      expect(store.assignableRoles()).toEqual([]);
    }
  );

  it('allows OWNER to manage ADMIN', async () => {
    await store.load(workspace.id);
    expect(store.canManageMember(admin)).toBe(true);
  });

  it('allows OWNER to manage MEMBER', async () => {
    await store.load(workspace.id);
    expect(store.canManageMember(contributor)).toBe(true);
  });

  it('allows OWNER to manage VIEWER', async () => {
    await store.load(workspace.id);
    expect(store.canManageMember(viewer)).toBe(true);
  });

  it('prevents OWNER modifying own membership', async () => {
    await store.load(workspace.id);
    expect(store.canManageMember(owner)).toBe(false);
  });

  it('allows ADMIN to manage MEMBER and VIEWER', async () => {
    userId.set(admin.userId);
    TestBed.tick();

    await store.load(workspace.id);

    expect(store.canManageMember(contributor)).toBe(true);
    expect(store.canManageMember(viewer)).toBe(true);
  });

  it('prevents ADMIN modifying OWNER', async () => {
    userId.set(admin.userId);
    TestBed.tick();

    await store.load(workspace.id);

    expect(store.canManageMember(owner)).toBe(false);
  });

  it('prevents ADMIN modifying another ADMIN', async () => {
    const secondAdmin = member('user-5', 'ADMIN', 'Second Admin');

    api.getMembers.mockReturnValue(of([...roster, secondAdmin]));

    userId.set(admin.userId);
    TestBed.tick();

    await store.load(workspace.id);

    expect(store.canManageMember(secondAdmin)).toBe(false);
  });

  it('prevents ADMIN modifying self', async () => {
    userId.set(admin.userId);
    TestBed.tick();

    await store.load(workspace.id);

    expect(store.canManageMember(admin)).toBe(false);
  });

  it.each([contributor, viewer])(
    'prevents non-managers modifying other members',
    async actor => {
      userId.set(actor.userId);
      TestBed.tick();

      await store.load(workspace.id);

      expect(roster.every(item =>
        !store.canManageMember(item)
      )).toBe(true);
    }
  );

  it('rejects a stale membership role', async () => {
    await store.load(workspace.id);

    expect(store.canManageMember({
      ...contributor,
      role: 'ADMIN'
    })).toBe(false);
  });

  it('rejects a forged membership ID', async () => {
    await store.load(workspace.id);

    expect(store.canManageMember({
      ...contributor,
      id: 'forged-id'
    })).toBe(false);
  });

  it('rejects a target from another workspace', async () => {
    await store.load(workspace.id);

    expect(store.canManageMember({
      ...contributor,
      workspaceId: 'other-workspace'
    })).toBe(false);
  });

  it('rejects an unknown target member', async () => {
    await store.load(workspace.id);

    expect(store.canManageMember(
      member('unknown', 'MEMBER', 'Unknown')
    )).toBe(false);
  });

  it('searches names case-insensitively', async () => {
    await store.load(workspace.id);

    expect(store.search('  SAM  ')).toEqual([contributor]);
  });

  it('searches by role', async () => {
    await store.load(workspace.id);

    expect(store.search('viewer')).toEqual([viewer]);
  });

  it('searches by user ID', async () => {
    await store.load(workspace.id);

    expect(store.search('user-2')).toEqual([admin]);
  });

  it('returns all members for blank search', async () => {
    await store.load(workspace.id);

    expect(store.search('   ')).toEqual(roster);
  });

  it('returns no results for unmatched search', async () => {
    await store.load(workspace.id);

    expect(store.search('unknown-name')).toEqual([]);
  });

  it('supports members without profile names', async () => {
    await store.load(workspace.id);

    expect(store.search('user-4')).toEqual([viewer]);
  });

  it.each([
    [0, 'Unable to connect to the server.'],
    [400, 'Please check the supplied member details.'],
    [401, 'Your session has expired. Please sign in again.'],
    [403, 'You do not have permission for this operation.'],
    [404, 'The requested workspace or registered user could not be found.'],
    [409, 'This user is already a member or the request conflicts with existing data.'],
    [500, 'Unable to complete the request. Please try again.']
  ] as const)(
    'handles HTTP status %s',
    async (status, message) => {
      api.getMembers.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status }))
      );

      await store.load(workspace.id);

      expect(store.error()).toBe(message);
      expect(store.members()).toEqual([]);
      expect(store.loaded()).toBe(false);
      expect(store.loading()).toBe(false);
      expect(store.canManage()).toBe(false);
    }
  );

  it('handles workspace API failure', async () => {
    workspaces.getWorkspace.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    await store.load(workspace.id);

    expect(store.workspace()).toBeNull();
    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('rejects mismatched workspace response', async () => {
    workspaces.getWorkspace.mockReturnValue(
      of({ ...workspace, id: 'other-workspace' })
    );

    await store.load(workspace.id);

    expect(store.loaded()).toBe(false);
    expect(store.error()).not.toBe('');
  });

  it('rejects roster without current user', async () => {
    api.getMembers.mockReturnValue(of([admin, contributor]));

    await store.load(workspace.id);

    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('rejects an empty roster', async () => {
    api.getMembers.mockReturnValue(of([]));

    await store.load(workspace.id);

    expect(store.loaded()).toBe(false);
    expect(store.error()).not.toBe('');
  });

  it('rejects cross-workspace membership data', async () => {
    api.getMembers.mockReturnValue(of([
      owner,
      { ...admin, workspaceId: 'other-workspace' }
    ]));

    await store.load(workspace.id);

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('rejects invalid membership roles', async () => {
    api.getMembers.mockReturnValue(of([
      owner,
      { ...admin, role: 'SUPERUSER' }
    ]));

    await store.load(workspace.id);

    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('rejects duplicate user memberships', async () => {
    api.getMembers.mockReturnValue(of([
      owner,
      contributor,
      { ...contributor, id: 'duplicate' }
    ]));

    await store.load(workspace.id);

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('does not load for unauthenticated users', async () => {
    userId.set(null);
    TestBed.tick();

    await store.load(workspace.id);

    expect(api.getMembers).not.toHaveBeenCalled();
    expect(workspaces.getWorkspace).not.toHaveBeenCalled();
  });

  it('does not load a blank workspace ID', async () => {
    await store.load('   ');

    expect(api.getMembers).not.toHaveBeenCalled();
    expect(store.workspaceId()).toBeNull();
  });

  it('clears membership state', async () => {
    await store.load(workspace.id);

    store.clear();

    expect(store.members()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.canManage()).toBe(false);
  });

  it('ignores pending responses after clear', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    store.clear();

    response.next(roster);
    response.complete();

    await pending;

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('immediately hides data after account change', async () => {
    await store.load(workspace.id);

    userId.set('another-user');

    expect(store.members()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.canManage()).toBe(false);
  });

  it('clears cached data after logout and login', async () => {
    await store.load(workspace.id);

    userId.set(null);
    TestBed.tick();

    userId.set(owner.userId);
    TestBed.tick();

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('ignores pending responses after logout', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    userId.set(null);
    TestBed.tick();

    response.next(roster);
    response.complete();

    await pending;

    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('ignores pending responses after account switch', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    userId.set(admin.userId);
    TestBed.tick();

    response.next(roster);
    response.complete();

    await pending;

    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('ignores older workspace responses', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    const otherId = 'workspace-2';

    workspaces.getWorkspace.mockReturnValue(
      of({ ...workspace, id: otherId })
    );

    api.getMembers.mockReturnValue(
      of([{ ...owner, workspaceId: otherId }])
    );

    await store.load(otherId);

    response.next(roster);
    response.complete();

    await pending;

    expect(store.workspaceId()).toBe(otherId);
    expect(store.members()).toHaveLength(1);
    expect(store.members()[0].workspaceId).toBe(otherId);
  });

  it('clears old data after access revocation', async () => {
    await store.load(workspace.id);

    api.getMembers.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    await store.load(workspace.id);

    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
    expect(store.loaded()).toBe(false);
  });

  it('updates permissions after role downgrade', async () => {
    userId.set(admin.userId);
    TestBed.tick();

    await store.load(workspace.id);

    expect(store.canManage()).toBe(true);

    api.getMembers.mockReturnValue(of(
      roster.map(item => item.userId === admin.userId
        ? { ...item, role: 'VIEWER' }
        : item)
    ));

    await store.load(workspace.id);

    expect(store.role()).toBe('VIEWER');
    expect(store.canManage()).toBe(false);
    expect(store.assignableRoles()).toEqual([]);
  });

  it('recovers after a failed request', async () => {
    api.getMembers.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    await store.load(workspace.id);

    expect(store.error()).not.toBe('');

    await store.load(workspace.id);

    expect(store.error()).toBe('');
    expect(store.loaded()).toBe(true);
    expect(store.members()).toEqual(roster);
  });

  it('rejects duplicate membership record IDs', async () => {
    api.getMembers.mockReturnValue(of([
      owner,
      { ...contributor, id: owner.id }
    ]));

    await store.load(workspace.id);

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
    expect(store.canManage()).toBe(false);
    expect(store.error()).not.toBe('');
  });

  it('immediately hides cached data after identity version changes', async () => {
    await store.load(workspace.id);

    expect(store.canManage()).toBe(true);

    identityVersion.update(value => value + 1);

    expect(store.members()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.canManage()).toBe(false);
  });

  it('rejects cached data after rapid same-account relogin', async () => {
    await store.load(workspace.id);

    userId.set(null);
    identityVersion.update(value => value + 1);

    userId.set(owner.userId);
    identityVersion.update(value => value + 1);

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
    expect(store.canManage()).toBe(false);

    TestBed.tick();

    expect(store.members()).toEqual([]);
  });

  it('rejects pending responses after rapid same-account relogin', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    userId.set(null);
    identityVersion.update(value => value + 1);

    userId.set(owner.userId);
    identityVersion.update(value => value + 1);

    response.next(roster);
    response.complete();

    await pending;

    expect(store.members()).toEqual([]);
    expect(store.loaded()).toBe(false);
    expect(store.canManage()).toBe(false);
  });

  it('accepts fresh data after identity transition', async () => {
    await store.load(workspace.id);

    identityVersion.update(value => value + 1);

    TestBed.tick();

    await store.load(workspace.id);

    expect(store.loaded()).toBe(true);
    expect(store.members()).toEqual(roster);
    expect(store.canManage()).toBe(true);
  });

  it('preserves fresh membership state when an older request completes', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    identityVersion.update(value => value + 1);

    TestBed.tick();

    api.getMembers.mockReturnValue(of([owner]));

    await store.load(workspace.id);

    response.next(roster);
    response.complete();

    await pending;

    expect(store.members()).toEqual([owner]);
    expect(store.total()).toBe(1);
  });

  it('ignores obsolete request errors after identity changes', async () => {
    const response = new Subject<WorkspaceMember[]>();

    api.getMembers.mockReturnValue(response);

    const pending = store.load(workspace.id);

    identityVersion.update(value => value + 1);

    TestBed.tick();

    api.getMembers.mockReturnValue(of(roster));

    await store.load(workspace.id);

    response.error(new HttpErrorResponse({ status: 403 }));

    await pending;

    expect(store.loaded()).toBe(true);
    expect(store.error()).toBe('');
    expect(store.members()).toEqual(roster);
  });
});
