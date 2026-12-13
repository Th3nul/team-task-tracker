import {
  ChangeDetectionStrategy,
  Component
} from '@angular/core';

@Component({
  selector: 'app-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  host: {
    class: 'ui-card'
  },
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }
  `]
})
export class Card {}
