import {
  Injectable,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, forkJoin } from 'rxjs';

import { AuthService } from '../auth/auth.service';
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
  Task
} from '../models';

interface TaskState {
  userId: string | null;
  identityVersion: number;
  projectId: string | null;
  project: Project | null;
  workspace: Workspace | null;
  role: WorkspaceRole | null;
  members: WorkspaceMember[];
  columns: BoardColumn[];
  tasks: Task[];
  loading: boolean;
  loaded: boolean;
  error: string;
}

function initialState(): TaskState {
  return {
    userId: null,
    identityVersion: -1,
    projectId: null,
    project: null,
    workspace: null,
    role: null,
    members: [],
    columns: [],
    tasks: [],
    loading: false,
    loaded: false,
    error: ''
  };
}

const ROLES = new Set([
  'OWNER',
  'ADMIN',
  'MEMBER',
  'VIEWER'
]);

const PRIORITIES = new Set([
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT'
]);

@Injectable({ providedIn: 'root' })
export class TaskStore {
  private readonly auth = inject(AuthService);
  private readonly projectApi = inject(ProjectService);
  private readonly workspaceApi = inject(WorkspaceService);
  private readonly memberApi = inject(WorkspaceMemberService);
  private readonly columnApi = inject(BoardColumnService);
  private readonly taskApi = inject(TaskService);

  private readonly state = signal<TaskState>(initialState());

  private requestId = 0;

  private readonly contextEpoch = signal(0);

  readonly contextVersion =
    this.contextEpoch.asReadonly();

  private identityVersion(): number {
    return this.auth.identityVersion?.() ?? 0;
  }

  private readonly active = computed(() => {
    const state = this.state();

    return state.userId === this.auth.userId() &&
      state.identityVersion === this.identityVersion()
      ? state
      : initialState();
  });

  readonly projectId = computed(() => this.active().projectId);
  readonly project = computed(() => this.active().project);
  readonly workspace = computed(() => this.active().workspace);
  readonly role = computed(() => this.active().role);
  readonly members = computed(() => this.active().members);
  readonly columns = computed(() => this.active().columns);
  readonly tasks = computed(() => this.active().tasks);

  readonly loading = computed(() => this.active().loading);
  readonly loaded = computed(() => this.active().loaded);
  readonly error = computed(() => this.active().error);

  readonly totalTasks = computed(() => this.tasks().length);
  readonly totalColumns = computed(() => this.columns().length);

  readonly assignedTasks = computed(() =>
    this.tasks().filter(task => task.assigneeId !== null).length
  );

  readonly unassignedTasks = computed(() =>
    this.tasks().filter(task => task.assigneeId === null).length
  );

  readonly myTasks = computed(() => {
    const userId = this.auth.userId();

    return userId
      ? this.tasks().filter(task => task.assigneeId === userId)
      : [];
  });

  readonly canRead = computed(() =>
    this.loaded() &&
    !this.loading() &&
    !this.error() &&
    this.role() !== null
  );

  readonly canWrite = computed(() =>
    this.canRead() &&
    (
      this.role() === 'OWNER' ||
      this.role() === 'ADMIN' ||
      this.role() === 'MEMBER'
    )
  );

  readonly canManage = computed(() =>
    this.canRead() &&
    (
      this.role() === 'OWNER' ||
      this.role() === 'ADMIN'
    )
  );

  readonly canCreateTask = computed(() => this.canWrite());
  readonly canEditTask = computed(() => this.canWrite());
  readonly canMoveTask = computed(() => this.canWrite());
  readonly canDeleteTask = computed(() => this.canManage());
  readonly canManageColumns = computed(() => this.canManage());

  readonly groups = computed(() => {
    const grouped = new Map<string, Task[]>();

    for (const column of this.columns()) {
      grouped.set(column.id, []);
    }

    for (const task of this.tasks()) {
      grouped.get(task.columnId)?.push(task);
    }

    return this.columns().map(column => ({
      column,
      tasks: (grouped.get(column.id) ?? [])
        .sort((a, b) => a.position - b.position)
    }));
  });

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      const version = this.identityVersion();

