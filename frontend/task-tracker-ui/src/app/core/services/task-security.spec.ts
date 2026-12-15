import { DashboardStore } from './dashboard.store';
import { TaskList } from '../../features/tasks/task-list';
import { Board } from '../../features/board/board';
import { TaskEditorDialog } from '../../features/tasks/task-editor-dialog/task-editor-dialog';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Dialog, DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
import { FormBuilder } from '@angular/forms';
import { DialogService } from './dialog.service';
import { ToastService } from './toast.service';

import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import {
  describe, it, expect, vi, afterEach
} from 'vitest';

import { AuthService } from '../auth/auth.service';
import { TaskStore } from './task.store';
import { TaskMutationService } from './task-mutation.service';
import { ProjectService } from './project.service';
import { WorkspaceService } from './workspace.service';
import { WorkspaceMemberService } from './workspace-member.service';
import { BoardColumnService } from './board-column.service';
import { TaskService } from './task.service';

import type {
  Project,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  BoardColumn,
  Task,
  TaskRequest
} from '../models';

describe('Task management security', () => {
  const timestamp = '2026-12-15T00:00:00Z';

  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering',
    description: null,
    createdBy: 'user-1',
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const project: Project = {
    id: 'project-1',
    workspaceId: workspace.id,
    name: 'Website',
    description: null,
    createdBy: 'user-1',
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const owner: WorkspaceMember = {
    id: 'membership-1',
    workspaceId: workspace.id,
    userId: 'user-1',
    role: 'OWNER',
    fullName: 'Test Owner',
    joinedAt: timestamp
  };

  const todo: BoardColumn = {
    id: 'column-1',
    projectId: project.id,
    name: 'To Do',
    position: 0,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const done: BoardColumn = {
    ...todo,
    id: 'column-2',
    name: 'Done',
    position: 1
  };

  const task: Task = {
    id: 'task-1',
    projectId: project.id,
    columnId: todo.id,
    title: 'Implement authentication',
    description: 'Configure login',
    assigneeId: owner.userId,
    createdBy: owner.userId,
    priority: 'HIGH',
    position: 0,
    dueDate: null,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const request: TaskRequest = {
    projectId: project.id,
    columnId: todo.id,
    title: 'New task',
    description: null,
    assigneeId: null,
    priority: 'MEDIUM',
    position: 1,
    dueDate: null
  };

  function setup(role: WorkspaceRole = 'OWNER') {
    const userId = signal<string | null>('user-1');
    const identityVersion = signal(0);

    const projects = {
      getProject: vi.fn().mockReturnValue(of(project))
    };

    const workspaces = {
      getWorkspace: vi.fn().mockReturnValue(of(workspace))
    };

    const members = {
      getMembers: vi.fn().mockReturnValue(
        of([{ ...owner, role }])
      )
    };

    const columns = {
      getColumns: vi.fn().mockReturnValue(of([done, todo])),
      createColumn: vi.fn().mockReturnValue(of(todo)),
      updateColumn: vi.fn().mockReturnValue(of(todo)),
      deleteColumn: vi.fn().mockReturnValue(of(undefined))
    };

    const tasks = {
      getProjectTasks: vi.fn().mockReturnValue(of([task])),
      createTask: vi.fn().mockReturnValue(of(task)),
      updateTask: vi.fn().mockReturnValue(of(task)),
      deleteTask: vi.fn().mockReturnValue(of(undefined))
    };

    TestBed.configureTestingModule({
      providers: [
        TaskStore,
        TaskMutationService,
        {
          provide: AuthService,
          useValue: { userId, identityVersion }
        },
        { provide: ProjectService, useValue: projects },
        { provide: WorkspaceService, useValue: workspaces },
        { provide: WorkspaceMemberService, useValue: members },
        { provide: BoardColumnService, useValue: columns },
        { provide: TaskService, useValue: tasks }
      ]
    });

    return {
      store: TestBed.inject(TaskStore),
      mutations: TestBed.inject(TaskMutationService),
      userId,
      identityVersion,
      projects,
      workspaces,
      members,
      columns,
      tasks
    };
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  describe('TaskStore', () => {
    it('loads project task data', async () => {
      const { store } = setup();

      await store.load(project.id);

      expect(store.loaded()).toBe(true);
      expect(store.project()).toEqual(project);
      expect(store.tasks()).toEqual([task]);
    });

    it('sorts columns by position', async () => {
      const { store } = setup();

      await store.load(project.id);

      expect(store.columns()).toEqual([todo, done]);
    });

    it('groups tasks by column', async () => {
      const { store } = setup();

      await store.load(project.id);

      expect(store.tasksForColumn(todo.id)).toEqual([task]);
      expect(store.tasksForColumn(done.id)).toEqual([]);
    });

    it('calculates task statistics', async () => {
      const { store } = setup();

      await store.load(project.id);

      expect(store.totalTasks()).toBe(1);
      expect(store.totalColumns()).toBe(2);
      expect(store.assignedTasks()).toBe(1);
      expect(store.unassignedTasks()).toBe(0);
      expect(store.myTasks()).toEqual([task]);
    });

    it.each([
      'authentication',
      'CONFIGURE',
      'high',
      'Test Owner',
      'To Do'
    ])('searches tasks using %s', async query => {
      const { store } = setup();

      await store.load(project.id);

      expect(store.search(query)).toEqual([task]);
    });

    it('returns no unmatched tasks', async () => {
      const { store } = setup();

      await store.load(project.id);

      expect(store.search('nonexistent')).toEqual([]);
    });

    it.each([
      ['OWNER', true, true],
      ['ADMIN', true, true],
      ['MEMBER', true, false],
      ['VIEWER', false, false]
    ] as const)(
      '%s has correct task permissions',
      async (role, write, manage) => {
        const { store } = setup(role);

        await store.load(project.id);

        expect(store.canRead()).toBe(true);
        expect(store.canCreateTask()).toBe(write);
        expect(store.canEditTask()).toBe(write);
        expect(store.canMoveTask()).toBe(write);
        expect(store.canDeleteTask()).toBe(manage);
        expect(store.canManageColumns()).toBe(manage);
      }
    );

    it('rejects unauthenticated loads', async () => {
      const { store, userId, projects } = setup();

      userId.set(null);

      await store.load(project.id);

      expect(projects.getProject).not.toHaveBeenCalled();
      expect(store.canRead()).toBe(false);
    });

    it('rejects missing workspace membership', async () => {
      const { store, members } = setup();

      members.getMembers.mockReturnValue(of([]));

      await store.load(project.id);

      expect(store.loaded()).toBe(false);
      expect(store.tasks()).toEqual([]);
      expect(store.error()).not.toBe('');
    });

    it('rejects cross-project responses', async () => {
      const { store, tasks } = setup();

      tasks.getProjectTasks.mockReturnValue(
        of([{ ...task, projectId: 'foreign-project' }])
      );

      await store.load(project.id);

      expect(store.canRead()).toBe(false);
      expect(store.tasks()).toEqual([]);
    });

    it('rejects tasks with unknown columns', async () => {
      const { store, tasks } = setup();

      tasks.getProjectTasks.mockReturnValue(
        of([{ ...task, columnId: 'unknown-column' }])
      );

      await store.load(project.id);

      expect(store.loaded()).toBe(false);
    });

    it('rejects duplicate task identifiers', async () => {
      const { store, tasks } = setup();

      tasks.getProjectTasks.mockReturnValue(of([task, task]));

      await store.load(project.id);

      expect(store.loaded()).toBe(false);
    });

    it('rejects duplicate column identifiers', async () => {
      const { store, columns } = setup();

      columns.getColumns.mockReturnValue(of([todo, todo]));

      await store.load(project.id);

      expect(store.loaded()).toBe(false);
    });

    it('rejects negative task positions', async () => {
      const { store, tasks } = setup();

      tasks.getProjectTasks.mockReturnValue(
        of([{ ...task, position: -1 }])
      );

      await store.load(project.id);

      expect(store.loaded()).toBe(false);
    });

    it('recognizes former members', async () => {
      const { store, tasks } = setup();

      tasks.getProjectTasks.mockReturnValue(
        of([{ ...task, assigneeId: 'former-user' }])
      );

      await store.load(project.id);

      expect(store.loaded()).toBe(true);
      expect(store.memberName('former-user')).toBe('Former member');
    });

    it('hides cached data immediately after logout', async () => {
      const { store, userId } = setup();

      await store.load(project.id);

      userId.set(null);

      expect(store.tasks()).toEqual([]);
      expect(store.canWrite()).toBe(false);
    });

    it('hides cached data after account switching', async () => {
      const { store, userId } = setup();

      await store.load(project.id);

      userId.set('another-user');

      expect(store.project()).toBeNull();
      expect(store.tasks()).toEqual([]);
    });

    it('hides data after same-account session changes', async () => {
      const { store, identityVersion } = setup();

      await store.load(project.id);

      identityVersion.update(value => value + 1);

      expect(store.tasks()).toEqual([]);
      expect(store.canRead()).toBe(false);
    });

    it('invalidates context when clearing', async () => {
      const { store } = setup();

      await store.load(project.id);

      const previous = store.contextVersion();

      store.clear();

      expect(store.contextVersion()).toBeGreaterThan(previous);
      expect(store.tasks()).toEqual([]);
    });

    it('preserves context during ordinary refresh', async () => {
      const { store } = setup();

      await store.load(project.id);

      const previous = store.contextVersion();

      await store.refresh();

      expect(store.contextVersion()).toBe(previous);
      expect(store.loaded()).toBe(true);
    });

    it('invalidates context when reopening the same project', async () => {
      const { store } = setup();

      await store.load(project.id);

      const previous = store.contextVersion();

      await store.load(project.id);

      expect(store.contextVersion()).toBeGreaterThan(previous);
    });

    it('ignores pending data after clearing', async () => {
      const { store, projects } = setup();

      const response = new Subject<Project>();

      projects.getProject.mockReturnValue(response);

      const pending = store.load(project.id);

      store.clear();

      response.next(project);
      response.complete();

      await pending;

      expect(store.tasks()).toEqual([]);
      expect(store.loaded()).toBe(false);
    });

    it('ignores older responses after a new load', async () => {
      const { store, projects } = setup();

      const response = new Subject<Project>();

      projects.getProject.mockReturnValueOnce(response);

      const pending = store.load(project.id);

      await store.load(project.id);

      response.next({ ...project, name: 'Stale project' });
      response.complete();

      await pending;

      expect(store.project()?.name).toBe(project.name);
    });

    it('handles forbidden API responses', async () => {
      const { store, projects } = setup();

      projects.getProject.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 403 }))
      );

      await store.load(project.id);

      expect(store.error()).toContain('permission');
      expect(store.canRead()).toBe(false);
    });
  });

  describe('TaskMutationService', () => {
    it('creates tasks for authorized members', async () => {
      const { store, mutations, tasks } = setup('MEMBER');

      await store.load(project.id);

      expect(await mutations.createTask(request)).toBe(true);
      expect(tasks.createTask).toHaveBeenCalledOnce();
      expect(tasks.getProjectTasks).toHaveBeenCalledTimes(2);
    });

    it('blocks viewer task creation', async () => {
      const { store, mutations, tasks } = setup('VIEWER');

      await store.load(project.id);

      expect(await mutations.createTask(request)).toBe(false);
      expect(tasks.createTask).not.toHaveBeenCalled();
    });

    it('blocks member task deletion', async () => {
      const { store, mutations, tasks } = setup('MEMBER');

      await store.load(project.id);

      expect(await mutations.deleteTask(task.id)).toBe(false);
      expect(tasks.deleteTask).not.toHaveBeenCalled();
    });

    it('allows owner task deletion', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      expect(await mutations.deleteTask(task.id)).toBe(true);

      expect(tasks.deleteTask).toHaveBeenCalledWith(
        project.id, task.id
      );
    });

    it.each(['OWNER', 'ADMIN'] as const)(
      'allows %s column creation',
      async role => {
        const { store, mutations, columns } = setup(role);

        await store.load(project.id);

        expect(await mutations.createColumn('Review')).toBe(true);
        expect(columns.createColumn).toHaveBeenCalledOnce();
      }
    );

    it.each(['MEMBER', 'VIEWER'] as const)(
      'blocks %s column creation',
      async role => {
        const { store, mutations, columns } = setup(role);

        await store.load(project.id);

        expect(await mutations.createColumn('Review')).toBe(false);
        expect(columns.createColumn).not.toHaveBeenCalled();
      }
    );

    it('blocks deletion of nonempty columns', async () => {
      const { store, mutations, columns } = setup();

      await store.load(project.id);

      expect(await mutations.deleteColumn(todo.id)).toBe(false);
      expect(columns.deleteColumn).not.toHaveBeenCalled();
    });

    it('allows deletion of empty columns', async () => {
      const { store, mutations, columns } = setup();

      await store.load(project.id);

      expect(await mutations.deleteColumn(done.id)).toBe(true);

      expect(columns.deleteColumn).toHaveBeenCalledWith(
        project.id, done.id
      );
    });

    it.each([
      { title: '' },
      { title: '   ' },
      { title: 'x'.repeat(201) },
      { projectId: 'foreign-project' },
      { columnId: 'unknown-column' },
      { assigneeId: 'unknown-user' },
      { position: -1 },
      { position: 0.5 },
      { position: 99 }
    ])('rejects invalid task request %j', async patch => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      expect(
        await mutations.createTask({ ...request, ...patch })
      ).toBe(false);

      expect(tasks.createTask).not.toHaveBeenCalled();
    });

    it('moves a task while preserving its main fields', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      expect(
        await mutations.moveTask(task.id, done.id, 0)
      ).toBe(true);

      expect(tasks.updateTask).toHaveBeenCalledWith(
        task.id,
        expect.objectContaining({
          projectId: project.id,
          columnId: done.id,
          title: task.title,
          description: task.description,
          assigneeId: task.assigneeId,
          priority: task.priority,
          position: 0
        })
      );
    });

    it('rejects invalid move positions', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      expect(
        await mutations.moveTask(task.id, done.id, 10)
      ).toBe(false);

      expect(tasks.updateTask).not.toHaveBeenCalled();
    });

    it('blocks duplicate pending mutations', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      const response = new Subject<Task>();

      tasks.createTask.mockReturnValue(response);

      const pending = mutations.createTask(request);

      expect(mutations.busy()).toBe(true);
      expect(await mutations.createTask(request)).toBe(false);
      expect(tasks.createTask).toHaveBeenCalledOnce();

      response.next(task);
      response.complete();

      expect(await pending).toBe(true);
      expect(mutations.busy()).toBe(false);
    });

    it('ignores obsolete mutation completion after reopening', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      const response = new Subject<Task>();

      tasks.createTask.mockReturnValue(response);

      const pending = mutations.createTask(request);

      store.clear();

      await store.load(project.id);

      response.next(task);
      response.complete();

      expect(await pending).toBe(false);
      expect(tasks.getProjectTasks).toHaveBeenCalledTimes(2);
      expect(mutations.busy()).toBe(false);
    });

    it('ignores mutation completion after identity changes', async () => {
      const {
        store, mutations, tasks, identityVersion
      } = setup();

      await store.load(project.id);

      const response = new Subject<Task>();

      tasks.createTask.mockReturnValue(response);

      const pending = mutations.createTask(request);

      identityVersion.update(value => value + 1);

      response.next(task);
      response.complete();

      expect(await pending).toBe(false);
      expect(mutations.busy()).toBe(false);
    });

    it('handles rejected backend mutations', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      tasks.createTask.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 403 }))
      );

      expect(await mutations.createTask(request)).toBe(false);
      expect(mutations.error()).toContain('permission');
      expect(mutations.busy()).toBe(false);
    });

    it('distinguishes a saved write from a failed refresh', async () => {
      const { store, mutations, tasks } = setup();

      await store.load(project.id);

      tasks.getProjectTasks.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 0 }))
      );

      expect(await mutations.createTask(request)).toBe(true);
      expect(mutations.error()).toContain('saved');
      expect(store.loaded()).toBe(false);
      expect(mutations.busy()).toBe(false);
    });
  });

  describe('Dashboard aggregation regression', () => {
    function dashboardSetup() {
      const userId = signal<string | null>('user-1');
      const identityVersion = signal(0);

      const workspaces = {
        getWorkspaces: vi.fn().mockReturnValue(of([workspace]))
      };

      const projects = {
        getProjects: vi.fn().mockReturnValue(of([project]))
      };

      const tasks = {
        getProjectTasks: vi.fn().mockReturnValue(of([task]))
      };

      TestBed.configureTestingModule({
        providers: [
          DashboardStore,
          {
            provide: AuthService,
            useValue: { userId, identityVersion }
          },
          { provide: WorkspaceService, useValue: workspaces },
          { provide: ProjectService, useValue: projects },
          { provide: TaskService, useValue: tasks }
        ]
      });

      return {
        dashboard: TestBed.inject(DashboardStore),
        userId,
        identityVersion,
        workspaces,
        projects,
        tasks
      };
    }

    it('aggregates accessible workspace, project and task counts', async () => {
      const { dashboard } = dashboardSetup();

      await dashboard.load();

      expect(dashboard.loaded()).toBe(true);
      expect(dashboard.totalWorkspaces()).toBe(1);
      expect(dashboard.totalProjects()).toBe(1);
      expect(dashboard.totalTasks()).toBe(1);
    });

    it('identifies assigned and high priority tasks', async () => {
      const { dashboard } = dashboardSetup();

      await dashboard.load();

      expect(dashboard.myTasks()).toEqual([task]);
      expect(dashboard.highPriorityTasks()).toEqual([task]);
    });

    it('handles empty workspaces', async () => {
      const { dashboard, workspaces, projects } = dashboardSetup();

      workspaces.getWorkspaces.mockReturnValue(of([]));

      await dashboard.load();

      expect(dashboard.loaded()).toBe(true);
      expect(dashboard.totalTasks()).toBe(0);
      expect(projects.getProjects).not.toHaveBeenCalled();
    });

    it('handles empty projects', async () => {
      const { dashboard, projects, tasks } = dashboardSetup();

      projects.getProjects.mockReturnValue(of([]));

      await dashboard.load();

      expect(dashboard.loaded()).toBe(true);
      expect(dashboard.totalProjects()).toBe(0);
      expect(tasks.getProjectTasks).not.toHaveBeenCalled();
    });

    it('rejects duplicate workspaces', async () => {
      const { dashboard, workspaces } = dashboardSetup();

      workspaces.getWorkspaces.mockReturnValue(
        of([workspace, workspace])
      );

      await dashboard.load();

      expect(dashboard.loaded()).toBe(false);
      expect(dashboard.error()).not.toBe('');
    });

    it('rejects cross-workspace projects', async () => {
      const { dashboard, projects } = dashboardSetup();

      projects.getProjects.mockReturnValue(
        of([{ ...project, workspaceId: 'foreign' }])
      );

      await dashboard.load();

      expect(dashboard.loaded()).toBe(false);
      expect(dashboard.totalProjects()).toBe(0);
    });

    it('rejects cross-project tasks', async () => {
      const { dashboard, tasks } = dashboardSetup();

      tasks.getProjectTasks.mockReturnValue(
        of([{ ...task, projectId: 'foreign' }])
      );

      await dashboard.load();

      expect(dashboard.loaded()).toBe(false);
      expect(dashboard.totalTasks()).toBe(0);
    });

    it('rejects duplicate tasks', async () => {
      const { dashboard, tasks } = dashboardSetup();

      tasks.getProjectTasks.mockReturnValue(of([task, task]));

      await dashboard.load();

      expect(dashboard.loaded()).toBe(false);
    });

    it('does not load without authentication', async () => {
      const { dashboard, userId, workspaces } = dashboardSetup();

      userId.set(null);

      await dashboard.load();

      expect(workspaces.getWorkspaces).not.toHaveBeenCalled();
      expect(dashboard.totalTasks()).toBe(0);
    });

    it('hides cached data after logout', async () => {
      const { dashboard, userId } = dashboardSetup();

      await dashboard.load();

      userId.set(null);

      expect(dashboard.totalTasks()).toBe(0);
      expect(dashboard.loaded()).toBe(false);
    });

    it('hides cached data after identity changes', async () => {
      const { dashboard, identityVersion } = dashboardSetup();

      await dashboard.load();

      identityVersion.update(value => value + 1);

      expect(dashboard.totalTasks()).toBe(0);
    });

    it('ignores obsolete pending requests', async () => {
      const { dashboard, workspaces, identityVersion } =
        dashboardSetup();

      const pending = new Subject<Workspace[]>();

      workspaces.getWorkspaces.mockReturnValue(pending);

      const loading = dashboard.load();

      identityVersion.update(value => value + 1);

      pending.next([workspace]);
      pending.complete();

      await loading;

      expect(dashboard.loaded()).toBe(false);
      expect(dashboard.totalTasks()).toBe(0);
    });

    it('handles forbidden API responses without partial totals', async () => {
      const { dashboard, tasks } = dashboardSetup();

      tasks.getProjectTasks.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 403 }))
      );

      await dashboard.load();

      expect(dashboard.loaded()).toBe(false);
      expect(dashboard.totalTasks()).toBe(0);
      expect(dashboard.error()).toContain('permissions');
    });

    it('clears previously loaded data', async () => {
      const { dashboard } = dashboardSetup();

      await dashboard.load();

      dashboard.clear();

      expect(dashboard.loaded()).toBe(false);
      expect(dashboard.totalTasks()).toBe(0);
    });

    it('resolves project and workspace names', async () => {
      const { dashboard } = dashboardSetup();

      await dashboard.load();

      expect(dashboard.projectName(project.id)).toBe(project.name);
      expect(dashboard.workspaceName(workspace.id)).toBe(workspace.name);
    });

    it('identifies past and upcoming deadlines', async () => {
      const { dashboard, tasks } = dashboardSetup();

      function dateString(offset: number): string {
        const date = new Date();
        date.setDate(date.getDate() + offset);

        return [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, '0'),
          String(date.getDate()).padStart(2, '0')
        ].join('-');
      }

      tasks.getProjectTasks.mockReturnValue(of([
        { ...task, id: 'past', dueDate: dateString(-1) },
        { ...task, id: 'today', dueDate: dateString(0) },
        { ...task, id: 'soon', dueDate: dateString(3) },
        { ...task, id: 'later', dueDate: dateString(8) },
        { ...task, id: 'none', dueDate: null }
      ]));

      await dashboard.load();

      expect(dashboard.overdueTasks().map(item => item.id))
        .toEqual(['past']);

      expect(dashboard.upcomingTasks().map(item => item.id))
        .toEqual(['today', 'soon']);
    });
  });

  describe('Task component behavior', () => {
    async function componentSetup(
      role: WorkspaceRole = 'OWNER',
      editing = false
    ) {
      const userId = signal<string | null>('user-1');
      const identityVersion = signal(0);

      const dialog = { open: vi.fn() };
      const dialogRef = {
        close: vi.fn(),
        disableClose: false
      };

      const toast = {
        success: vi.fn(),
        error: vi.fn()
      };

      const taskApi = {
        getProjectTasks: vi.fn().mockReturnValue(of([task])),
        createTask: vi.fn().mockReturnValue(of(task)),
        updateTask: vi.fn().mockReturnValue(of(task)),
        deleteTask: vi.fn().mockReturnValue(of(undefined))
      };

      const columnApi = {
        getColumns: vi.fn().mockReturnValue(of([todo, done])),
        createColumn: vi.fn().mockReturnValue(of(todo)),
        updateColumn: vi.fn().mockReturnValue(of(todo)),
        deleteColumn: vi.fn().mockReturnValue(of(undefined))
      };

      TestBed.configureTestingModule({
        providers: [
          TaskStore,
          TaskMutationService,
          TaskList,
          Board,
          TaskEditorDialog,
          FormBuilder,
          {
            provide: AuthService,
            useValue: { userId, identityVersion }
          },
          {
            provide: ActivatedRoute,
            useValue: {
              paramMap: of(convertToParamMap({
                projectId: project.id
              }))
            }
          },
          {
            provide: ProjectService,
            useValue: {
              getProject: vi.fn().mockReturnValue(of(project))
            }
          },
          {
            provide: WorkspaceService,
            useValue: {
              getWorkspace: vi.fn().mockReturnValue(of(workspace))
            }
          },
          {
            provide: WorkspaceMemberService,
            useValue: {
              getMembers: vi.fn().mockReturnValue(
                of([{ ...owner, role }])
              )
            }
          },
          { provide: TaskService, useValue: taskApi },
          { provide: BoardColumnService, useValue: columnApi },
          { provide: Dialog, useValue: dialog },
          { provide: DialogRef, useValue: dialogRef },
          {
            provide: DialogService,
            useValue: {
              confirm: vi.fn().mockReturnValue(of(true))
            }
          },
          { provide: ToastService, useValue: toast },
          {
            provide: DIALOG_DATA,
            useValue: {
              projectId: project.id,
              task: editing ? task : undefined
            }
          }
        ]
      });

      const store = TestBed.inject(TaskStore);

      await store.load(project.id);

      return {
        store,
        taskApi,
        columnApi,
        dialog,
        dialogRef,
        toast,
        userId,
        identityVersion
      };
    }

    it('rejects a blank task title', async () => {
      const { taskApi } = await componentSetup();

      const editor = TestBed.inject(TaskEditorDialog);

      editor.form.controls.title.setValue('   ');

      await editor.submit();

      expect(editor.form.invalid).toBe(true);
      expect(taskApi.createTask).not.toHaveBeenCalled();
    });

    it('creates a valid task with normalized title', async () => {
      const { taskApi, dialogRef } = await componentSetup();

      const editor = TestBed.inject(TaskEditorDialog);

      editor.form.controls.title.setValue('  New task  ');

      await editor.submit();

      expect(taskApi.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'New task',
          projectId: project.id,
          columnId: todo.id,
          position: 1
        })
      );

      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('prepopulates the task editing form', async () => {
      await componentSetup('OWNER', true);

      const editor = TestBed.inject(TaskEditorDialog);

      expect(editor.editing).toBe(true);
      expect(editor.form.controls.title.value).toBe(task.title);
      expect(editor.form.controls.priority.value).toBe(task.priority);
    });

    it('updates an existing task', async () => {
      const { taskApi } = await componentSetup('OWNER', true);

      const editor = TestBed.inject(TaskEditorDialog);

      editor.form.controls.title.setValue('Updated task');

      await editor.submit();

      expect(taskApi.updateTask).toHaveBeenCalledWith(
        task.id,
        expect.objectContaining({
          title: 'Updated task',
          position: task.position
        })
      );
    });

    it('prevents viewers from creating tasks', async () => {
      const { taskApi } = await componentSetup('VIEWER');

      const editor = TestBed.inject(TaskEditorDialog);

      editor.form.controls.title.setValue('Unauthorized task');

      await editor.submit();

      expect(taskApi.createTask).not.toHaveBeenCalled();
    });

    it('rejects an editor after the identity changes', async () => {
      const { taskApi, identityVersion } = await componentSetup();

      const editor = TestBed.inject(TaskEditorDialog);

      editor.form.controls.title.setValue('Stale task');

      identityVersion.update(value => value + 1);

      await editor.submit();

      expect(editor.currentContext()).toBe(false);
      expect(taskApi.createTask).not.toHaveBeenCalled();
    });

    it('cancels the editor without saving', async () => {
      const { dialogRef, taskApi } = await componentSetup();

      const editor = TestBed.inject(TaskEditorDialog);

      editor.cancel();

      expect(dialogRef.close).toHaveBeenCalledWith(false);
      expect(taskApi.createTask).not.toHaveBeenCalled();
    });

    it('filters task list by priority and assignee', async () => {
      const { store } = await componentSetup();

      const list = TestBed.inject(TaskList);

      await store.load(project.id);

      list.priorityFilter.set('LOW');
      expect(list.filteredTasks()).toEqual([]);

      list.priorityFilter.set('HIGH');
      list.assigneeFilter.set('ME');
      expect(list.filteredTasks()).toEqual([task]);

      list.assigneeFilter.set('UNASSIGNED');
      expect(list.filteredTasks()).toEqual([]);
    });

    it('clears task list filters', async () => {
      const { store } = await componentSetup();

      const list = TestBed.inject(TaskList);

      await store.load(project.id);

      list.query.set('missing');
      list.priorityFilter.set('LOW');

      list.clearFilters();

      expect(list.query()).toBe('');
      expect(list.priorityFilter()).toBe('ALL');
      expect(list.filteredTasks()).toEqual([task]);
    });

    it('prevents viewers from opening the task editor', async () => {
      const { store, dialog } = await componentSetup('VIEWER');

      const list = TestBed.inject(TaskList);

      await store.load(project.id);
      await list.openEditor();

      expect(dialog.open).not.toHaveBeenCalled();
    });

    it('moves a task to another board column', async () => {
      const { store, taskApi } = await componentSetup();

      const board = TestBed.inject(Board);

      await store.load(project.id);

      const event = {
        target: { value: done.id }
      } as unknown as Event;

      await board.moveTaskTo(task, event);

      expect(taskApi.updateTask).toHaveBeenCalledWith(
        task.id,
        expect.objectContaining({
          columnId: done.id,
          position: 0
        })
      );
    });

    it('rejects movement to an unknown column', async () => {
      const { store, taskApi } = await componentSetup();

      const board = TestBed.inject(Board);

      await store.load(project.id);

      await board.moveTaskTo(task, {
        target: { value: 'unknown' }
      } as unknown as Event);

      expect(taskApi.updateTask).not.toHaveBeenCalled();
    });

    it('prevents viewers from moving board tasks', async () => {
      const { store, taskApi } = await componentSetup('VIEWER');

      const board = TestBed.inject(Board);

      await store.load(project.id);

      await board.moveTaskTo(task, {
        target: { value: done.id }
      } as unknown as Event);

      expect(taskApi.updateTask).not.toHaveBeenCalled();
    });

    it('allows owners to open the column editor', async () => {
      const { store } = await componentSetup();

      const board = TestBed.inject(Board);

      await store.load(project.id);

      board.openColumnEditor();

      expect(board.columnEditor()).toBe('NEW');
    });

    it('prevents members from managing columns', async () => {
      const { store } = await componentSetup('MEMBER');

      const board = TestBed.inject(Board);

      await store.load(project.id);

      board.openColumnEditor();

      expect(board.columnEditor()).toBeNull();
    });

    it('rejects out-of-bounds task reordering', async () => {
      const { store, taskApi } = await componentSetup();

      const board = TestBed.inject(Board);

      await store.load(project.id);

      await board.reorderTask(task, -1);

      expect(taskApi.updateTask).not.toHaveBeenCalled();
    });
  });
});
