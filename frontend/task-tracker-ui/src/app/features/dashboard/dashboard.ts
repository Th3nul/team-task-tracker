import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { CurrentProfileService } from '../../core/services/current-profile.service';
import { WorkspaceStore } from '../../core/services/workspace.store';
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
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Dashboard implements OnInit {
  readonly profile = inject(CurrentProfileService);
  readonly store = inject(WorkspaceStore);

  private readonly auth = inject(AuthService);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);

  readonly creating = signal(false);

  ngOnInit(): void {
    void this.store.load();
  }

  refresh(): void {
    void this.store.load();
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

    if (!userId || this.creating()) {
      return;
    }

    this.creating.set(true);

    try {
      const workspace = await firstValueFrom(
        this.dialog.open<Workspace>(
          WorkspaceCreateDialog,
          {
            width: '460px',
            maxWidth: 'calc(100vw - 32px)',
            ariaLabel: 'Create workspace',
            autoFocus: '#workspace-name',
            restoreFocus: true,
            backdropClass: 'app-dialog-backdrop'
          }
        ).closed
      );

      if (workspace && userId === this.auth.userId()) {
        this.toast.success('Workspace created successfully');
        await this.store.load();
      }
    } catch {
      if (userId === this.auth.userId()) {
        this.toast.error('Unable to open workspace dialog');
      }
    } finally {
      this.creating.set(false);
    }
  }
}