      untracked(() => {
        const current = this.state();

        if (
          current.userId !== userId ||
          current.identityVersion !== version
        ) {
          this.clear();
        }
      });
    });
  }

  async load(projectId: string): Promise<void> {
    this.contextEpoch.update(value => value + 1);
    await this.loadProject(projectId);
  }

  private async loadProject(projectId: string): Promise<void> {
    const userId = this.auth.userId();
    const identityVersion = this.identityVersion();

    if (!userId || !projectId.trim()) {
      this.clear();
      return;
    }

    const requestId = ++this.requestId;

    const context = {
      userId,
      identityVersion,
      projectId
    };

    this.state.set({
      ...initialState(),
      ...context,
      loading: true
    });

    const isCurrent = () =>
      requestId === this.requestId &&
      userId === this.auth.userId() &&
      identityVersion === this.identityVersion() &&
      projectId === this.state().projectId;

    try {
      const project = await firstValueFrom(
        this.projectApi.getProject(projectId)
      );

      if (!isCurrent()) {
        return;
      }

      if (
        project.id !== projectId ||
        !project.workspaceId
      ) {
        throw new Error('Invalid project response');
      }

      const workspaceId = project.workspaceId;

      const result = await firstValueFrom(
        forkJoin({
          workspace: this.workspaceApi.getWorkspace(workspaceId),
          members: this.memberApi.getMembers(workspaceId),
          columns: this.columnApi.getColumns(projectId),
          tasks: this.taskApi.getProjectTasks(projectId)
        })
      );

      if (!isCurrent()) {
        return;
      }

      const actor = result.members.find(
        member => member.userId === userId
      );

      const columnIds = new Set(
        result.columns.map(column => column.id)
      );

      if (
        result.workspace.id !== workspaceId ||
        !actor ||
        !ROLES.has(actor.role) ||

        result.members.some(member =>
          member.workspaceId !== workspaceId ||
          !ROLES.has(member.role)
        ) ||

        new Set(
          result.members.map(member => member.userId)
        ).size !== result.members.length ||

        new Set(
          result.members.map(member => member.id)
        ).size !== result.members.length ||

        columnIds.size !== result.columns.length ||

        result.columns.some(column =>
          column.projectId !== projectId ||
          !Number.isInteger(column.position) ||
          column.position < 0
        ) ||

        new Set(
          result.tasks.map(task => task.id)
        ).size !== result.tasks.length ||

        result.tasks.some(task =>
          task.projectId !== projectId ||
          !columnIds.has(task.columnId) ||
          !PRIORITIES.has(task.priority) ||
          !Number.isInteger(task.position) ||
          task.position < 0
        )
      ) {
        throw new Error('Invalid task data response');
      }

      this.state.set({
        ...context,
        project,
        workspace: result.workspace,
        role: actor.role,
        members: result.members,
        columns: [...result.columns].sort(
          (a, b) => a.position - b.position
        ),
        tasks: [...result.tasks],
        loading: false,
        loaded: true,
        error: ''
      });

    } catch (error) {
      if (!isCurrent()) {
        return;
      }

      this.state.set({
        ...initialState(),
        ...context,
        error: this.errorMessage(error)
      });
    }
  }

  async refresh(): Promise<void> {
    const projectId = this.projectId();

    if (projectId) {
      await this.loadProject(projectId);
    }
  }

  tasksForColumn(columnId: string): Task[] {
    return this.groups().find(
      group => group.column.id === columnId
    )?.tasks ?? [];
  }

  findTask(taskId: string): Task | undefined {
    return this.tasks().find(task => task.id === taskId);
  }

  findColumn(columnId: string): BoardColumn | undefined {
    return this.columns().find(column => column.id === columnId);
  }

  memberName(userId: string | null): string {
    if (!userId) {
      return 'Unassigned';
    }

    const member = this.members().find(
      item => item.userId === userId
    );

    return member?.fullName?.trim() ||
      (member
        ? `User ${userId.slice(0, 8)}`
        : 'Former member');
  }

  search(query: string): Task[] {
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return this.tasks();
    }

    return this.tasks().filter(task =>
      task.title.toLowerCase().includes(normalized) ||
      (task.description ?? '')
        .toLowerCase().includes(normalized) ||
      task.priority.toLowerCase().includes(normalized) ||
      this.memberName(task.assigneeId)
        .toLowerCase().includes(normalized) ||
      (this.findColumn(task.columnId)?.name ?? '')
        .toLowerCase().includes(normalized)
    );
  }

  clear(): void {
    this.contextEpoch.update(value => value + 1);
    this.requestId++;
    this.state.set(initialState());
  }

  errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';
        case 400:
          return 'Please check the supplied task details.';
        case 401:
          return 'Your session has expired. Please sign in again.';
        case 403:
          return 'You do not have permission for this operation.';
        case 404:
          return 'The requested resource could not be found.';
        case 409:
          return 'The request conflicts with existing data.';
      }
    }

    return 'Unable to complete the request. Please try again.';
  }
}
