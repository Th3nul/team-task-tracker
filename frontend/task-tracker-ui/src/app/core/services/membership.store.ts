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
import { WorkspaceService } from './workspace.service';
import { WorkspaceMemberService } from './workspace-member.service';

import type {
  Workspace,
  WorkspaceMember,
  WorkspaceRole
} from '../models';

interface MembershipState {
  identityVersion: number;
  userId: string | null;
  workspaceId: string | null;
  workspace: Workspace | null;
  members: WorkspaceMember[];
  role: WorkspaceRole | null;
  loading: boolean;
  loaded: boolean;
  error: string;
}

function initialState(): MembershipState {
  return {
    identityVersion: -1,
    userId: null,
    workspaceId: null,
    workspace: null,
    members: [],
    role: null,
    loading: false,
    loaded: false,
    error: ''
  };
}

@Injectable({ providedIn: 'root' })
export class MembershipStore {
  private readonly auth = inject(AuthService);
  private readonly api = inject(WorkspaceMemberService);
  private readonly workspaces = inject(WorkspaceService);

  private readonly state = signal(initialState());
  private requestId = 0;

  private identityVersion(): number {
    return this.auth.identityVersion?.() ?? 0;
  }

  private readonly active = computed(() =>
    this.state().userId === this.auth.userId() &&
    this.state().identityVersion === this.identityVersion()
      ? this.state()
      : initialState()
  );

  readonly workspaceId = computed(() => this.active().workspaceId);
  readonly workspace = computed(() => this.active().workspace);
  readonly members = computed(() => this.active().members);
  readonly role = computed(() => this.active().role);
  readonly loading = computed(() => this.active().loading);
  readonly loaded = computed(() => this.active().loaded);
  readonly error = computed(() => this.active().error);

  readonly total = computed(() => this.members().length);

  readonly admins = computed(() =>
    this.members().filter(member => member.role === 'ADMIN').length
  );

  readonly contributors = computed(() =>
    this.members().filter(member => member.role === 'MEMBER').length
  );

  readonly viewers = computed(() =>
    this.members().filter(member => member.role === 'VIEWER').length
  );

  readonly canManage = computed(() =>
    this.loaded() &&
    !this.loading() &&
    !this.error() &&
    (this.role() === 'OWNER' || this.role() === 'ADMIN')
  );

  readonly assignableRoles = computed<WorkspaceRole[]>(() => {
    if (!this.canManage()) {
      return [];
    }

    return this.role() === 'OWNER'
      ? ['ADMIN', 'MEMBER', 'VIEWER']
      : ['MEMBER', 'VIEWER'];
  });

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      const identityVersion = this.identityVersion();

      untracked(() => {
        if (
          this.state().userId !== userId ||
          this.state().identityVersion !== identityVersion
        ) {
          this.clear();
        }
      });
    });
  }

  canManageMember(member: WorkspaceMember): boolean {
    const current = this.members().find(
      item => item.userId === member.userId
    );

    if (
      !this.canManage() ||
      !current ||
      current.workspaceId !== this.workspaceId() ||
      current.role !== member.role ||
      current.id !== member.id ||
      member.workspaceId !== this.workspaceId() ||
      member.userId === this.auth.userId() ||
      member.role === 'OWNER'
    ) {
      return false;
    }

    return this.role() === 'OWNER' ||
      member.role === 'MEMBER' ||
      member.role === 'VIEWER';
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
          workspace: this.workspaces.getWorkspace(workspaceId),
          members: this.api.getMembers(workspaceId)
        })
      );

      if (!this.isCurrent(requestId, userId, workspaceId)) {
        return;
      }

      const validRoles = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'];

      const actor = result.members.find(
        member => member.userId === userId
      );

      if (
        result.workspace.id !== workspaceId ||
        !actor ||
        result.members.some(member =>
          member.workspaceId !== workspaceId ||
          !validRoles.includes(member.role)
        ) ||
        new Set(result.members.map(member => member.id)).size
          !== result.members.length ||
        new Set(result.members.map(member => member.userId)).size
          !== result.members.length
      ) {
        throw new Error('Invalid membership response');
      }

      this.state.set({
        identityVersion,
        userId,
        workspaceId,
        workspace: result.workspace,
        members: result.members,
        role: actor.role,
        loading: false,
        loaded: true,
        error: ''
      });
    } catch (error) {
      if (!this.isCurrent(requestId, userId, workspaceId)) {
        return;
      }

      this.state.set({
        ...initialState(),
        identityVersion,
        userId,
        workspaceId,
        error: this.errorMessage(error)
      });
    }
  }

  search(query: string): WorkspaceMember[] {
    const normalized = query.trim().toLowerCase();

    return this.members().filter(member =>
      (member.fullName ?? '').toLowerCase().includes(normalized) ||
      member.role.toLowerCase().includes(normalized) ||
      member.userId.toLowerCase().includes(normalized)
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

  errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';
        case 400:
          return 'Please check the supplied member details.';
        case 401:
          return 'Your session has expired. Please sign in again.';
        case 403:
          return 'You do not have permission for this operation.';
        case 404:
          return 'The requested workspace or registered user could not be found.';
        case 409:
          return 'This user is already a member or the request conflicts with existing data.';
      }
    }

    return 'Unable to complete the request. Please try again.';
  }
}
