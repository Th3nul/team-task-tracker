import { Dialog } from '@angular/cdk/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { ProjectStore } from '../../core/services/project.store';
import { ProjectCreateDialog } from './project-create-dialog';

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
  Subject,
  startWith,
  switchMap
} from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { WorkspaceService } from '../../core/services/workspace.service';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { BoardColumnService } from '../../core/services/board-column.service';
import { TaskService } from '../../core/services/task.service';

import { Icon } from '../../shared/components/icon/icon';
import { ButtonDirective } from '../../shared/directives/button.directive';

import type {
  Project,
  Workspace,
  WorkspaceRole,
  BoardColumn
} from '../../core/models';

interface ProjectDetails {
  project: Project;
  workspace: Workspace;
  role: WorkspaceRole;
  columns: BoardColumn[] | null;
  taskCount: number | null;
}

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  templateUrl: './project-detail.html',
  styleUrl: './project-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ProjectService);
  private readonly workspaces = inject(WorkspaceService);
  private readonly members = inject(WorkspaceMemberService);
  private readonly columns = inject(BoardColumnService);
  private readonly tasks = inject(TaskService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly result =
    signal<ProjectDetails | null>(null);

  private readonly resultUserId =
    signal<string | null>(null);

  private readonly refreshRequests =
    new Subject<void>();

  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);
  private readonly confirmation = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly store = inject(ProjectStore);

  readonly busy = signal(false);

  readonly loading = signal(true);
  readonly error = signal('');

  readonly details = computed(() =>
    this.resultUserId() === this.auth.userId() &&
    this.resultVersion() === (this.auth.identityVersion?.() ?? 0)
      ? this.result()
      : null
  );

  readonly project = computed(
    () => this.details()?.project ?? null
  );

  readonly role = computed(
    () => this.details()?.role ?? null
  );

  readonly canManage = computed(() =>
    this.role() === 'OWNER' ||
    this.role() === 'ADMIN'
  );

  readonly canEdit = computed(
    () => this.canManage()
  );

  readonly canDelete = computed(
    () => this.canManage()
  );

  readonly initials = computed(() =>
    (this.project()?.name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'P'
  );

  private readonly resultVersion = signal(-1);

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('projectId')),
      distinctUntilChanged(),
      switchMap(projectId =>
        this.refreshRequests.pipe(
          startWith(undefined),
          switchMap(() => this.load(projectId))
        )
      ),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
  }

  async editProject(): Promise<void> {
    const data = this.details();
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (
      !data ||
      !userId ||
      !this.canEdit() ||
      this.busy()
    ) {
      return;
    }

    this.busy.set(true);

    try {
      const updated = await firstValueFrom(
        this.dialog.open<Project>(ProjectCreateDialog, {
          data: {
            workspaceId: data.workspace.id,
            workspaceName: data.workspace.name,
            project: data.project
          },
          width: '460px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: 'Edit project',
          autoFocus: '#project-name',
          restoreFocus: true,
          backdropClass: 'app-dialog-backdrop'
        }).closed
      );

      if (
        updated &&
        (!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0)) &&
        this.project()?.id === data.project.id
      ) {
        this.toast.success('Project updated successfully');
        this.store.clear();
        this.retry();
      }
    } catch {
      if ((!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
        this.toast.error('Unable to open project dialog');
      }
    } finally {
      this.busy.set(false);
    }
  }

  async deleteProject(): Promise<void> {
    const data = this.details();
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (
      !data ||
      !userId ||
      !this.canDelete() ||
      this.busy()
    ) {
      return;
    }

    this.busy.set(true);

    try {
      const confirmed = await firstValueFrom(
        this.confirmation.confirm({
          title: 'Delete project?',
          message:
            `Delete "${data.project.name}" permanently? ` +
            'All associated board columns and tasks will also be deleted. ' +
            'This action cannot be undone.',
          confirmLabel: 'Delete project',
          cancelLabel: 'Cancel',
          destructive: true
        })
      );

      if (
        !confirmed ||
        (this.destroyRef.destroyed || userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0)) ||
        this.project()?.id !== data.project.id ||
        !this.canDelete()
      ) {
        return;
      }

      await firstValueFrom(
        this.api.deleteProject(data.project.id)
      );

      if (
        (!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0)) &&
        this.project()?.id === data.project.id
      ) {
        this.store.clear();

        this.toast.success('Project deleted successfully');

        await this.router.navigate(
          ['/workspaces', data.workspace.id, 'projects'],
          { replaceUrl: true }
        );
      }
    } catch (error) {
      if (
        (this.destroyRef.destroyed || userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0)) ||
        this.project()?.id !== data.project.id
      ) {
        return;
      }

      if (
        error instanceof HttpErrorResponse &&
        error.status === 403
      ) {
        this.toast.error(
          'You do not have permission to delete this project.'
        );

        this.retry();
      } else if (
        error instanceof HttpErrorResponse &&
        error.status === 404
      ) {
        this.toast.error('This project no longer exists.');
        this.retry();
      } else {
        this.toast.error('Unable to delete project');
      }
    } finally {
      this.busy.set(false);
    }
  }

  retry(): void {
    this.refreshRequests.next();
  }

  private load(projectId: string | null) {
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    this.loading.set(true);
    this.error.set('');
    this.result.set(null);
    this.resultUserId.set(null);

    if (!projectId || !userId) {
      this.loading.set(false);
      this.error.set('Unable to identify this project.');
      return of(null);
    }

    return this.api.getProject(projectId).pipe(
      switchMap(project =>
        forkJoin({
          workspace: this.workspaces.getWorkspace(
            project.workspaceId
          ),
          membership: this.members.getMember(
            project.workspaceId,
            userId
          )
        }).pipe(
          switchMap(({ workspace, membership }) => {
            if (
              project.id !== projectId ||
              workspace.id !== project.workspaceId ||
              membership.workspaceId !== project.workspaceId ||
              membership.userId !== userId
            ) {
              throw new Error('Invalid project response');
            }

            return forkJoin({
              columns: this.columns.getColumns(projectId).pipe(
                map(columns =>
                  [...columns].sort(
                    (a, b) => a.position - b.position
                  )
                ),
                catchError(() => of(null))
              ),
              taskCount: this.tasks.getProjectTasks(projectId).pipe(
                map(tasks => tasks.length),
                catchError(() => of(null))
              )
            }).pipe(
              map(({ columns, taskCount }) => ({
                project,
                workspace,
                role: membership.role,
                columns,
                taskCount
              }))
            );
          })
        )
      ),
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

        case 400:
          return 'The project address is invalid.';

        case 401:
          return 'Your session has expired. Please sign in again.';

        case 403:
          return 'You do not have permission to access this project.';

        case 404:
          return 'This project could not be found.';
      }
    }

    return 'Unable to load project details. Please try again.';
  }
}
