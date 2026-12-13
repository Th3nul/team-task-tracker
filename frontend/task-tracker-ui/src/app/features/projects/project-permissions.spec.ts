import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { of } from 'rxjs';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { ProjectDetail } from './project-detail';

import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { BoardColumnService } from '../../core/services/board-column.service';
import { TaskService } from '../../core/services/task.service';
import { ProjectStore } from '../../core/services/project.store';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import type {
  Project,
  Workspace,
  WorkspaceRole
} from '../../core/models';

describe('Project permissions', () => {
  const userId = signal<string | null>('user-1');

  const timestamp = '2026-12-14T00:00:00Z';

  const project: Project = {
    id: 'project-1',
    workspaceId: 'workspace-1',
    name: 'Website Redesign',
    description: 'Project description',
    createdBy: 'owner-1',
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering Team',
    description: null,
    createdBy: 'owner-1',
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const api = {
    getProject: vi.fn(),
    deleteProject: vi.fn()
  };

  const members = {
    getMember: vi.fn()
  };

  const dialog = {
    open: vi.fn()
  };

  const confirmation = {
    confirm: vi.fn()
  };

  const router = {
    navigate: vi.fn()
  };

  const store = {
    clear: vi.fn()
  };

  const toast = {
    success: vi.fn(),
    error: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    userId.set('user-1');

    api.getProject.mockReturnValue(of(project));
    api.deleteProject.mockReturnValue(of(undefined));

    dialog.open.mockReturnValue({
      closed: of(undefined)
    });

    confirmation.confirm.mockReturnValue(of(false));
    router.navigate.mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [ProjectDetail],
      providers: [
        {
          provide: AuthService,
          useValue: { userId }
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(
              convertToParamMap({
                projectId: project.id
              })
            )
          }
        },
        {
          provide: ProjectService,
          useValue: api
        },
        {
          provide: WorkspaceService,
          useValue: {
            getWorkspace: vi.fn()
              .mockReturnValue(of(workspace))
          }
        },
        {
          provide: WorkspaceMemberService,
          useValue: members
        },
        {
          provide: BoardColumnService,
          useValue: {
            getColumns: vi.fn()
              .mockReturnValue(of([]))
          }
        },
        {
          provide: TaskService,
          useValue: {
            getProjectTasks: vi.fn()
              .mockReturnValue(of([]))
          }
        },
        {
          provide: Dialog,
          useValue: dialog
        },
        {
          provide: DialogService,
          useValue: confirmation
        },
        {
          provide: Router,
          useValue: router
        },
        {
          provide: ProjectStore,
          useValue: store
        },
        {
          provide: ToastService,
          useValue: toast
        }
      ]
    }).overrideComponent(ProjectDetail, {
      set: {
        template: '',
        imports: []
      }
    }).compileComponents();
  });

  function createComponent(
    role: WorkspaceRole
  ): ProjectDetail {
    members.getMember.mockReturnValue(
      of({
        id: 'membership-1',
        workspaceId: workspace.id,
        userId: userId(),
        role,
        joinedAt: timestamp
      })
    );

    const fixture =
      TestBed.createComponent(ProjectDetail);

    fixture.detectChanges();

    return fixture.componentInstance;
  }

  const roles: WorkspaceRole[] = [
    'OWNER',
    'ADMIN',
    'MEMBER',
    'VIEWER'
  ];

  for (const role of roles) {
    const canManage =
      role === 'OWNER' || role === 'ADMIN';

    describe(role, () => {
      it('can view project details', () => {
        const component = createComponent(role);

        expect(component.project()).toEqual(project);
        expect(component.role()).toBe(role);
        expect(component.loading()).toBe(false);
      });

      it('has correct edit permission', () => {
        const component = createComponent(role);

        expect(component.canEdit()).toBe(canManage);
      });

      it('has correct delete permission', () => {
        const component = createComponent(role);

        expect(component.canDelete()).toBe(canManage);
      });

      it('only opens edit dialog when authorized', async () => {
        const component = createComponent(role);

        await component.editProject();

        expect(dialog.open).toHaveBeenCalledTimes(
          canManage ? 1 : 0
        );
      });

      it('only opens delete confirmation when authorized', async () => {
        const component = createComponent(role);

        await component.deleteProject();

        expect(confirmation.confirm)
          .toHaveBeenCalledTimes(canManage ? 1 : 0);

        expect(api.deleteProject)
          .not.toHaveBeenCalled();
      });
    });
  }

  it('preserves project when deletion is cancelled', async () => {
    const component = createComponent('OWNER');

    confirmation.confirm.mockReturnValue(of(false));

    await component.deleteProject();

    expect(api.deleteProject).not.toHaveBeenCalled();
    expect(component.project()).toEqual(project);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  for (const role of ['OWNER', 'ADMIN'] as const) {
    it(`allows confirmed deletion by ${role}`, async () => {
      const component = createComponent(role);

      confirmation.confirm.mockReturnValue(of(true));

      await component.deleteProject();

      expect(api.deleteProject)
        .toHaveBeenCalledExactlyOnceWith(project.id);

      expect(store.clear).toHaveBeenCalled();

      expect(toast.success)
        .toHaveBeenCalledWith(
          'Project deleted successfully'
        );

      expect(router.navigate).toHaveBeenCalledWith(
        ['/workspaces', workspace.id, 'projects'],
        { replaceUrl: true }
      );
    });
  }

  it('refreshes details after successful editing', async () => {
    const component = createComponent('ADMIN');

    dialog.open.mockReturnValue({
      closed: of({
        ...project,
        name: 'Updated Project'
      })
    });

    await component.editProject();

    expect(store.clear).toHaveBeenCalled();

    expect(toast.success).toHaveBeenCalledWith(
      'Project updated successfully'
    );

    expect(api.getProject).toHaveBeenCalledTimes(2);
  });

  it('does not infer permissions from project creator', () => {
    userId.set('owner-1');

    const component = createComponent('VIEWER');

    expect(component.project()?.createdBy)
      .toBe(userId());

    expect(component.canEdit()).toBe(false);
    expect(component.canDelete()).toBe(false);
  });

  it('hides project details after account change', () => {
    const component = createComponent('OWNER');

    userId.set('another-user');

    expect(component.project()).toBeNull();
    expect(component.canEdit()).toBe(false);
    expect(component.canDelete()).toBe(false);
  });

  it('removes permissions after logout', async () => {
    const component = createComponent('OWNER');

    userId.set(null);

    expect(component.project()).toBeNull();
    expect(component.canManage()).toBe(false);

    await component.editProject();
    await component.deleteProject();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(confirmation.confirm).not.toHaveBeenCalled();
    expect(api.deleteProject).not.toHaveBeenCalled();
  });

  it('rejects membership belonging to another workspace', () => {
    members.getMember.mockReturnValue(
      of({
        id: 'membership-2',
        workspaceId: 'different-workspace',
        userId: 'user-1',
        role: 'OWNER',
        joinedAt: timestamp
      })
    );

    const fixture =
      TestBed.createComponent(ProjectDetail);

    fixture.detectChanges();

    const component = fixture.componentInstance;

    expect(component.project()).toBeNull();
    expect(component.canManage()).toBe(false);
    expect(component.error()).not.toBe('');
  });
});
