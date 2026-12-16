import { WorkspaceMemberService } from '../../core/services/workspace-member.service';

import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal
} from '@angular/core';

import {
  DIALOG_DATA,
  DialogRef
} from '@angular/cdk/dialog';

import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { ProjectStore } from '../../core/services/project.store';
import { Icon } from '../../shared/components/icon/icon';
import { ButtonDirective } from '../../shared/directives/button.directive';

import type { Project } from '../../core/models';

export interface ProjectCreateData {
  workspaceId: string;
  workspaceName: string;
  project?: Project;
}

@Component({
  selector: 'app-project-create-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Icon,
    ButtonDirective
  ],
  templateUrl: './project-create-dialog.html',
  styleUrl: './project-create-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProjectCreateDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ProjectService);
  private readonly auth = inject(AuthService);
  private readonly store = inject(ProjectStore);

  private readonly dialogRef =
    inject<DialogRef<Project>>(DialogRef);

  readonly data =
    inject<ProjectCreateData>(DIALOG_DATA);

  private readonly members = inject(WorkspaceMemberService);
  private readonly openedUserId = this.auth.userId();
  private readonly openedVersion = this.auth.identityVersion?.() ?? 0;

  readonly editing = !!this.data.project;

  readonly saving = signal(false);
  readonly error = signal('');

  readonly form = this.fb.group({
    name: [
      this.data.project?.name ?? '',
      [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(100)
      ]
    ],
    description: [
      this.data.project?.description ?? '',
      Validators.maxLength(1000)
    ]
  });

  cancel(): void {
    if (!this.saving()) {
      this.dialogRef.close();
    }
  }

  async submit(): Promise<void> {
    if (this.saving()) {
      return;
    }

    this.form.markAllAsTouched();
    this.error.set('');

    if (this.form.invalid) {
      return;
    }

    const userId = this.auth.userId();
    const sessionVersion = this.auth.identityVersion?.() ?? 0;

    if (
      !userId ||
      userId !== this.openedUserId ||
      sessionVersion !== this.openedVersion ||
      (
        !this.editing &&
        (
          !this.store.canCreate() ||
          this.store.workspaceId() !== this.data.workspaceId
        )
      ) ||
      (
        this.editing &&
        this.data.project?.workspaceId !== this.data.workspaceId
      )
    ) {
      this.error.set(
        'You do not have permission to save this project.'
      );
      return;
    }

    const { name, description } =
      this.form.getRawValue();

    this.saving.set(true);
    this.dialogRef.disableClose = true;

    try {
      const membership = await firstValueFrom(
        this.members.getMember(
          this.data.workspaceId,
          userId
        )
      );

      if (
        (userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0)) ||
        membership.userId !== userId ||
        membership.workspaceId !== this.data.workspaceId ||
        (
          membership.role !== 'OWNER' &&
          membership.role !== 'ADMIN'
        )
      ) {
        this.error.set(
          'Only workspace owners and admins can save projects.'
        );
        return;
      }

      if (
        !this.editing &&
        (
          !this.store.canCreate() ||
          this.store.workspaceId() !== this.data.workspaceId
        )
      ) {
        this.error.set('The active workspace has changed.');
        return;
      }

      const request = {
        name: name.trim(),
        description: description.trim() || null
      };

      const project = await firstValueFrom(
        this.data.project
          ? this.api.updateProject(
              this.data.project.id,
              request
            )
          : this.api.createProject(
              this.data.workspaceId,
              request
            )
      );

      if (
        (userId === this.auth.userId() && sessionVersion === (this.auth.identityVersion?.() ?? 0)) &&
        (
          this.editing ||
          this.store.workspaceId() === this.data.workspaceId
        )
      ) {
        this.dialogRef.close(project);
      } else {
        this.dialogRef.close();
      }
    } catch (error) {
      if ((userId !== this.auth.userId() || sessionVersion !== (this.auth.identityVersion?.() ?? 0))) {
        this.dialogRef.close();
        return;
      }

      this.error.set(this.getErrorMessage(error));
    } finally {
      this.saving.set(false);
      this.dialogRef.disableClose = false;
    }
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';

        case 400:
          return 'Please check your project details.';

        case 401:
          return 'Your session has expired. Please sign in again.';

        case 403:
          return 'Only workspace owners and admins can save projects.';

        case 404:
          return 'The workspace could not be found.';

        case 409:
          return 'The project conflicts with existing data.';
      }
    }

    return 'Unable to save the project. Please try again.';
  }
}
