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

import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { WorkspaceService } from '../../core/services/workspace.service';
import { AuthService } from '../../core/auth/auth.service';
import { ButtonDirective } from '../../shared/directives/button.directive';
import { Icon } from '../../shared/components/icon/icon';
import type { Workspace } from '../../core/models';

@Component({
  selector: 'app-workspace-create-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    Icon
  ],
  templateUrl: './workspace-create-dialog.html',
  styleUrl: './workspace-create-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorkspaceCreateDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(WorkspaceService);
  private readonly auth = inject(AuthService);
  private readonly dialogRef = inject<DialogRef<Workspace>>(DialogRef);

  private readonly existing = inject<Workspace | null>(
    DIALOG_DATA, { optional: true }
  );

  readonly editing = this.existing !== null;
  readonly saving = signal(false);
  readonly error = signal('');

  readonly form = this.fb.group({
    name: [this.existing?.name ?? '', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(100)
    ]],
    description: [this.existing?.description ?? '', Validators.maxLength(1000)]
  });

  cancel(): void {
    if (!this.saving()) {
      this.dialogRef.close();
    }
  }

  private readonly openedUserId = this.auth.userId();
  private readonly openedVersion = this.auth.identityVersion?.() ?? 0;

  async submit(): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (
      !userId ||
      userId !== this.openedUserId ||
      sessionVersion !== this.openedVersion
    ) {
      this.error.set('Please sign in again.');
      return;
    }

    this.error.set('');
    this.saving.set(true);
    this.dialogRef.disableClose = true;

    const { name, description } = this.form.getRawValue();

    try {
      const request = {
        name: name.trim(),
        description: description.trim() || null
      };

      const workspace = await firstValueFrom(
        this.existing
          ? this.api.updateWorkspace(this.existing.id, request)
          : this.api.createWorkspace(request)
      );

      if ((userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0))) {
        this.dialogRef.close(workspace);
      } else {
        this.dialogRef.close();
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        switch (error.status) {
          case 0:
            this.error.set('Unable to connect to the server.');
            break;

          case 401:
            this.error.set('Your session has expired. Please sign in again.');
            break;

          case 403:
            this.error.set('You do not have permission to save this workspace.');
            break;

          default:
            this.error.set('Unable to save workspace. Please try again.');
        }
      } else {
        this.error.set('Unable to save workspace. Please try again.');
      }
    } finally {
      this.saving.set(false);
      this.dialogRef.disableClose = false;
    }
  }
}
