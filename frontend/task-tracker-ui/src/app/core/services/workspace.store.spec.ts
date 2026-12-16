import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach
} from 'vitest';

import { WorkspaceStore } from './workspace.store';
import { WorkspaceService } from './workspace.service';
import { AuthService } from '../auth/auth.service';
import type { Workspace } from '../models';

describe('WorkspaceStore', () => {
  let store: WorkspaceStore;

  const userId = signal<string | null>('user-1');

  const api = {
    getWorkspaces: vi.fn()
  };

  function makeWorkspace(
    id: string,
    name: string,
    description: string | null = null,
    updatedAt = '2026-12-14T00:00:00Z'
  ): Workspace {
    return {
      id,
      name,
      description,
      createdBy: 'user-1',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt
    };
  }

  const engineering = makeWorkspace(
    'workspace-1',
    'Engineering Team',
    'Software development'
  );

  const design = makeWorkspace(
    'workspace-2',
    'Design Team',
    'Product design'
  );

  const identityVersion = signal(0);

  beforeEach(() => {
    identityVersion.set(0);
    userId.set('user-1');

    api.getWorkspaces.mockReset();
    api.getWorkspaces.mockReturnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        WorkspaceStore,
        {
          provide: AuthService,
          useValue: { userId, identityVersion }
        },
        {
          provide: WorkspaceService,
          useValue: api
        }
      ]
    });

    store = TestBed.inject(WorkspaceStore);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('starts with an empty state', () => {
    expect(store.workspaces()).toEqual([]);
    expect(store.total()).toBe(0);
    expect(store.loading()).toBe(false);
    expect(store.loaded()).toBe(false);
    expect(store.error()).toBe('');
  });

  it('loads workspaces successfully', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering, design])
    );

    await store.load();

    expect(store.workspaces()).toEqual([
      engineering,
      design
    ]);

    expect(store.total()).toBe(2);
    expect(store.loaded()).toBe(true);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBe('');
  });

  it('handles an empty workspace response', async () => {
    await store.load();

    expect(store.workspaces()).toEqual([]);
    expect(store.total()).toBe(0);
    expect(store.loaded()).toBe(true);
  });

  it('exposes loading state while a request is pending', async () => {
    const response = new Subject<Workspace[]>();

    api.getWorkspaces.mockReturnValue(response);

    const pending = store.load();

    expect(store.loading()).toBe(true);

    response.next([engineering]);
    response.complete();

    await pending;

    expect(store.loading()).toBe(false);
    expect(store.loaded()).toBe(true);
  });

  it('does not request workspaces without authentication', async () => {
    userId.set(null);

    await store.load();

    expect(api.getWorkspaces).not.toHaveBeenCalled();
    expect(store.workspaces()).toEqual([]);
    expect(store.loading()).toBe(false);
  });

  it('searches workspace names case-insensitively', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering, design])
    );

    await store.load();

    expect(store.search('ENGINEERING')).toEqual([
      engineering
    ]);
  });

  it('searches workspace descriptions', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering, design])
    );

    await store.load();

    expect(store.search('software')).toEqual([
      engineering
    ]);
  });

  it('trims whitespace from search queries', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering, design])
    );

    await store.load();

    expect(store.search('  design  ')).toEqual([
      design
    ]);
  });

  it('returns all workspaces for an empty query', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering, design])
    );

    await store.load();

    expect(store.search('')).toEqual([
      engineering,
      design
    ]);

    expect(store.search('   ')).toEqual([
      engineering,
      design
    ]);
  });

  it('returns no results for an unmatched query', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering])
    );

    await store.load();

    expect(store.search('finance')).toEqual([]);
  });

  it('handles null workspace descriptions', async () => {
    const workspace = makeWorkspace(
      'workspace-3',
      'Operations'
    );

    api.getWorkspaces.mockReturnValue(of([workspace]));

    await store.load();

    expect(store.search('missing')).toEqual([]);
    expect(store.search('operations')).toEqual([
      workspace
    ]);
  });

  it('sorts recent workspaces by latest update', async () => {
    const older = makeWorkspace(
      'old',
      'Older',
      null,
      '2026-12-01T00:00:00Z'
    );

    const newer = makeWorkspace(
      'new',
      'Newer',
      null,
      '2026-12-14T00:00:00Z'
    );

    api.getWorkspaces.mockReturnValue(
      of([older, newer])
    );

    await store.load();

    expect(store.recentWorkspaces()).toEqual([
      newer,
      older
    ]);
  });

  it('limits recent workspaces to five', async () => {
    const workspaces = Array.from(
      { length: 7 },
      (_, index) => makeWorkspace(
        `workspace-${index}`,
        `Workspace ${index}`,
        null,
        `2026-12-0${index + 1}T00:00:00Z`
      )
    );

    api.getWorkspaces.mockReturnValue(of(workspaces));

    await store.load();

    expect(store.total()).toBe(7);
    expect(store.recentWorkspaces()).toHaveLength(5);
    expect(store.recentWorkspaces()[0].id)
      .toBe('workspace-6');
  });

  it('does not mutate workspace order when sorting recent items', async () => {
    const original = [engineering, design];

    api.getWorkspaces.mockReturnValue(of(original));

    await store.load();

    store.recentWorkspaces();

    expect(store.workspaces()).toEqual(original);
  });

  const errors = [
    {
      status: 0,
      message: 'Unable to connect to the server.'
    },
    {
      status: 401,
      message: 'Your session has expired. Please sign in again.'
    },
    {
      status: 403,
      message: 'You do not have permission to access these workspaces.'
    },
    {
      status: 404,
      message: 'The requested workspace could not be found.'
    },
    {
      status: 500,
      message: 'Unable to load workspaces. Please try again.'
    }
  ];

  for (const entry of errors) {
    it(`handles HTTP ${entry.status} errors`, async () => {
      api.getWorkspaces.mockReturnValue(
        throwError(() => new HttpErrorResponse({
          status: entry.status
        }))
      );

      await store.load();

      expect(store.error()).toBe(entry.message);
      expect(store.loading()).toBe(false);
      expect(store.loaded()).toBe(false);
    });
  }

  it('handles unexpected errors', async () => {
    api.getWorkspaces.mockReturnValue(
      throwError(() => new Error('Unexpected error'))
    );

    await store.load();

    expect(store.error()).toBe(
      'Unable to load workspaces. Please try again.'
    );
  });

  it('recovers after a failed request', async () => {
    api.getWorkspaces.mockReturnValueOnce(
      throwError(() => new Error('Request failed'))
    );

    await store.load();

    expect(store.error()).not.toBe('');

    api.getWorkspaces.mockReturnValue(
      of([engineering])
    );

    await store.load();

    expect(store.error()).toBe('');
    expect(store.loaded()).toBe(true);
    expect(store.total()).toBe(1);
  });

  it('clears all workspace state', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering])
    );

    await store.load();

    store.clear();

    expect(store.workspaces()).toEqual([]);
    expect(store.total()).toBe(0);
    expect(store.loaded()).toBe(false);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBe('');
  });

  it('hides workspace data after logout', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering])
    );

    await store.load();

    userId.set(null);

    expect(store.workspaces()).toEqual([]);
    expect(store.total()).toBe(0);
    expect(store.loaded()).toBe(false);
  });

  it('isolates data between different accounts', async () => {
    api.getWorkspaces.mockReturnValue(
      of([engineering])
    );

    await store.load();

    userId.set('user-2');

    expect(store.workspaces()).toEqual([]);

    api.getWorkspaces.mockReturnValue(of([design]));

    await store.load();

    expect(store.workspaces()).toEqual([design]);
  });

  it('ignores an outdated request after a newer request', async () => {
    const first = new Subject<Workspace[]>();
    const second = new Subject<Workspace[]>();

    api.getWorkspaces
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second);

    const firstLoad = store.load();
    const secondLoad = store.load();

    second.next([design]);
    second.complete();

    await secondLoad;

    first.next([engineering]);
    first.complete();

    await firstLoad;

    expect(store.workspaces()).toEqual([design]);
  });

  it('ignores pending responses after clear', async () => {
    const response = new Subject<Workspace[]>();

    api.getWorkspaces.mockReturnValue(response);

    const pending = store.load();

    store.clear();

    response.next([engineering]);
    response.complete();

    await pending;

    expect(store.workspaces()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('ignores pending responses after an account change', async () => {
    const response = new Subject<Workspace[]>();

    api.getWorkspaces.mockReturnValue(response);

    const pending = store.load();

    userId.set('user-2');

    response.next([engineering]);
    response.complete();

    await pending;

    expect(store.workspaces()).toEqual([]);
    expect(store.total()).toBe(0);
  });

  it('ignores errors from outdated requests', async () => {
    const first = new Subject<Workspace[]>();

    api.getWorkspaces
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(of([design]));

    const firstLoad = store.load();

    await store.load();

    first.error(new Error('Outdated request failed'));

    await firstLoad;

    expect(store.workspaces()).toEqual([design]);
    expect(store.error()).toBe('');
  });

  it('clears cached data after logout and same-account login', async () => {
    api.getWorkspaces.mockReturnValue(of([engineering]));

    await store.load();
    TestBed.tick();

    expect(store.total()).toBe(1);

    userId.set(null);
    TestBed.tick();

    userId.set('user-1');
    TestBed.tick();

    expect(store.workspaces()).toEqual([]);
    expect(store.loaded()).toBe(false);
    expect(store.total()).toBe(0);
  });

  it('rejects old responses after logout and same-account login', async () => {
    const response = new Subject<Workspace[]>();

    api.getWorkspaces.mockReturnValue(response);

    const pending = store.load();

    TestBed.tick();

    userId.set(null);
    TestBed.tick();

    userId.set('user-1');
    TestBed.tick();

    response.next([engineering]);
    response.complete();

    await pending;

    expect(store.workspaces()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('does not restore old account data when switching back', async () => {
    api.getWorkspaces.mockReturnValue(of([engineering]));

    await store.load();
    TestBed.tick();

    userId.set('user-2');
    TestBed.tick();

    userId.set('user-1');
    TestBed.tick();

    expect(store.workspaces()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('preserves fresh data loaded for the active account', async () => {
    api.getWorkspaces.mockReturnValue(of([engineering]));

    await store.load();
    TestBed.tick();

    userId.set('user-2');

    api.getWorkspaces.mockReturnValue(of([design]));

    await store.load();
    TestBed.tick();

    expect(store.workspaces()).toEqual([design]);
    expect(store.loaded()).toBe(true);
  });

  it('clears previous account errors after logout', async () => {
    api.getWorkspaces.mockReturnValue(
      throwError(() => new Error('Request failed'))
    );

    await store.load();
    TestBed.tick();

    expect(store.error()).not.toBe('');

    userId.set(null);
    TestBed.tick();

    userId.set('user-1');
    TestBed.tick();

    expect(store.error()).toBe('');
    expect(store.loading()).toBe(false);
    expect(store.loaded()).toBe(false);
  });

  it('hides cached workspaces after a same-user session change', async () => {
    api.getWorkspaces.mockReturnValue(of([engineering]));
    await store.load();
    identityVersion.update(v => v + 1);
    expect(store.workspaces()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });
  it('rejects a pending response from an earlier session', async () => {
    const response = new Subject<Workspace[]>();
    api.getWorkspaces.mockReturnValue(response);
    const pending = store.load();
    identityVersion.update(v => v + 1);
    response.next([engineering]);
    response.complete();
    await pending;
    expect(store.workspaces()).toEqual([]);
    expect(store.loading()).toBe(false);
  });
  it('rejects duplicate workspace identifiers', async () => {
    api.getWorkspaces.mockReturnValue(of([engineering, engineering]));
    await store.load();
    expect(store.loaded()).toBe(false);
    expect(store.workspaces()).toEqual([]);
    expect(store.error()).not.toBe('');
  });
});
