import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import {
  ActivatedRoute,
  Router,
  convertToParamMap
} from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { ProjectDetail } from './project-detail';
import { WorkspaceDetail } from '../workspaces/workspace-detail';

import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { BoardColumnService } from '../../core/services/board-column.service';
import { TaskService } from '../../core/services/task.service';
import { ProjectStore } from '../../core/services/project.store';
import { WorkspaceStore } from '../../core/services/workspace.store';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import type {
  Project,
  Workspace,
  BoardColumn
} from '../../core/models';

describe('Project and workspace integration', () => {
  const date = '2026-12-14T00:00:00Z';

  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering',
    description: null,
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  const project: Project = {
    id: 'project-1',
    workspaceId: workspace.id,
    name: 'Website Redesign',
    description: 'Company website',
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  const membership = {
    id: 'membership-1',
    workspaceId: workspace.id,
    userId: 'user-1',
    role: 'OWNER',
    joinedAt: date
  };

  const columns: BoardColumn[] = [
    {
      id: 'column-3',
      projectId: project.id,
      name: 'Done',
      position: 2,
      createdAt: date,
      updatedAt: date
    },
    {
      id: 'column-1',
      projectId: project.id,
      name: 'To Do',
      position: 0,
      createdAt: date,
      updatedAt: date
    },
    {
      id: 'column-2',
      projectId: project.id,
      name: 'In Progress',
      position: 1,
      createdAt: date,
      updatedAt: date
    }
  ];

  const userId = signal<string | null>('user-1');

  const params = new BehaviorSubject(
    convertToParamMap({
      projectId: project.id,
      workspaceId: workspace.id
    })
  );

  const projects = {
    getProject: vi.fn(),
    getProjects: vi.fn(),
    deleteProject: vi.fn()
  };

  const workspaces = {
    getWorkspace: vi.fn()
  };

  const members = {
    getMember: vi.fn(),
    getMembers: vi.fn()
  };

  const boards = {
    getColumns: vi.fn()
  };

  const tasks = {
    getProjectTasks: vi.fn()
  };

  beforeEach(() => {
    vi.resetAllMocks();

    userId.set('user-1');

    params.next(convertToParamMap({
      projectId: project.id,
      workspaceId: workspace.id
    }));

    projects.getProject.mockReturnValue(of(project));
    projects.getProjects.mockReturnValue(of([project]));
    workspaces.getWorkspace.mockReturnValue(of(workspace));
    members.getMember.mockReturnValue(of(membership));
    members.getMembers.mockReturnValue(of([membership]));
    boards.getColumns.mockReturnValue(of(columns));
    tasks.getProjectTasks.mockReturnValue(of([]));

    TestBed.configureTestingModule({
      imports: [
        ProjectDetail,
        WorkspaceDetail
      ],
      providers: [
        {
          provide: AuthService,
          useValue: { userId }
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params }
        },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn().mockResolvedValue(true)
          }
        },
        {
          provide: ProjectService,
          useValue: projects
        },
        {
          provide: WorkspaceService,
          useValue: workspaces
        },
        {
          provide: WorkspaceMemberService,
          useValue: members
        },
        {
          provide: BoardColumnService,
          useValue: boards
        },
        {
          provide: TaskService,
          useValue: tasks
        },
        {
          provide: Dialog,
          useValue: {
            open: vi.fn()
          }
        },
        {
          provide: DialogService,
          useValue: {
            confirm: vi.fn()
          }
        },
        {
          provide: ToastService,
          useValue: {
            success: vi.fn(),
            error: vi.fn()
          }
        },
        {
          provide: ProjectStore,
          useValue: {
            clear: vi.fn()
          }
        },
        {
          provide: WorkspaceStore,
          useValue: {
            clear: vi.fn(),
            load: vi.fn()
          }
        }
      ]
    });

    TestBed.overrideComponent(ProjectDetail, {
      set: {
        template: '',
        imports: []
      }
    });

    TestBed.overrideComponent(WorkspaceDetail, {
      set: {
        template: '',
        imports: []
      }
    });
  });

  function createProjectDetail() {
    const fixture = TestBed.createComponent(ProjectDetail);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  function createWorkspaceDetail() {
    const fixture = TestBed.createComponent(WorkspaceDetail);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('loads project and parent workspace', () => {
    const component = createProjectDetail();

    expect(component.details()?.project).toEqual(project);
    expect(component.details()?.workspace).toEqual(workspace);
    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('');
  });

  it('sorts board columns by position', () => {
    const component = createProjectDetail();

    expect(
      component.details()?.columns?.map(column => column.name)
    ).toEqual([
      'To Do',
      'In Progress',
      'Done'
    ]);
  });

  it('calculates task count', () => {
    tasks.getProjectTasks.mockReturnValue(
      of([{ id: 'task-1' }, { id: 'task-2' }])
    );

    const component = createProjectDetail();

    expect(component.details()?.taskCount).toBe(2);
  });

  it('supports projects with zero tasks', () => {
    const component = createProjectDetail();

    expect(component.details()?.taskCount).toBe(0);
  });

  it('preserves project details when columns fail', () => {
    boards.getColumns.mockReturnValue(
      throwError(() => new Error('Column request failed'))
    );

    const component = createProjectDetail();

    expect(component.details()?.project).toEqual(project);
    expect(component.details()?.columns).toBeNull();
    expect(component.details()?.taskCount).toBe(0);
  });

  it('preserves project details when tasks fail', () => {
    tasks.getProjectTasks.mockReturnValue(
      throwError(() => new Error('Task request failed'))
    );

    const component = createProjectDetail();

    expect(component.details()?.project).toEqual(project);
    expect(component.details()?.taskCount).toBeNull();
    expect(component.details()?.columns).toHaveLength(3);
  });

  it('handles forbidden project access', () => {
    projects.getProject.mockReturnValue(
      throwError(() => new HttpErrorResponse({
        status: 403
      }))
    );

    const component = createProjectDetail();

    expect(component.details()).toBeNull();
    expect(component.error()).not.toBe('');
    expect(component.loading()).toBe(false);
    expect(component.canEdit()).toBe(false);
  });

  it('rejects a mismatched project response', () => {
    projects.getProject.mockReturnValue(
      of({ ...project, id: 'other-project' })
    );

    const component = createProjectDetail();

    expect(component.details()).toBeNull();
    expect(component.error()).not.toBe('');
  });

  it('retries after a failed project request', () => {
    projects.getProject.mockReturnValueOnce(
      throwError(() => new Error('Request failed'))
    );

    const component = createProjectDetail();

    expect(component.error()).not.toBe('');

    component.retry();

    expect(component.details()?.project).toEqual(project);
    expect(component.error()).toBe('');
  });

  it('ignores old responses after route changes', () => {
    const response = new Subject<Project>();

    projects.getProject.mockReturnValueOnce(response);

    const component = createProjectDetail();

    const nextProject = {
      ...project,
      id: 'project-2'
    };

    projects.getProject.mockReturnValue(of(nextProject));

    params.next(convertToParamMap({
      projectId: nextProject.id
    }));

    response.next(project);
    response.complete();

    expect(component.details()?.project.id)
      .toBe(nextProject.id);
  });

  it('loads workspace project and member counts', () => {
    const component = createWorkspaceDetail();

    expect(component.details()?.projectCount).toBe(1);
    expect(component.details()?.memberCount).toBe(1);
    expect(component.recentProjects()).toEqual([project]);

    expect(projects.getProjects)
      .toHaveBeenCalledTimes(1);
  });

  it('sorts recent projects by updated date', () => {
    const newer = {
      ...project,
      id: 'project-2',
      updatedAt: '2026-12-15T00:00:00Z'
    };

    projects.getProjects.mockReturnValue(
      of([project, newer])
    );

    const component = createWorkspaceDetail();

    expect(component.recentProjects())
      .toEqual([newer, project]);
  });

  it('limits recent projects to five', () => {
    projects.getProjects.mockReturnValue(
      of(Array.from({ length: 8 }, (_, index) => ({
        ...project,
        id: `project-${index}`
      })))
    );

    const component = createWorkspaceDetail();

    expect(component.recentProjects()).toHaveLength(5);
    expect(component.details()?.projectCount).toBe(8);
  });

  it('supports empty workspace projects', () => {
    projects.getProjects.mockReturnValue(of([]));

    const component = createWorkspaceDetail();

    expect(component.details()?.projectCount).toBe(0);
    expect(component.recentProjects()).toEqual([]);
    expect(component.canCreateProject()).toBe(true);
  });

  it.each([
    ['OWNER', true],
    ['ADMIN', true],
    ['MEMBER', false],
    ['VIEWER', false]
  ] as const)(
    'enforces workspace creation permission for %s',
    (role, allowed) => {
      members.getMember.mockReturnValue(
        of({ ...membership, role })
      );

      const component = createWorkspaceDetail();

      expect(component.canCreateProject()).toBe(allowed);
      expect(component.recentProjects()).toHaveLength(1);
    }
  );

  it('disables creation when project loading fails', () => {
    projects.getProjects.mockReturnValue(
      throwError(() => new Error('Project request failed'))
    );

    const component = createWorkspaceDetail();

    expect(component.details()?.projectCount).toBeNull();
    expect(component.recentProjects()).toEqual([]);
    expect(component.canCreateProject()).toBe(false);
  });

  it('rejects projects belonging to another workspace', () => {
    projects.getProjects.mockReturnValue(
      of([{
        ...project,
        workspaceId: 'other-workspace'
      }])
    );

    const component = createWorkspaceDetail();

    expect(component.recentProjects()).toEqual([]);
    expect(component.details()?.projectCount).toBeNull();
    expect(component.canCreateProject()).toBe(false);
  });
});
