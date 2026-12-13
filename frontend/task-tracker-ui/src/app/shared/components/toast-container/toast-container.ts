import {
  ChangeDetectionStrategy,
  Component,
  inject
} from '@angular/core';

import {
  ToastService,
  ToastType
} from '../../../core/services/toast.service';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icon-paths';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-container">
      @for (toast of service.toasts(); track toast.id) {
        <article
          class="toast"
          [attr.data-type]="toast.type"
          [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
        >
          <app-icon
            class="toast-icon"
            [name]="icons[toast.type]"
            [size]="22"
          />

          <div class="toast-content">
            <strong>{{ toast.title }}</strong>

            @if (toast.message) {
              <p>{{ toast.message }}</p>
            }
          </div>

          <button
            class="ui-icon-button"
            type="button"
            aria-label="Dismiss notification"
            (click)="service.dismiss(toast.id)"
          >
            <app-icon name="close" [size]="16" />
          </button>
        </article>
      }
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      right: var(--space-6);
      bottom: var(--space-6);
      z-index: var(--z-toast);
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      width: min(380px, calc(100vw - 32px));
      max-height: calc(100dvh - 48px);
      overflow-y: auto;
    }

    .toast {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-lg);
    }

    .toast-content {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    strong {
      font-size: var(--font-sm);
      font-weight: 600;
    }

    p {
      margin-top: var(--space-1);
      color: var(--color-text-secondary);
      font-size: var(--font-sm);
    }

    [data-type='success'] .toast-icon {
      color: var(--color-success);
    }

    [data-type='error'] .toast-icon {
      color: var(--color-danger);
    }

    [data-type='warning'] .toast-icon {
      color: var(--color-warning);
    }

    [data-type='info'] .toast-icon {
      color: var(--color-info);
    }

    @media (max-width: 768px) {
      .toast-container {
        right: 16px;
        bottom: 16px;
      }
    }
  `]
})
export class ToastContainer {
  readonly service = inject(ToastService);

  readonly icons: Record<ToastType, IconName> = {
    success: 'check',
    error: 'alert',
    warning: 'alert',
    info: 'info'
  };
}
