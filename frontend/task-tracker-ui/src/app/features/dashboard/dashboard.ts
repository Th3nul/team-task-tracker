import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  DestroyRef,
  effect,
  untracked,
  inject,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { CurrentProfileService } from '../../core/services/current-profile.service';
import { WorkspaceStore } from '../../core/services/workspace.store';
import { DashboardStore } from '../../core/services/dashboard.store';
import { ToastService } from '../../core/services/toast.service';

import { Icon } from '../../shared/components/icon/icon';
import { ButtonDirective } from '../../shared/directives/button.directive';
import { WorkspaceCreateDialog } from '../workspaces/workspace-create-dialog';

import type { Workspace } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  providers: [DashboardStore],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Dashboard implements OnInit {
  readonly profile = inject(CurrentProfileService);
  readonly store = inject(WorkspaceStore);
  readonly overview = inject(DashboardStore);

  private readonly auth = inject(AuthService);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly creating = signal(false);

  private activeUser = this.auth.userId();
  private activeIdentity = this.identityVersion();
  private dialogRef: DialogRef<Workspace> | null = null;
  private dialogVersion = 0;

  private identityVersion(): number {
    return this.auth.identityVersion?.() ?? 0;
  }

  constructor() {
    effect(() => {
      const userId = this.auth.userId();
      const version = this.identityVersion();

      untracked(() => {
        if (
          userId === this.activeUser &&
          version === this.activeIdentity
        ) {
          return;
        }

        this.activeUser = userId;
        this.activeIdentity = version;

        this.dialogVersion++;
        this.dialogRef?.close?.();
        this.dialogRef = null;
        this.creating.set(false);

        this.overview.clear();
        this.store.clear();

        if (userId) {
          this.refresh();
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.dialogVersion++;
      this.dialogRef?.close?.();
      this.dialogRef = null;
    });
  }

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    if (!this.auth.userId() || this.destroyRef.destroyed) {
      return;
    }

    void this.store.load();
    void this.overview.load();
  }

  initials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'W';
  }

  async openCreateDialog(): Promise<void> {
    const userId = this.auth.userId();
    const identity = this.identityVersion();

    if (!userId || this.creating()) return;

    const version = ++this.dialogVersion;

    const isCurrent = () =>
      !this.destroyRef.destroyed &&
      version === this.dialogVersion &&
      userId === this.auth.userId() &&
      identity === this.identityVersion();

    this.creating.set(true);

    try {
      const ref = this.dialog.open<Workspace>(
        WorkspaceCreateDialog,
        {
          width: '460px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: 'Create workspace',
          autoFocus: '#workspace-name',
          restoreFocus: true,
          backdropClass: 'app-dialog-backdrop'
        }
      );

      this.dialogRef = ref;

      const workspace = await firstValueFrom(ref.closed);

      if (workspace && isCurrent()) {
        this.toast.success('Workspace created successfully');
        this.refresh();
      }
    } catch {
      if (isCurrent()) {
        this.toast.error('Unable to open workspace dialog');
      }
    } finally {
      if (version === this.dialogVersion &&
          !this.destroyRef.destroyed) {
        this.dialogRef = null;
        this.creating.set(false);
      }
    }
  }
}
