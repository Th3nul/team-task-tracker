import {
  Injectable,
  computed,
  inject,
  signal,
  DestroyRef
} from '@angular/core';

import {
  firstValueFrom,
  from,
  mergeMap,
  map,
  toArray
} from 'rxjs';

import { HttpErrorResponse } from '@angular/common/http';

import { AuthService } from '../auth/auth.service';
import { WorkspaceService } from './workspace.service';
import { ProjectService } from './project.service';
import { TaskService } from './task.service';

import type {
  Workspace,
  Project,
  Task
} from '../models';

interface DashboardState {
  userId: string | null;
  identityVersion: number;
  workspaces: Workspace[];
  projects: Project[];
  tasks: Task[];
  loading: boolean;
  loaded: boolean;
  error: string;
}

function initialState(): DashboardState {
  return {
    userId: null,
    identityVersion: -1,
    workspaces: [],
    projects: [],
    tasks: [],
    loading: false,
    loaded: false,
    error: ''
  };
}

function localDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

@Injectable()
export class DashboardStore {
  private readonly auth = inject(AuthService);
  private readonly workspaceApi = inject(WorkspaceService);
  private readonly projectApi = inject(ProjectService);
  private readonly taskApi = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly state = signal(initialState());
  private readonly today = signal(localDate(new Date()));
  private requestId = 0;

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

  readonly loading = computed(() => this.active().loading);
  readonly loaded = computed(() => this.active().loaded);
  readonly error = computed(() => this.active().error);

  readonly workspaces = computed(() => this.active().workspaces);
  readonly projects = computed(() => this.active().projects);
  readonly tasks = computed(() => this.active().tasks);

  readonly totalWorkspaces = computed(
    () => this.workspaces().length
  );

  readonly totalProjects = computed(
    () => this.projects().length
  );

  readonly totalTasks = computed(
    () => this.tasks().length
  );

  readonly myTasks = computed(() => {
    const userId = this.auth.userId();

    return userId
      ? this.tasks().filter(task => task.assigneeId === userId)
      : [];
  });

  readonly highPriorityTasks = computed(() =>
    this.tasks().filter(task =>
      task.priority === 'HIGH' ||
      task.priority === 'URGENT'
    )
  );

  readonly overdueTasks = computed(() =>
    this.tasks().filter(task =>
      task.dueDate !== null &&
      task.dueDate < this.today()
    )
  );

  readonly upcomingTasks = computed(() => {
    const end = new Date(`${this.today()}T12:00:00`);
    end.setDate(end.getDate() + 7);

    const lastDate = localDate(end);

    return this.tasks()
      .filter(task =>
        task.dueDate !== null &&
        task.dueDate >= this.today() &&
        task.dueDate <= lastDate
      )
      .sort((a, b) =>
        (a.dueDate ?? '').localeCompare(b.dueDate ?? '')
      );
  });

  readonly recentProjects = computed(() =>
    [...this.projects()]
      .sort((a, b) =>
        Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      )
      .slice(0, 5)
  );

  readonly assignedPreview = computed(() =>
    [...this.myTasks()]
      .sort((a, b) =>
        (a.dueDate ?? '9999-12-31')
          .localeCompare(b.dueDate ?? '9999-12-31')
      )
      .slice(0, 5)
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.clear());
  }

  projectName(projectId: string): string {
    return this.projects().find(
      project => project.id === projectId
    )?.name ?? 'Project';
  }

  workspaceName(workspaceId: string): string {
    return this.workspaces().find(
      workspace => workspace.id === workspaceId
    )?.name ?? 'Workspace';
  }

  clear(): void {
    this.requestId++;
    this.state.set(initialState());
  }

  async load(): Promise<void> {
    const userId = this.auth.userId();
    const identityVersion = this.identityVersion();

    if (!userId || this.destroyRef.destroyed) {
      this.clear();
      return;
    }

    const requestId = ++this.requestId;
    const context = { userId, identityVersion };

    const isCurrent = () =>
      !this.destroyRef.destroyed &&
      requestId === this.requestId &&
      userId === this.auth.userId() &&
      identityVersion === this.identityVersion();

    this.today.set(localDate(new Date()));

    this.state.set({
      ...initialState(),
      ...context,
      loading: true
    });

    try {
      const workspaces = await firstValueFrom(
        this.workspaceApi.getWorkspaces()
      );

      if (!isCurrent()) return;

      if (
        new Set(workspaces.map(item => item.id)).size
          !== workspaces.length
      ) {
        throw new Error('Invalid workspace data');
      }

      const projectGroups = await firstValueFrom(
        from(workspaces).pipe(
          mergeMap(workspace => {
            if (!isCurrent()) {
              throw new Error('Obsolete dashboard request');
            }

            return this.projectApi.getProjects(workspace.id)
              .pipe(map(projects => {
                if (projects.some(project =>
                  project.workspaceId !== workspace.id
                )) {
                  throw new Error('Invalid project data');
                }

                return projects;
              }));
          }, 4),
          toArray()
        )
      );

      if (!isCurrent()) return;

      const projects = projectGroups.flat();

      if (
        new Set(projects.map(item => item.id)).size
          !== projects.length
      ) {
        throw new Error('Duplicate projects');
      }

      const taskGroups = await firstValueFrom(
        from(projects).pipe(
          mergeMap(project => {
            if (!isCurrent()) {
              throw new Error('Obsolete dashboard request');
            }

            return this.taskApi.getProjectTasks(project.id)
              .pipe(map(tasks => {
                if (tasks.some(task =>
                  task.projectId !== project.id ||
                  !['LOW', 'MEDIUM', 'HIGH', 'URGENT']
                    .includes(task.priority)
                )) {
                  throw new Error('Invalid task data');
                }

                return tasks;
              }));
          }, 4),
          toArray()
        )
      );

      if (!isCurrent()) return;

      const tasks = taskGroups.flat();

      if (
        new Set(tasks.map(item => item.id)).size
          !== tasks.length
      ) {
        throw new Error('Duplicate tasks');
      }

      this.state.set({
        ...context,
        workspaces,
        projects,
        tasks,
        loading: false,
        loaded: true,
        error: ''
      });
    } catch (error) {
      if (!isCurrent()) return;

      let message = 'Unable to load dashboard statistics.';

      if (error instanceof HttpErrorResponse) {
        if (error.status === 0) {
          message = 'Unable to connect to the server.';
        } else if (error.status === 401) {
          message = 'Your session has expired. Please sign in again.';
        } else if (error.status === 403) {
          message = 'Access permissions have changed. Refresh the dashboard.';
        } else if (error.status === 404) {
          message = 'A workspace or project is no longer available.';
        }
      }

      this.state.set({
        ...initialState(),
        ...context,
        error: message
      });
    }
  }
}
