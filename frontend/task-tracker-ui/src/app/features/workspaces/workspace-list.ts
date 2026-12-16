import { Dialog } from '@angular/cdk/dialog';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspaceCreateDialog } from './workspace-create-dialog';
import type { Workspace } from '../../core/models';

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { WorkspaceStore } from '../../core/services/workspace.store';
import { Icon } from '../../shared/components/icon/icon';
import { ButtonDirective } from '../../shared/directives/button.directive';

@Component({
  selector: 'app-workspace-list',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  templateUrl: './workspace-list.html',
  styleUrl: './workspace-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorkspaceList implements OnInit {
  readonly store = inject(WorkspaceStore);
  private readonly dialog = inject(Dialog);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly creating = signal(false);

  async openCreateDialog(): Promise<void> {
    if (this.creating()) {
      return;
    }

    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (!userId) {
      return;
    }

    this.creating.set(true);

    try {
      const workspace = await firstValueFrom(
        this.dialog.open<Workspace>(WorkspaceCreateDialog, {
          width: '460px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: 'Create workspace',
          autoFocus: '#workspace-name',
          restoreFocus: true,
          backdropClass: 'app-dialog-backdrop'
        }).closed
      );

      if (workspace && (userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
        this.query.set('');
        this.toast.success('Workspace created successfully');
        await this.store.load();
      }
    } catch {
      if ((userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
        this.toast.error('Unable to open workspace dialog');
      }
    } finally {
      this.creating.set(false);
    }
  }

  readonly query = signal('');

  readonly filteredWorkspaces = computed(() =>
    this.store.search(this.query())
  );

  ngOnInit(): void {
    void this.store.load();
  }

  search(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.query.set(input.value);
  }

  clearSearch(): void {
    this.query.set('');
  }

  retry(): void {
    void this.store.load();
  }

  initials(name: string): string {
    return name.trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase() || 'W';
  }
}
