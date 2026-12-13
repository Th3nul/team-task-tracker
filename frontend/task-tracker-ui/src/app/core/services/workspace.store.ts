import {
  Injectable,
  computed,
  effect,
  untracked,
  inject,
  signal
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { WorkspaceService } from './workspace.service';
import type { Workspace } from '../models';

interface WorkspaceState {
  userId: string | null;
  workspaces: Workspace[];
  loading: boolean;
  loaded: boolean;
  error: string;
}

function initialState(
  userId: string | null = null
): WorkspaceState {
  return {
    userId,
    workspaces: [],
    loading: false,
    loaded: false,
    error: ''
  };
}

@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  private readonly auth = inject(AuthService);
  private readonly api = inject(WorkspaceService);

  private readonly state = signal<WorkspaceState>(
    initialState()
  );

  private readonly activeState = computed(() => {
    const state = this.state();

    return state.userId === this.auth.userId()
      ? state
      : initialState();
  });

  readonly workspaces = computed(
    () => this.activeState().workspaces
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
    () => this.workspaces().length
  );

  readonly recentWorkspaces = computed(() =>
    [...this.workspaces()]
      .sort((a, b) =>
        Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      )
      .slice(0, 5)
  );

  private requestId = 0;

  constructor() {
    effect(() => {
      const userId = this.auth.userId();

      untracked(() => {
        if (this.state().userId !== userId) {
          this.clear();
        }
      });
    });
  }

  async load(): Promise<void> {
    const userId = this.auth.userId();

    if (!userId) {
      this.clear();
      return;
    }

    const requestId = ++this.requestId;

    this.state.set({
      ...this.activeState(),
      userId,
      loading: true,
      error: ''
    });

    try {
      const workspaces = await firstValueFrom(
        this.api.getWorkspaces()
      );

      if (!this.isCurrent(requestId, userId)) {
        return;
      }

      this.state.set({
        userId,
        workspaces,
        loading: false,
        loaded: true,
        error: ''
      });
    } catch (error) {
      if (!this.isCurrent(requestId, userId)) {
        return;
      }

      this.state.update(state => ({
        ...state,
        loading: false,
        error: this.getErrorMessage(error)
      }));
    }
  }

  search(query: string): Workspace[] {
    const normalized = query.trim().toLowerCase();

    if (!normalized) {
      return this.workspaces();
    }

    return this.workspaces().filter(workspace =>
      workspace.name.toLowerCase().includes(normalized) ||
      (workspace.description ?? '')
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
    userId: string
  ): boolean {
    return requestId === this.requestId &&
      userId === this.auth.userId();
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';

        case 401:
          return 'Your session has expired. Please sign in again.';

        case 403:
          return 'You do not have permission to access these workspaces.';

        case 404:
          return 'The requested workspace could not be found.';
      }
    }

    return 'Unable to load workspaces. Please try again.';
  }
}
