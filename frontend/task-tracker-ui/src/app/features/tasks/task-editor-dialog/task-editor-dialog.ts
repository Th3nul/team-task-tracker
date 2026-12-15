import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  DIALOG_DATA,
  DialogRef
} from '@angular/cdk/dialog';

import { AuthService } from '../../../core/auth/auth.service';
import { TaskStore } from '../../../core/services/task.store';
import {
  TaskMutationService
} from '../../../core/services/task-mutation.service';

import type {
  Task,
  TaskPriority,
  TaskRequest
} from '../../../core/models';

export interface TaskEditorDialogData {
  projectId: string;
  task?: Task;
  columnId?: string;
}

@Component({
  selector: 'app-task-editor-dialog',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './task-editor-dialog.html',
  styleUrl: './task-editor-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TaskEditorDialog {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly store = inject(TaskStore);
  readonly mutations = inject(TaskMutationService);

  readonly data =
    inject<TaskEditorDialogData>(DIALOG_DATA);

  private readonly dialogRef =
    inject<DialogRef<boolean>>(DialogRef);

  private readonly userId = this.auth.userId();

  private readonly identityVersion =
    this.auth.identityVersion?.() ?? 0;

  private readonly contextVersion =
    this.store.contextVersion();

  readonly editing = !!this.data.task;

  readonly saving = signal(false);
  readonly error = signal('');

  readonly priorities: TaskPriority[] = [
    'LOW',
    'MEDIUM',
    'HIGH',
    'URGENT'
  ];

  readonly currentContext = computed(() =>
    this.userId !== null &&
    this.userId === this.auth.userId() &&
    this.identityVersion ===
      (this.auth.identityVersion?.() ?? 0) &&
    this.data.projectId === this.store.projectId() &&
    this.contextVersion === this.store.contextVersion() &&
    !this.destroyRef.destroyed
  );

  readonly allowed = computed(() =>
    this.currentContext() &&
    (
      this.editing
        ? this.store.canEditTask()
        : this.store.canCreateTask()
    )
  );

  readonly form = this.fb.nonNullable.group({
    title: [
      this.data.task?.title ?? '',
      [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.maxLength(200)
      ]
    ],

    description: [
      this.data.task?.description ?? '',
      [Validators.maxLength(5000)]
    ],

    columnId: [
      this.data.task?.columnId ??
        this.data.columnId ??
        this.store.columns()[0]?.id ??
        '',
      [Validators.required]
    ],

    priority: [
      this.data.task?.priority ?? 'MEDIUM' as TaskPriority,
      [Validators.required]
    ],

    assigneeId: [
      this.data.task?.assigneeId ?? ''
    ],

    dueDate: [
      this.data.task?.dueDate ?? ''
    ]
  });

  readonly formerAssignee = computed(() => {
    const assigneeId = this.data.task?.assigneeId;

    return !!assigneeId &&
      !this.store.members().some(
        member => member.userId === assigneeId
      );
  });

  cancel(): void {
    if (!this.saving()) {
      this.dialogRef.close(false);
    }
  }

  async submit(): Promise<void> {
    this.form.markAllAsTouched();

    if (
      this.saving() ||
      this.mutations.busy() ||
      this.form.invalid ||
      !this.allowed()
    ) {
      return;
    }

    const value = this.form.getRawValue();

    const column = this.store.findColumn(
      value.columnId
    );

    if (!column) {
      this.error.set('Please select a valid column.');
      return;
    }

    const existing = this.data.task
      ? this.store.findTask(this.data.task.id)
      : undefined;

    if (this.editing && !existing) {
      this.error.set('This task no longer exists.');
      return;
    }

    if (
      existing &&
      existing.updatedAt !== this.data.task?.updatedAt
    ) {
      this.error.set(
        'This task has changed. Close and reopen the editor.'
      );
      return;
    }

    if (
      value.assigneeId &&
      !this.store.members().some(
        member => member.userId === value.assigneeId
      )
    ) {
      this.error.set(
        'Select a current workspace member or Unassigned.'
      );
      return;
    }

    const position =
      existing?.columnId === value.columnId
        ? existing.position
        : this.store.tasksForColumn(value.columnId).length;

    const request: TaskRequest = {
      projectId: this.data.projectId,
      columnId: value.columnId,
      title: value.title.trim(),
      description: value.description.trim() || null,
      priority: value.priority,
      assigneeId: value.assigneeId || null,
      dueDate: value.dueDate || null,
      position
    };

    this.saving.set(true);
    this.error.set('');
    this.form.disable();

    this.dialogRef.disableClose = true;

    try {
      const success = existing
        ? await this.mutations.updateTask(
            existing.id,
            request
          )
        : await this.mutations.createTask(request);

      if (this.destroyRef.destroyed) {
        return;
      }

      if (!this.currentContext()) {
        this.dialogRef.close(false);
        return;
      }

      if (success) {
        this.dialogRef.close(true);
        return;
      }

      this.error.set(
        this.mutations.error() ||
        this.store.error() ||
        'Unable to save the task. Please try again.'
      );

    } catch (error) {
      if (
        !this.destroyRef.destroyed &&
        this.currentContext()
      ) {
        this.error.set(
          this.store.errorMessage(error)
        );
      }

    } finally {
      if (!this.destroyRef.destroyed) {
        this.saving.set(false);
        this.form.enable();
        this.dialogRef.disableClose = false;
      }
    }
  }
}
