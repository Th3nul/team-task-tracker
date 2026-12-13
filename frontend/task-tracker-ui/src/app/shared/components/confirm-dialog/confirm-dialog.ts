import {
  ChangeDetectionStrategy,
  Component,
  inject
} from '@angular/core';

import {
  DIALOG_DATA,
  DialogRef
} from '@angular/cdk/dialog';

import { Icon } from '../icon/icon';
import { ButtonDirective } from '../../directives/button.directive';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [Icon, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dialog">
      <div
        class="dialog-icon"
        [class.destructive]="data.destructive"
      >
        <app-icon
          [name]="data.destructive ? 'trash' : 'info'"
          [size]="24"
        />
      </div>

      <h2>{{ data.title }}</h2>
      <p>{{ data.message }}</p>

      <div class="dialog-actions">
        <button
          appButton
          variant="secondary"
          type="button"
          (click)="ref.close(false)"
        >
          {{ data.cancelLabel || 'Cancel' }}
        </button>

        <button
          appButton
          [variant]="data.destructive ? 'danger' : 'primary'"
          type="button"
          (click)="ref.close(true)"
        >
          {{ data.confirmLabel || 'Confirm' }}
        </button>
      </div>
    </section>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }

    .dialog {
      padding: var(--space-6);
      background: var(--color-surface-raised);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-lg);
    }

    .dialog-icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      margin-bottom: var(--space-4);
      border-radius: var(--radius-md);
      background: var(--color-hover);
      color: var(--color-info);
    }

    .dialog-icon.destructive {
      color: var(--color-danger);
    }

    h2 {
      font-size: var(--font-lg);
      font-weight: 600;
    }

    p {
      margin-top: var(--space-2);
      color: var(--color-text-secondary);
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: var(--space-6);
    }
  `]
})
export class ConfirmDialog {
  readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  readonly ref = inject<DialogRef<boolean>>(DialogRef);
}
