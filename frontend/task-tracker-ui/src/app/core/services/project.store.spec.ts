import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { ProjectStore } from './project.store';
import { ProjectService } from './project.service';
import { WorkspaceService } from './workspace.service';
import { WorkspaceMemberService } from './workspace-member.service';
import { AuthService } from '../auth/auth.service';

import type {
  Project,
  Workspace,
  WorkspaceRole,
  WorkspaceMember
} from '../models';

describe('ProjectStore', () => {
  const date = '2026-12-01T00:00:00Z';

  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering',
    description: null,
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  const membership: WorkspaceMember = {
    id: 'membership-1',
    workspaceId: workspace.id,
    userId: 'user-1',
    role: 'OWNER',
    joinedAt: date
  };

  const project: Project = {
    id: 'project-1',
    workspaceId: workspace.id,
    name: 'Website Redesign',
    description: 'Improve the company website',
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  const secondProject: Project = {
    ...project,
    id: 'project-2',
    name: 'Mobile Application',
    description: null,
    updatedAt: '2026-12-02T00:00:00Z'
  };

  let store: ProjectStore;
  let userId: ReturnType<typeof signal<string | null>>;

  const api = {
    getProjects: vi.fn()
  };

  const workspaces = {
    getWorkspace: vi.fn()
  };

  const members = {
    getMember: vi.fn()
  };

  const identityVersion = signal(0);

  beforeEach(() => {
    identityVersion.set(0);
    vi.resetAllMocks();

    userId = signal<string | null>('user-1');

    api.getProjects.mockReturnValue(
      of([project, secondProject])
    );

    workspaces.getWorkspace.mockReturnValue(
      of(workspace)
    );

    members.getMember.mockReturnValue(
      of(membership)
    );

    TestBed.configureTestingModule({
      providers: [
        ProjectStore,
        {
          provide: AuthService,
          useValue: { userId, identityVersion }
        },
        {
          provide: ProjectService,
          useValue: api
        },
        {
          provide: WorkspaceService,
          useValue: workspaces
        },
        {
          provide: WorkspaceMemberService,
          useValue: members
        }
      ]
    });

    store = TestBed.inject(ProjectStore);
    TestBed.tick();
  });

  it('starts with empty state', () => {
    expect(store.projects()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.role()).toBeNull();
    expect(store.total()).toBe(0);
    expect(store.loaded()).toBe(false);
    expect(store.loading()).toBe(false);
    expect(store.canManage()).toBe(false);
  });

  it('loads workspace, membership and projects', async () => {
    await store.load(workspace.id);

    expect(store.workspace()).toEqual(workspace);
    expect(store.role()).toBe('OWNER');
    expect(store.projects()).toEqual([
      project,
      secondProject
    ]);
    expect(store.total()).toBe(2);
    expect(store.loaded()).toBe(true);
    expect(store.loading()).toBe(false);

    expect(api.getProjects)
      .toHaveBeenCalledWith(workspace.id);

    expect(workspaces.getWorkspace)
      .toHaveBeenCalledWith(workspace.id);

    expect(members.getMember)
      .toHaveBeenCalledWith(
        workspace.id,
        'user-1'
      );
  });

  it('exposes loading state during a request', async () => {
    const response = new Subject<Project[]>();

    api.getProjects.mockReturnValue(response);

    const pending = store.load(workspace.id);

    expect(store.loading()).toBe(true);
    expect(store.canManage()).toBe(false);

    response.next([project]);
    response.complete();

    await pending;

    expect(store.loading()).toBe(false);
    expect(store.loaded()).toBe(true);
  });

  it('supports empty workspaces', async () => {
    api.getProjects.mockReturnValue(of([]));

    await store.load(workspace.id);

    expect(store.loaded()).toBe(true);
    expect(store.total()).toBe(0);
    expect(store.canCreate()).toBe(true);
  });

  it.each([
    ['OWNER', true],
    ['ADMIN', true],
    ['MEMBER', false],
    ['VIEWER', false]
  ] as const)(
    'enforces permissions for %s',
    async (role: WorkspaceRole, allowed: boolean) => {
      members.getMember.mockReturnValue(
        of({ ...membership, role })
      );

      await store.load(workspace.id);

      expect(store.loaded()).toBe(true);
      expect(store.total()).toBe(2);
      expect(store.canManage()).toBe(allowed);
      expect(store.canCreate()).toBe(allowed);
      expect(store.canEdit()).toBe(allowed);
      expect(store.canDelete()).toBe(allowed);
    }
  );

  it('searches names case-insensitively', async () => {
    await store.load(workspace.id);

    expect(store.search('  WEBSITE  '))
      .toEqual([project]);
  });

  it('searches project descriptions', async () => {
    await store.load(workspace.id);

    expect(store.search('company'))
      .toEqual([project]);
  });

  it('returns all projects for blank search', async () => {
    await store.load(workspace.id);

    expect(store.search('   '))
      .toEqual([project, secondProject]);
  });

  it('returns no results for unmatched search', async () => {
    await store.load(workspace.id);

    expect(store.search('unknown')).toEqual([]);
  });

  it('sorts recent projects without mutating state', async () => {
    await store.load(workspace.id);

    expect(store.recentProjects()).toEqual([
      secondProject,
      project
    ]);

    expect(store.projects()).toEqual([
      project,
      secondProject
    ]);
  });

  it('limits recent projects to five', async () => {
    const projects = Array.from(
      { length: 8 },
      (_, index) => ({
        ...project,
        id: `project-${index}`
      })
    );

    api.getProjects.mockReturnValue(of(projects));

    await store.load(workspace.id);

    expect(store.recentProjects()).toHaveLength(5);
    expect(store.total()).toBe(8);
  });

  it('refreshes the current workspace', async () => {
    await store.load(workspace.id);

    api.getProjects.mockReturnValue(
      of([secondProject])
    );

    await store.refresh();

    expect(store.projects()).toEqual([secondProject]);
    expect(api.getProjects).toHaveBeenCalledTimes(2);
  });

  it('does not refresh without a workspace', async () => {
    await store.refresh();

    expect(api.getProjects).not.toHaveBeenCalled();
  });

  it.each([
    [0, 'Unable to connect to the server.'],
    [400, 'The workspace address is invalid.'],
    [401, 'Your session has expired. Please sign in again.'],
    [403, 'You do not have permission to access these projects.'],
    [404, 'The requested workspace could not be found.'],
    [500, 'Unable to load projects. Please try again.']
  ] as const)(
    'handles HTTP status %s',
    async (status, message) => {
      api.getProjects.mockReturnValue(
        throwError(() => new HttpErrorResponse({
          status
        }))
      );

      await store.load(workspace.id);

      expect(store.error()).toBe(message);
      expect(store.loaded()).toBe(false);
      expect(store.loading()).toBe(false);
      expect(store.projects()).toEqual([]);
      expect(store.canManage()).toBe(false);
    }
  );

  it('rejects projects from another workspace', async () => {
    api.getProjects.mockReturnValue(
      of([{
        ...project,
        workspaceId: 'other-workspace'
      }])
    );

    await store.load(workspace.id);

    expect(store.projects()).toEqual([]);
    expect(store.loaded()).toBe(false);
    expect(store.error()).not.toBe('');
  });

  it('rejects membership belonging to another user', async () => {
    members.getMember.mockReturnValue(
      of({
        ...membership,
        userId: 'other-user'
      })
    );

    await store.load(workspace.id);

    expect(store.canManage()).toBe(false);
    expect(store.projects()).toEqual([]);
    expect(store.error()).not.toBe('');
  });

  it('rejects a mismatched workspace response', async () => {
    workspaces.getWorkspace.mockReturnValue(
      of({
        ...workspace,
        id: 'other-workspace'
      })
    );

    await store.load(workspace.id);

    expect(store.workspace()).toBeNull();
    expect(store.projects()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('does not load for an unauthenticated user', async () => {
    userId.set(null);
    TestBed.tick();

    await store.load(workspace.id);

    expect(api.getProjects).not.toHaveBeenCalled();
    expect(store.projects()).toEqual([]);
  });

  it('clears cached data after logout', async () => {
    await store.load(workspace.id);

    userId.set(null);
    TestBed.tick();

    expect(store.projects()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.canManage()).toBe(false);

    userId.set('user-1');
    TestBed.tick();

    expect(store.projects()).toEqual([]);
  });

  it('ignores responses after clear', async () => {
    const response = new Subject<Project[]>();

    api.getProjects.mockReturnValue(response);

    const pending = store.load(workspace.id);

    store.clear();

    response.next([project]);
    response.complete();

    await pending;

    expect(store.projects()).toEqual([]);
    expect(store.workspaceId()).toBeNull();
    expect(store.loaded()).toBe(false);
  });

  it('ignores an older workspace request', async () => {
    const response = new Subject<Project[]>();

    api.getProjects.mockReturnValue(response);

    const oldRequest = store.load(workspace.id);

    const otherId = 'workspace-2';

    workspaces.getWorkspace.mockReturnValue(
      of({ ...workspace, id: otherId })
    );

    members.getMember.mockReturnValue(
      of({ ...membership, workspaceId: otherId })
    );

    api.getProjects.mockReturnValue(
      of([{
        ...secondProject,
        workspaceId: otherId
      }])
    );

    await store.load(otherId);

    response.next([project]);
    response.complete();

    await oldRequest;

    expect(store.workspaceId()).toBe(otherId);
    expect(store.projects()[0].workspaceId)
      .toBe(otherId);
    expect(store.projects()).toHaveLength(1);
  });

  // Additional security and state-isolation tests

  it('immediately hides cached projects after account change', async () => {
    await store.load(workspace.id);

    userId.set('user-2');

    expect(store.projects()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.role()).toBeNull();
    expect(store.canCreate()).toBe(false);
    expect(store.canEdit()).toBe(false);
    expect(store.canDelete()).toBe(false);
  });

  it('does not restore old cached projects after switching accounts', async () => {
    await store.load(workspace.id);

    userId.set('user-2');
    TestBed.tick();

    userId.set('user-1');
    TestBed.tick();

    expect(store.projects()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('ignores pending responses after logout', async () => {
    const response = new Subject<Project[]>();

    api.getProjects.mockReturnValue(response);

    const pending = store.load(workspace.id);

    userId.set(null);
    TestBed.tick();

    response.next([project]);
    response.complete();

    await pending;

    expect(store.projects()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('ignores pending responses after account change', async () => {
    const response = new Subject<Project[]>();

    api.getProjects.mockReturnValue(response);

    const pending = store.load(workspace.id);

    userId.set('user-2');
    TestBed.tick();

    response.next([project]);
    response.complete();

    await pending;

    expect(store.projects()).toEqual([]);
    expect(store.workspace()).toBeNull();
    expect(store.canManage()).toBe(false);
  });

  it('rejects membership from another workspace', async () => {
    members.getMember.mockReturnValue(
      of({
        ...membership,
        workspaceId: 'unauthorized-workspace'
      })
    );

    await store.load(workspace.id);

    expect(store.projects()).toEqual([]);
    expect(store.canManage()).toBe(false);
    expect(store.error()).not.toBe('');
  });

  it('removes cached data when membership is revoked', async () => {
    await store.load(workspace.id);

    members.getMember.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 403
      }))
    );

    await store.refresh();

    expect(store.projects()).toEqual([]);
    expect(store.canCreate()).toBe(false);
    expect(store.canEdit()).toBe(false);
    expect(store.canDelete()).toBe(false);
    expect(store.loaded()).toBe(false);
  });

  it('updates permissions after role downgrade', async () => {
    await store.load(workspace.id);

    expect(store.canManage()).toBe(true);

    members.getMember.mockReturnValue(
      of({
        ...membership,
        role: 'VIEWER'
      })
    );

    await store.refresh();

    expect(store.role()).toBe('VIEWER');
    expect(store.projects()).toHaveLength(2);
    expect(store.canManage()).toBe(false);
    expect(store.canCreate()).toBe(false);
    expect(store.canEdit()).toBe(false);
    expect(store.canDelete()).toBe(false);
  });

  it('does not request projects for a blank workspace ID', async () => {
    await store.load('   ');

    expect(api.getProjects).not.toHaveBeenCalled();
    expect(store.projects()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('revokes cached management rights after a session change', async () => {
    await store.load(workspace.id);
    identityVersion.update(v => v + 1);
    expect(store.canManage()).toBe(false);
    expect(store.projects()).toEqual([]);
    expect(store.role()).toBeNull();
  });
  it('rejects duplicate project identifiers', async () => {
    api.getProjects.mockReturnValue(of([project, project]));
    await store.load(workspace.id);
    expect(store.loaded()).toBe(false);
    expect(store.canManage()).toBe(false);
    expect(store.projects()).toEqual([]);
  });
  it('rejects unknown membership roles', async () => {
    members.getMember.mockReturnValue(of({...membership, role: 'UNKNOWN'}));
    await store.load(workspace.id);
    expect(store.loaded()).toBe(false);
    expect(store.role()).toBeNull();
    expect(store.error()).not.toBe('');
  });
  it('ignores pending project data after a session change', async () => {
    const response = new Subject<Project[]>();
    api.getProjects.mockReturnValue(response);
    const pending = store.load(workspace.id);
    identityVersion.update(v => v + 1);
    response.next([project]);
    response.complete();
    await pending;
    expect(store.projects()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });
});
