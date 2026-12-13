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

import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { getAuthErrorMessage } from '../../../core/auth/auth-errors';
import { Icon } from '../../../shared/components/icon/icon';
import { ButtonDirective } from '../../../shared/directives/button.directive';

function passwordsMatch(
  control: AbstractControl
): ValidationErrors | null {
  return control.get('password')?.value ===
    control.get('confirmPassword')?.value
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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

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

  async submit(): Promise<void> {
    if (this.loading() || this.successMessage()) {
      return;
    }

    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.loading.set(true);

    try {
      const { fullName, email, password } =
        this.form.getRawValue();

      const result = await this.auth.register({
        fullName,
        email,
        password
      });

      this.form.reset();

      if (result.requiresEmailConfirmation) {
        this.successMessage.set(
          'If registration is available for this email, ' +
          'check your inbox for a confirmation link.'
        );

        return;
      }

      await this.router.navigateByUrl('/dashboard', {
        replaceUrl: true
      });
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
