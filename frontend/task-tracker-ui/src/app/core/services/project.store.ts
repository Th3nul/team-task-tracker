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

import type {
  Project,
  Workspace,
  WorkspaceRole
} from '../models';

interface ProjectState {
  identityVersion: number;
  userId: string | null;
  workspaceId: string | null;
  workspace: Workspace | null;
  role: WorkspaceRole | null;
  projects: Project[];
  loading: boolean;
  loaded: boolean;
  error: string;
}

function initialState(): ProjectState {
  return {
    identityVersion: -1,
    userId: null,
    workspaceId: null,
    workspace: null,
    role: null,
    projects: [],
    loading: false,
    loaded: false,
    error: ''
  };
}

@Injectable({ providedIn: 'root' })
export class ProjectStore {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ProjectService);
  private readonly workspaces = inject(WorkspaceService);
  private readonly members = inject(WorkspaceMemberService);

  private readonly state = signal<ProjectState>(
    initialState()
  );

  private requestId = 0;

  private identityVersion(): number {
    return this.auth.identityVersion?.() ?? 0;
  }

  private readonly activeState = computed(() => {
    const state = this.state();

    return state.userId === this.auth.userId() &&
      state.identityVersion === this.identityVersion()
      ? state
      : initialState();
  });

  readonly workspaceId = computed(
    () => this.activeState().workspaceId
  );

  readonly workspace = computed(
    () => this.activeState().workspace
  );

  readonly role = computed(
    () => this.activeState().role
  );

  readonly projects = computed(
    () => this.activeState().projects
  );

  readonly loading = computed(
    () => this.activeState().loading
  );

  readonly loaded = computed(
    () => this.activeState().loaded
  );

  readonly error = computed(
    () => this.activeState().error
  );

  readonly total = computed(
    () => this.projects().length
  );

  readonly canManage = computed(() =>
    this.loaded() &&
    !this.loading() &&
    !this.error() &&
    (
      this.role() === 'OWNER' ||
      this.role() === 'ADMIN'
    )
  );

  readonly canCreate = computed(
    () => this.canManage()
  );

  readonly canEdit = computed(
    () => this.canManage()
  );

  readonly canDelete = computed(
    () => this.canManage()
  );

  readonly recentProjects = computed(() =>
    [...this.projects()]
      .sort((a, b) =>
        Date.parse(b.updatedAt) -
        Date.parse(a.updatedAt)
      )
      .slice(0, 5)
  );

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      const identityVersion = this.identityVersion();

      untracked(() => {
        if (this.state().userId !== userId ||
            this.state().identityVersion !== identityVersion) {
          this.clear();
        }
      });
    });
  }

  async load(workspaceId: string): Promise<void> {
    const userId = this.auth.userId();

    if (!userId || !workspaceId.trim()) {
      this.clear();
      return;
    }

    const requestId = ++this.requestId;
    const identityVersion = this.identityVersion();

    this.state.set({
      ...initialState(),
      identityVersion,
      userId,
      workspaceId,
      loading: true
    });

    try {
      const result = await firstValueFrom(
        forkJoin({
          workspace: this.workspaces.getWorkspace(
            workspaceId
          ),
          membership: this.members.getMember(
            workspaceId,
            userId
          ),
          projects: this.api.getProjects(
            workspaceId
          )
        })
      );

      if (!this.isCurrent(
        requestId,
        userId,
        workspaceId
      )) {
        return;
      }

      if (
        result.workspace.id !== workspaceId ||
        result.membership.workspaceId !== workspaceId ||
        result.membership.userId !== userId ||
        !['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']
          .includes(result.membership.role) ||
        new Set(result.projects.map(project => project.id)).size
          !== result.projects.length ||
        result.projects.some(
          project => project.workspaceId !== workspaceId
        )
      ) {
        throw new Error('Invalid workspace response');
      }

      this.state.set({
        identityVersion,
        userId,
        workspaceId,
        workspace: result.workspace,
        role: result.membership.role,
        projects: result.projects,
        loading: false,
        loaded: true,
        error: ''
      });
    } catch (error) {
      if (!this.isCurrent(
        requestId,
        userId,
        workspaceId
      )) {
        return;
      }

      this.state.set({
        ...initialState(),
        identityVersion,
        userId,
        workspaceId,
        error: this.getErrorMessage(error)
      });
    }
  }

  async refresh(): Promise<void> {
    const workspaceId = this.workspaceId();

    if (workspaceId) {
      await this.load(workspaceId);
    }
  }

  search(query: string): Project[] {
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return this.projects();
    }

    return this.projects().filter(project =>
      project.name.toLowerCase().includes(normalized) ||
      (project.description ?? '')
        .toLowerCase()
        .includes(normalized)
    );
  }

  clear(): void {
    this.requestId++;
    this.state.set(initialState());
  }

  private isCurrent(
    requestId: number,
    userId: string,
    workspaceId: string
  ): boolean {
    return requestId === this.requestId &&
      userId === this.auth.userId() &&
      this.state().identityVersion === this.identityVersion() &&
      workspaceId === this.state().workspaceId;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';

        case 400:
          return 'The workspace address is invalid.';

        case 401:
          return 'Your session has expired. Please sign in again.';

        case 403:
          return 'You do not have permission to access these projects.';

        case 404:
          return 'The requested workspace could not be found.';
      }
    }

    return 'Unable to load projects. Please try again.';
  }
}
