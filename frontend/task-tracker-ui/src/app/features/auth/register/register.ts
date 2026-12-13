import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal
} from '@angular/core';

import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';

import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/components/icon/icon';
import {
  ButtonDirective
} from '../../../shared/directives/button.directive';

function passwordsMatch(
  control: AbstractControl
): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmation = control.get('confirmPassword')?.value;

  return password === confirmation
    ? null
    : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Icon,
    ButtonDirective
  ],
  templateUrl: './register.html',
  styleUrl: './register.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Register {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly showPassword = signal(false);
  readonly submitted = signal(false);

  readonly form = this.fb.group({
    fullName: ['', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(100)
    ]],
    email: ['', [
      Validators.required,
      Validators.email
    ]],
    password: ['', [
      Validators.required,
      Validators.minLength(8)
    ]],
    confirmPassword: ['', Validators.required]
  }, {
    validators: passwordsMatch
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

    // Supabase registration will be connected in Phase 4.3.
    this.submitted.set(true);
  }
}
