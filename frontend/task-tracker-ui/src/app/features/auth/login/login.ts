import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal
} from '@angular/core';

import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';
import {
  ButtonDirective
} from '../../../shared/directives/button.directive';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Login {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly showPassword = signal(false);
  readonly submitted = signal(false);

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  togglePassword(): void {
    this.showPassword.update(value => !value);
  }

  submit(): void {
    this.submitted.set(false);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    // Supabase authentication will be connected in Phase 4.3.
    this.submitted.set(true);
  }
}
