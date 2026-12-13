import {
  ChangeDetectionStrategy,
  Component,
  input
} from '@angular/core';

export type BadgeVariant =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'primary';

@Component({
  selector: 'app-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="badge" [attr.data-variant]="variant()">
      <ng-content />
    </span>
  `,
  styles: [`
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      border-radius: var(--radius-sm);
      background: var(--color-hover);
      color: var(--color-text-secondary);
      font-size: var(--font-xs);
      font-weight: 500;
      white-space: nowrap;
    }

    [data-variant='success'] {
      color: var(--color-success);
    }

    [data-variant='warning'] {
      color: var(--color-warning);
    }

    [data-variant='danger'] {
      color: var(--color-danger);
    }

    [data-variant='info'] {
      color: var(--color-info);
    }

    [data-variant='primary'] {
      background: var(--color-primary-soft);
      color: var(--color-text);
    }
  `]
})
export class Badge {
  readonly variant = input<BadgeVariant>('neutral');
}
