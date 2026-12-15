import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { of, Subject } from 'rxjs';

import {
  describe,
  it,
  expect,
  vi,
  afterEach
} from 'vitest';

import { Dashboard } from './dashboard';
import { DashboardStore } from '../../core/services/dashboard.store';
import { AuthService } from '../../core/auth/auth.service';
import { CurrentProfileService } from '../../core/services/current-profile.service';
import { WorkspaceStore } from '../../core/services/workspace.store';
import { ToastService } from '../../core/services/toast.service';
import { WorkspaceCreateDialog } from '../workspaces/workspace-create-dialog';

import type { Workspace } from '../../core/models';

describe('Dashboard', () => {
  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering Team',
    description: 'Software development',
    createdBy: 'user-1',
    createdAt: '2026-12-14T00:00:00Z',
    updatedAt: '2026-12-14T00:00:00Z'
  };

  function setup() {
    const userId = signal<string | null>('user-1');

    const profile = {
      fullName: signal('Test Owner')
    };

    const store = {
      load: vi.fn().mockResolvedValue(undefined),
      loading: signal(false),
      loaded: signal(true),
      error: signal(''),
      clear: vi.fn(),
      total: signal(1),
      recentWorkspaces: signal<Workspace[]>([workspace])
    };

    const overview = {
      load: vi.fn().mockResolvedValue(undefined),
      clear: vi.fn(),
      loading: signal(false),
      loaded: signal(false),
      error: signal(''),
      totalProjects: signal(0),
      totalTasks: signal(0),
      myTasks: signal([]),
      highPriorityTasks: signal([]),
      overdueTasks: signal([]),
      upcomingTasks: signal([]),
      assignedPreview: signal([]),
      recentProjects: signal([]),
      projectName: vi.fn().mockReturnValue('Website'),
      workspaceName: vi.fn().mockReturnValue('Engineering')
    };

    const dialog = {
      open: vi.fn().mockReturnValue({
        closed: of(undefined)
      })
    };

    const toast = {
      success: vi.fn(),
      error: vi.fn()
    };

    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { userId } },
        { provide: CurrentProfileService, useValue: profile },
        { provide: WorkspaceStore, useValue: store },
        { provide: Dialog, useValue: dialog },
        { provide: ToastService, useValue: toast }
      ]
    });

    TestBed.overrideComponent(Dashboard, {
      set: {
        providers: [
          { provide: DashboardStore, useValue: overview }
        ]
      }
    });

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    return {
      fixture,
      element,
      component: fixture.componentInstance,
      store,
      profile,
      dialog,
      toast,
      userId
    };
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('creates the dashboard', () => {
    const { component } = setup();
    expect(component).toBeTruthy();
  });

  it('loads workspace data during initialization', () => {
    const { store } = setup();
    expect(store.load).toHaveBeenCalledOnce();
  });

  it('renders a personalized welcome message', () => {
    const { element } = setup();

    expect(element.textContent)
      .toContain('Welcome back, Test Owner');
  });

  it('updates the welcome message when profile changes', () => {
    const { fixture, profile, element } = setup();

    profile.fullName.set('Updated Owner');
    fixture.detectChanges();

    expect(element.textContent)
      .toContain('Welcome back, Updated Owner');
  });

  it('displays the actual workspace count', () => {
    const { fixture, store, element } = setup();

    store.total.set(7);
    fixture.detectChanges();

    expect(
      element.querySelector('.summary-value')?.textContent?.trim()
    ).toBe('7');
  });

  it('renders recent workspace names', () => {
    const { element } = setup();

    expect(element.textContent)
      .toContain('Engineering Team');
  });

  it('renders workspace descriptions', () => {
    const { element } = setup();

    expect(element.textContent)
      .toContain('Software development');
  });

  it('renders a fallback for missing descriptions', () => {
    const { fixture, store, element } = setup();

    store.recentWorkspaces.set([
      { ...workspace, description: null }
    ]);

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('No description provided.');
  });

  it('links recent workspaces to their details page', () => {
    const { element } = setup();

    expect(
      element.querySelector('.workspace-row')
        ?.getAttribute('href')
    ).toBe('/workspaces/workspace-1');
  });

  it('displays an empty workspace state', () => {
    const { fixture, store, element } = setup();

    store.total.set(0);
    store.recentWorkspaces.set([]);

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('No workspaces yet');
  });

  it('displays the loading state', () => {
    const { fixture, store, element } = setup();

    store.loading.set(true);
    store.loaded.set(false);

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('Loading your workspaces...');
  });

  it('displays API errors', () => {
    const { fixture, store, element } = setup();

    store.error.set('Unable to connect to the server.');

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('Unable to load workspaces');

    expect(element.textContent)
      .toContain('Unable to connect to the server.');
  });

  it('does not display a misleading count on failure', () => {
    const { fixture, store, element } = setup();

    store.error.set('Request failed');
    fixture.detectChanges();

    expect(
      element.querySelector('.summary-value')?.textContent?.trim()
    ).toBe('Unavailable');
  });

  it('refreshes workspace data', () => {
    const { component, store } = setup();

    component.refresh();

    expect(store.load).toHaveBeenCalledTimes(2);
  });

  it('generates initials from a workspace name', () => {
    const { component } = setup();

    expect(component.initials('Engineering Team'))
      .toBe('ET');
  });

  it('handles single-word workspace names', () => {
    const { component } = setup();

    expect(component.initials('Engineering'))
      .toBe('E');
  });

  it('handles empty workspace names', () => {
    const { component } = setup();

    expect(component.initials('   ')).toBe('W');
  });

  it('opens the workspace creation dialog', async () => {
    const { component, dialog } = setup();

    await component.openCreateDialog();

    expect(dialog.open).toHaveBeenCalledWith(
      WorkspaceCreateDialog,
      expect.objectContaining({
        ariaLabel: 'Create workspace'
      })
    );
  });

  it('refreshes data after successful creation', async () => {
    const { component, dialog, store, toast } = setup();

    dialog.open.mockReturnValue({
      closed: of(workspace)
    });

    await component.openCreateDialog();

    expect(store.load).toHaveBeenCalledTimes(2);

    expect(toast.success).toHaveBeenCalledWith(
      'Workspace created successfully'
    );

    expect(component.creating()).toBe(false);
  });

  it('does not refresh data when creation is cancelled', async () => {
    const { component, store, toast } = setup();

    await component.openCreateDialog();

    expect(store.load).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(component.creating()).toBe(false);
  });

  it('requires authentication before opening the dialog', async () => {
    const { component, dialog, userId } = setup();

    userId.set(null);

    await component.openCreateDialog();

    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('prevents duplicate creation dialogs', async () => {
    const { component, dialog } = setup();

    const response = new Subject<Workspace | undefined>();

    dialog.open.mockReturnValue({
      closed: response
    });

    const pending = component.openCreateDialog();

    expect(component.creating()).toBe(true);

    await component.openCreateDialog();

    expect(dialog.open).toHaveBeenCalledOnce();

    response.next(undefined);
    response.complete();

    await pending;

    expect(component.creating()).toBe(false);
  });

  it('handles unexpected dialog failures', async () => {
    const { component, dialog, toast } = setup();

    dialog.open.mockImplementation(() => {
      throw new Error('Dialog failure');
    });

    await component.openCreateDialog();

    expect(toast.error).toHaveBeenCalledWith(
      'Unable to open workspace dialog'
    );

    expect(component.creating()).toBe(false);
  });

  it('ignores creation results after account changes', async () => {
    const {
      component,
      dialog,
      store,
      toast,
      userId
    } = setup();

    const response = new Subject<Workspace>();

    dialog.open.mockReturnValue({
      closed: response
    });

    const pending = component.openCreateDialog();

    userId.set('another-user');

    response.next(workspace);
    response.complete();

    await pending;

    expect(store.load).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(component.creating()).toBe(false);
  });
});
