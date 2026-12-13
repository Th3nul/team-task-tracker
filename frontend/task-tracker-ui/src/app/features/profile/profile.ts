import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal
} from '@angular/core';

import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { AuthService } from '../../core/auth/auth.service';
import { CurrentProfileService } from '../../core/services/current-profile.service';
import { ToastService } from '../../core/services/toast.service';
import { ButtonDirective } from '../../shared/directives/button.directive';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonDirective
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Profile {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly toast = inject(ToastService);

  readonly auth = inject(AuthService);
  readonly currentProfile = inject(CurrentProfileService);

  readonly saving = signal(false);

  readonly form = this.fb.group({
    fullName: ['', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(100)
    ]]
  });

  constructor() {
    effect(() => {
      const profile = this.currentProfile.profile();

      if (profile && !this.form.dirty) {
        this.form.controls.fullName.setValue(
          profile.fullName
        );
      }
    });
  }

  retry(): void {
    void this.currentProfile.load();
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();

    if (
      this.form.invalid ||
      this.saving() ||
      !this.currentProfile.profile()
    ) {
      return;
    }

    this.saving.set(true);

    try {
      await this.currentProfile.update(
        this.form.controls.fullName.value
      );

      this.form.reset({
        fullName:
          this.currentProfile.profile()?.fullName ?? ''
      });

      this.toast.success(
        'Profile updated',
        'Your changes have been saved.'
      );
    } catch {
      this.toast.error(
        'Unable to update profile',
        'Please try again.'
      );
    } finally {
      this.saving.set(false);
    }
  }
}
