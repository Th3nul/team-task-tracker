import type { Project } from '../../core/models';
import { Dialog } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { WorkspaceStore } from '../../core/services/workspace.store';
import { WorkspaceCreateDialog } from './workspace-create-dialog';

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  catchError,
  distinctUntilChanged,
  forkJoin,
  map,
  of,
  switchMap,
  Subject,
  startWith
} from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { ProjectService } from '../../core/services/project.service';
import { Icon } from '../../shared/components/icon/icon';
import { ButtonDirective } from '../../shared/directives/button.directive';

import type {
  Workspace,
  WorkspaceRole
} from '../../core/models';

interface WorkspaceDetails {
  workspace: Workspace;
  role: WorkspaceRole;
  projectCount: number | null;
  projects: Project[] | null;
  memberCount: number | null;
}

@Component({
  selector: 'app-workspace-detail',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  templateUrl: './workspace-detail.html',
  styleUrl: './workspace-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorkspaceDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);
  private readonly confirmation = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly store = inject(WorkspaceStore);

  readonly busy = signal(false);
  private readonly auth = inject(AuthService);
  private readonly api = inject(WorkspaceService);
  private readonly members = inject(WorkspaceMemberService);
  private readonly projects = inject(ProjectService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly result = signal<WorkspaceDetails | null>(null);
  private readonly resultUserId = signal<string | null>(null);

  readonly details = computed(() =>
    this.resultUserId() === this.auth.userId() &&
    this.resultVersion() === (this.auth.identityVersion?.() ?? 0)
      ? this.result()
      : null
  );

  readonly loading = signal(true);
  readonly error = signal('');

  readonly workspace = computed(
    () => this.details()?.workspace ?? null
  );

  readonly role = computed(
    () => this.details()?.role ?? null
  );

  readonly canEdit = computed(() =>
    this.role() === 'OWNER' || this.role() === 'ADMIN'
  );

  readonly canDelete = computed(
    () => this.role() === 'OWNER'
  );

  readonly initials = computed(() =>
    (this.workspace()?.name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'W'
  );

  readonly recentProjects = computed(() =>
    [...(this.details()?.projects ?? [])]
      .sort((a, b) =>
        Date.parse(b.updatedAt) -
        Date.parse(a.updatedAt)
      )
      .slice(0, 5)
  );

  readonly canCreateProject = computed(() =>
    this.canEdit() &&
    !this.loading() &&
    !this.error() &&
    this.details()?.projects != null
  );

  projectInitials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'P';
  }

  private readonly refreshRequests = new Subject<void>();

  private readonly resultVersion = signal(-1);

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('workspaceId')),
      distinctUntilChanged(),
      switchMap(workspaceId =>
        this.refreshRequests.pipe(
          startWith(undefined),
          switchMap(() => this.load(workspaceId))
        )
      ),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
  }

  async editWorkspace(): Promise<void> {
    const workspace = this.workspace();
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (!workspace || !userId || !this.canEdit() || this.busy()) {
      return;
    }

    this.busy.set(true);

    try {
      const updated = await firstValueFrom(
        this.dialog.open<Workspace>(WorkspaceCreateDialog, {
          data: workspace,
          width: '460px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: 'Edit workspace',
          autoFocus: '#workspace-name',
          restoreFocus: true,
          backdropClass: 'app-dialog-backdrop'
        }).closed
      );

      if (updated && (!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
        this.toast.success('Workspace updated successfully');

        if (this.workspace()?.id === workspace.id) {
          this.retry();
        }

        await this.store.load();
      }
    } catch {
      this.toast.error('Unable to edit workspace');
    } finally {
      this.busy.set(false);
    }
  }

  async deleteWorkspace(): Promise<void> {
    const workspace = this.workspace();
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (!workspace || !userId || !this.canDelete() || this.busy()) {
      return;
    }

    this.busy.set(true);

    try {
      const confirmed = await firstValueFrom(
        this.confirmation.confirm({
          title: 'Delete workspace?',
          message:
            `Delete "${workspace.name}" and all associated projects, ` +
            'tasks and memberships? This cannot be undone.',
          confirmLabel: 'Delete workspace',
          cancelLabel: 'Cancel',
          destructive: true
        })
      );

      if (
        !confirmed ||
        (this.destroyRef.destroyed || userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0)) ||
        workspace.id !== this.workspace()?.id ||
        !this.canDelete()
      ) {
        return;
      }

      await firstValueFrom(
        this.api.deleteWorkspace(workspace.id)
      );

      if ((this.destroyRef.destroyed || userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0))) {
        return;
      }

      this.store.clear();
      this.toast.success('Workspace deleted successfully');

      await this.router.navigate(['/workspaces'], {
        replaceUrl: true
      });
    } catch (error) {
      if ((this.destroyRef.destroyed || userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0))) {
        return;
      }

      if (
        error instanceof HttpErrorResponse &&
        error.status === 403
      ) {
        this.toast.error(
          'Permission denied',
          'Only workspace owners can delete workspaces.'
        );
        this.retry();
      } else {
        this.toast.error(
          'Unable to delete workspace',
          'Please refresh and try again.'
        );
      }
    } finally {
      this.busy.set(false);
    }
  }

  retry(): void {
    this.refreshRequests.next();
  }

  private load(workspaceId: string | null) {
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    this.loading.set(true);
    this.error.set('');
    this.result.set(null);
    this.resultUserId.set(null);

    if (!workspaceId || !userId) {
      this.loading.set(false);
      this.error.set('Unable to identify this workspace.');
      return of(null);
    }

    return forkJoin({
      workspace: this.api.getWorkspace(workspaceId),
      membership: this.members.getMember(workspaceId, userId)
    }).pipe(
      switchMap(({ workspace, membership }) => {
        if (
          workspace.id !== workspaceId ||
          membership.workspaceId !== workspaceId ||
          membership.userId !== userId
        ) {
          throw new Error('Invalid workspace response');
        }

        return forkJoin({
          projects: this.projects.getProjects(workspaceId).pipe(
            map(projects => {
              if (projects.some(
                project => project.workspaceId !== workspaceId
              )) {
                throw new Error('Invalid project response');
              }

              return projects;
            }),
            catchError(() => of(null))
          ),
          memberCount: this.members.getMembers(workspaceId).pipe(
            map(members => members.length),
            catchError(() => of(null))
          )
        }).pipe(
          map(({ projects, memberCount }) => ({
            workspace,
            role: membership.role,
            projects,
            projectCount: projects?.length ?? null,
            memberCount
          }))
        );
      }),
      map(details => {
        if ((!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
          this.resultVersion.set(sessionVersion);
          this.resultUserId.set(userId);
          this.result.set(details);
        }

        this.loading.set(false);
        return details;
      }),
      catchError(error => {
        if ((!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
          this.error.set(this.getErrorMessage(error));
        }

        this.loading.set(false);
        return of(null);
      })
    );
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';

        case 401:
          return 'Your session has expired. Please sign in again.';

        case 403:
          return 'You do not have permission to access this workspace.';

        case 404:
          return 'This workspace could not be found.';

        case 400:
          return 'The workspace address is invalid.';
      }
    }

    return 'Unable to load workspace details. Please try again.';
  }
}
