import {
  ChangeDetectionStrategy,
  Component,
  input
} from '@angular/core';

@Component({
  selector: 'app-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="skeleton"
      [style.width]="width()"
      [style.height]="height()"
      aria-hidden="true"
    ></div>
  `,
  styles: [`
    :host {
      display: block;
    }

    .skeleton {
      max-width: 100%;
      background: var(--color-hover);
      border-radius: var(--radius-sm);
      animation: pulse 1.5s ease-in-out infinite;
    }

    @keyframes pulse {
      50% { opacity: 0.45; }
    }

    @media (prefers-reduced-motion: reduce) {
      .skeleton {
        animation: none;
      }
    }
  `]
})
export class Skeleton {
  readonly width = input('100%');
  readonly height = input('16px');
}
