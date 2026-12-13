import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { of } from 'rxjs';
import { describe, it, expect, vi, afterEach } from 'vitest';

import { WorkspaceDetail } from './workspace-detail';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { ProjectService } from '../../core/services/project.service';
import { WorkspaceStore } from '../../core/services/workspace.store';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import type {
  Workspace,
  WorkspaceRole
} from '../../core/models';

describe('Workspace role permissions', () => {
  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering Team',
    description: 'Test workspace',
    createdBy: 'owner-1',
    createdAt: '2026-12-14T00:00:00Z',
    updatedAt: '2026-12-14T00:00:00Z'
  };

  function setup(role: WorkspaceRole, confirmed = false) {
    const userId = signal<string | null>('user-1');

    const api = {
      getWorkspace: vi.fn(() => of(workspace)),
      deleteWorkspace: vi.fn(() => of(undefined))
    };

    const dialog = {
      open: vi.fn(() => ({
        closed: of(undefined)
      }))
    };

    const confirmation = {
      confirm: vi.fn(() => of(confirmed))
    };

    const router = {
      navigate: vi.fn().mockResolvedValue(true)
    };

    const store = {
      load: vi.fn().mockResolvedValue(undefined),
      clear: vi.fn()
    };

    const toast = {
      success: vi.fn(),
      error: vi.fn()
    };

    TestBed.configureTestingModule({
      imports: [WorkspaceDetail],
      providers: [
        {
          provide: AuthService,
          useValue: { userId }
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({
              workspaceId: workspace.id
            }))
          }
        },
        {
          provide: WorkspaceService,
          useValue: api
        },
        {
          provide: WorkspaceMemberService,
          useValue: {
            getMember: vi.fn(() => of({
              id: 'membership-1',
              workspaceId: workspace.id,
              userId: 'user-1',
              role,
              joinedAt: workspace.createdAt
            })),
            getMembers: vi.fn(() => of([]))
          }
        },
        {
          provide: ProjectService,
          useValue: {
            getProjects: vi.fn(() => of([]))
          }
        },
        { provide: Dialog, useValue: dialog },
        { provide: DialogService, useValue: confirmation },
        { provide: Router, useValue: router },
        { provide: WorkspaceStore, useValue: store },
        { provide: ToastService, useValue: toast }
      ]
    });

    TestBed.overrideComponent(WorkspaceDetail, {
      set: { template: '', imports: [] }
    });

    const fixture = TestBed.createComponent(WorkspaceDetail);
    fixture.detectChanges();

    return {
      component: fixture.componentInstance,
      api,
      dialog,
      confirmation,
      router,
      store,
      toast,
      userId
    };
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  const roles: {
    role: WorkspaceRole;
    edit: boolean;
    remove: boolean;
  }[] = [
    { role: 'OWNER', edit: true, remove: true },
    { role: 'ADMIN', edit: true, remove: false },
    { role: 'MEMBER', edit: false, remove: false },
    { role: 'VIEWER', edit: false, remove: false }
  ];

  for (const entry of roles) {
    it(`${entry.role} can view workspace details`, () => {
      const { component } = setup(entry.role);

      expect(component.workspace()?.id).toBe(workspace.id);
      expect(component.role()).toBe(entry.role);
      expect(component.loading()).toBe(false);
    });

    it(`${entry.role} has correct edit permission`, () => {
      const { component } = setup(entry.role);
      expect(component.canEdit()).toBe(entry.edit);
    });

    it(`${entry.role} has correct delete permission`, () => {
      const { component } = setup(entry.role);
      expect(component.canDelete()).toBe(entry.remove);
    });

    it(`${entry.role} edit action respects permissions`, async () => {
      const { component, dialog } = setup(entry.role);

      await component.editWorkspace();

      expect(dialog.open).toHaveBeenCalledTimes(
        entry.edit ? 1 : 0
      );
    });

    it(`${entry.role} delete action respects permissions`, async () => {
      const { component, confirmation, api } =
        setup(entry.role);

      await component.deleteWorkspace();

      expect(confirmation.confirm).toHaveBeenCalledTimes(
        entry.remove ? 1 : 0
      );

      expect(api.deleteWorkspace).not.toHaveBeenCalled();
    });
  }

  it('cancelling deletion preserves the workspace', async () => {
    const { component, api, router } = setup('OWNER', false);

    await component.deleteWorkspace();

    expect(api.deleteWorkspace).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.workspace()?.id).toBe(workspace.id);
    expect(component.busy()).toBe(false);
  });

  it('confirmed owner deletion calls the API', async () => {
    const { component, api, router, store, toast } =
      setup('OWNER', true);

    await component.deleteWorkspace();

    expect(api.deleteWorkspace).toHaveBeenCalledWith(
      workspace.id
    );

    expect(store.clear).toHaveBeenCalledOnce();

    expect(router.navigate).toHaveBeenCalledWith(
      ['/workspaces'],
      { replaceUrl: true }
    );

    expect(toast.success).toHaveBeenCalled();
    expect(component.busy()).toBe(false);
  });

  it('membership role is not inferred from createdBy', () => {
    const { component } = setup('VIEWER');

    expect(component.role()).toBe('VIEWER');
    expect(component.canEdit()).toBe(false);
    expect(component.canDelete()).toBe(false);
  });

  it('account changes hide previous workspace details', () => {
    const { component, userId } = setup('OWNER');

    userId.set('another-user');

    expect(component.workspace()).toBeNull();
    expect(component.role()).toBeNull();
    expect(component.canEdit()).toBe(false);
    expect(component.canDelete()).toBe(false);
  });

  it('signing out removes workspace permissions', () => {
    const { component, userId } = setup('OWNER');

    userId.set(null);

    expect(component.workspace()).toBeNull();
    expect(component.canEdit()).toBe(false);
    expect(component.canDelete()).toBe(false);
  });
});
