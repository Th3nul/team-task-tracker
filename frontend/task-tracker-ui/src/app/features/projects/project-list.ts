import { Router } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ProjectCreateDialog } from './project-create-dialog';
import type { Project } from '../../core/models';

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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map } from 'rxjs';

import { ProjectStore } from '../../core/services/project.store';
import { Icon } from '../../shared/components/icon/icon';
import { ButtonDirective } from '../../shared/directives/button.directive';

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  templateUrl: './project-list.html',
  styleUrl: './project-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectList {
  private readonly dialog = inject(Dialog);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly creating = signal(false);

  readonly store = inject(ProjectStore);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly workspaceId = signal<string | null>(null);
  readonly query = signal('');

  readonly filteredProjects = computed(() =>
    this.store.search(this.query())
  );

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('workspaceId')),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(workspaceId => {
      this.workspaceId.set(workspaceId);
      this.query.set('');

      if (workspaceId) {
        void this.loadWorkspace(workspaceId);
      } else {
        this.store.clear();
      }
    });

    this.destroyRef.onDestroy(() => {
      this.store.clear();
    });
  }

  private async loadWorkspace(workspaceId: string): Promise<void> {
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    await this.store.load(workspaceId);

    if (
      this.destroyRef.destroyed ||
      !userId ||
      (this.destroyRef.destroyed || userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0)) ||
      workspaceId !== this.workspaceId() ||
      workspaceId !== this.store.workspaceId()
    ) {
      return;
    }

    if (
      this.route.snapshot.queryParamMap.get('create') === 'true'
    ) {
      await this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { create: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });

      if (
        !this.destroyRef.destroyed &&
        (!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0)) &&
        workspaceId === this.workspaceId() &&
        this.store.canCreate()
      ) {
        await this.openCreateDialog();
      }
    }
  }

  async openCreateDialog(): Promise<void> {
    const workspace = this.store.workspace();
    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (
      !workspace ||
      !userId ||
      !this.store.canCreate() ||
      this.creating()
    ) {
      return;
    }

    this.creating.set(true);

    try {
      const project = await firstValueFrom(
        this.dialog.open<Project>(ProjectCreateDialog, {
          data: {
            workspaceId: workspace.id,
            workspaceName: workspace.name
          },
          width: '460px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: 'Create project',
          autoFocus: '#project-name',
          restoreFocus: true,
          backdropClass: 'app-dialog-backdrop'
        }).closed
      );

      if (
        project &&
        (!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0)) &&
        workspace.id === this.workspaceId() &&
        workspace.id === this.store.workspaceId()
      ) {
        this.query.set('');
        this.toast.success('Project created successfully');

        await this.store.load(workspace.id);
      }
    } catch {
      if ((!this.destroyRef.destroyed && userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
        this.toast.error('Unable to open project dialog');
      }
    } finally {
      this.creating.set(false);
    }
  }

  search(event: Event): void {
    this.query.set(
      (event.target as HTMLInputElement).value
    );
  }

  clearSearch(): void {
    this.query.set('');
  }

  retry(): void {
    const workspaceId = this.workspaceId();

    if (workspaceId) {
      void this.loadWorkspace(workspaceId);
    }
  }

  initials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'P';
  }
}
