import {
  ChangeDetectionStrategy,
  Component,
  input,
  output
} from '@angular/core';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icon-paths';
import { ButtonDirective } from '../../directives/button.directive';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [Icon, ButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="empty-state">
      <div class="icon-container">
        <app-icon [name]="icon()" [size]="28" />
      </div>

      <h2>{{ title() }}</h2>
      <p>{{ description() }}</p>

      @if (actionLabel()) {
        <button
          appButton
          type="button"
          (click)="action.emit()"
        >
          <app-icon name="plus" [size]="16" />
          {{ actionLabel() }}
        </button>
      }
    </section>
  `,
  styles: [`
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--space-3);
      padding: var(--space-12) var(--space-6);
      text-align: center;
    }

    .icon-container {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      background: var(--color-hover);
      color: var(--color-text-secondary);
      border-radius: var(--radius-lg);
    }

    h2 {
      font-size: var(--font-md);
      font-weight: 600;
    }

    p {
      max-width: 360px;
      color: var(--color-text-secondary);
      font-size: var(--font-sm);
    }
  `]
})
export class EmptyState {
  readonly icon = input<IconName>('folder');
  readonly title = input('Nothing here yet');
  readonly description = input('');
  readonly actionLabel = input('');

  readonly action = output<void>();
}
