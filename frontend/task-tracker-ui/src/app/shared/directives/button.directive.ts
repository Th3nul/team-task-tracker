import { Directive, input } from '@angular/core';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

@Directive({
  selector: 'button[appButton]',
  standalone: true,
  host: {
    '[class.ui-button]': 'true',
    '[class.ui-button-primary]': 'variant() === "primary"',
    '[class.ui-button-secondary]': 'variant() === "secondary"',
    '[class.ui-button-ghost]': 'variant() === "ghost"',
    '[class.ui-button-danger]': 'variant() === "danger"',
    '[class.ui-button-sm]': 'size() === "sm"',
    '[class.ui-button-lg]': 'size() === "lg"'
  }
})
export class ButtonDirective {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
}
