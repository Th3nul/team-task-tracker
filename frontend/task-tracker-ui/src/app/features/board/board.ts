import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';

import {
  ActivatedRoute,
  RouterLink
} from '@angular/router';

import {
  CdkDrag,
  CdkDragHandle,
  CdkDropList,
  CdkDropListGroup,
  CdkDragDrop
} from '@angular/cdk/drag-drop';

import {
  Dialog,
  DialogRef
} from '@angular/cdk/dialog';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, firstValueFrom, map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { TaskStore } from '../../core/services/task.store';
import { TaskMutationService } from '../../core/services/task-mutation.service';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import {
  TaskEditorDialog,
  TaskEditorDialogData
} from '../tasks/task-editor-dialog/task-editor-dialog';

import type {
  Task,
  BoardColumn
} from '../../core/models';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [
    RouterLink,
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    CdkDropListGroup
  ],
  templateUrl: './board.html',
  styleUrl: './board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Board {
  readonly store = inject(TaskStore);
  readonly mutations = inject(TaskMutationService);
  readonly auth = inject(AuthService);

  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(Dialog);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly projectId = signal<string | null>(null);
  readonly actionPending = signal(false);

  readonly columnEditor = signal<string | null>(null);
  readonly columnName = signal('');

  private contextVersion = 0;
  private activeUser = this.auth.userId();
  private activeIdentity = this.auth.identityVersion?.() ?? 0;

  private editorRef: DialogRef<boolean> | null = null;

  readonly busy = computed(() =>
    this.actionPending() || this.mutations.busy()
  );

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('projectId')),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(projectId => {
      this.resetContext();
      this.projectId.set(projectId);

      if (projectId) {
        void this.store.load(projectId);
      } else {
        this.store.clear();
      }
    });

    effect(() => {
      const userId = this.auth.userId();
      const identity = this.auth.identityVersion?.() ?? 0;

      untracked(() => {
        if (
          userId === this.activeUser &&
          identity === this.activeIdentity
        ) {
          return;
        }

        this.activeUser = userId;
        this.activeIdentity = identity;

        this.resetContext();
        this.store.clear();

        const projectId = this.projectId();

        if (userId && projectId) {
          void this.store.load(projectId);
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.contextVersion++;
      this.editorRef?.close(false);
      this.store.clear();
    });
  }

  private resetContext(): void {
    this.contextVersion++;
    this.editorRef?.close(false);
    this.editorRef = null;
    this.actionPending.set(false);
    this.columnEditor.set(null);
    this.columnName.set('');
    this.mutations.clearError();
  }

  private isCurrent(version: number): boolean {
    return !this.destroyRef.destroyed &&
      version === this.contextVersion &&
      this.activeUser === this.auth.userId() &&
      this.activeIdentity ===
        (this.auth.identityVersion?.() ?? 0) &&
      this.projectId() === this.store.projectId();
  }

  retry(): void {
    const projectId = this.projectId();

    if (projectId && !this.busy()) {
      this.mutations.clearError();
      void this.store.load(projectId);
    }
  }

  async openEditor(
    task?: Task,
    columnId?: string
  ): Promise<void> {
    const version = this.contextVersion;
    const projectId = this.projectId();

    if (
      !projectId ||
      !this.isCurrent(version) ||
      this.busy() ||
      !this.store.canWrite() ||
      !this.store.columns().length
    ) {
      return;
    }

    const current = task
      ? this.store.findTask(task.id)
      : undefined;

    if (task && !current) {
      return;
    }

    if (columnId && !this.store.findColumn(columnId)) {
      return;
    }

    this.actionPending.set(true);
    this.mutations.clearError();

    try {
      const data: TaskEditorDialogData = {
        projectId,
        task: current,
        columnId
      };

      const ref = this.dialog.open<boolean>(
        TaskEditorDialog,
        {
          data,
          width: '600px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: task ? 'Edit task' : 'Create task',
          autoFocus: '#task-title',
          restoreFocus: true,
          backdropClass: 'app-dialog-backdrop'
        }
      );

      this.editorRef = ref;

      const result = await firstValueFrom(ref.closed);

      if (result && this.isCurrent(version)) {
        this.toast.success(
          task ? 'Task updated' : 'Task created'
        );
      }

    } catch {
      if (this.isCurrent(version)) {
        this.toast.error('Unable to open task editor');
      }
    } finally {
      if (this.isCurrent(version)) {
        this.editorRef = null;
        this.actionPending.set(false);
      }
    }
  }

  private async perform(
    operation: () => Promise<boolean>,
    message: string
  ): Promise<boolean> {
    const version = this.contextVersion;

    if (!this.isCurrent(version) || this.busy()) {
      return false;
    }

    this.actionPending.set(true);
    this.mutations.clearError();

    try {
      const success = await operation();

      if (!this.isCurrent(version)) {
        return false;
      }

      if (success) {
        this.toast.success(message);
      }

      return success;

    } catch (error) {
      if (this.isCurrent(version)) {
        this.toast.error(
          this.store.errorMessage(error)
        );
      }

      return false;

    } finally {
      if (this.isCurrent(version)) {
        this.actionPending.set(false);
      }
    }
  }

  async drop(
    event: CdkDragDrop<Task[], Task[], Task>,
    columnId: string
  ): Promise<void> {
    if (
      !event.isPointerOverContainer ||
      !this.store.canMoveTask() ||
      this.busy()
    ) {
      return;
    }

    const task = this.store.findTask(
      event.item.data.id
    );

    const column = this.store.findColumn(columnId);

    if (!task || !column) {
      return;
    }

    if (
      !Number.isInteger(event.currentIndex) ||
      event.currentIndex < 0
    ) {
      return;
    }

    const destinationCount = this.store
      .tasksForColumn(columnId)
      .filter(item => item.id !== task.id)
      .length;

    if (event.currentIndex > destinationCount) {
      return;
    }

    if (task.columnId !== event.previousContainer.id) {
      return;
    }

    if (event.container.id !== columnId) {
      return;
    }

    if (
      task.columnId === columnId &&
      task.position === event.currentIndex
    ) {
      return;
    }

    await this.perform(
      () => this.mutations.moveTask(
        task.id,
        columnId,
        event.currentIndex
      ),
      'Task moved'
    );
  }

  async moveTaskTo(
    task: Task,
    event: Event
  ): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const destination = select.value;

    select.value = task.columnId;

    const current = this.store.findTask(task.id);

    if (
      !current ||
      !this.store.canMoveTask() ||
      !this.store.findColumn(destination) ||
      current.columnId === destination
    ) {
      return;
    }

    await this.perform(
      () => this.mutations.moveTask(
        current.id,
        destination,
        this.store.tasksForColumn(destination).length
      ),
      'Task moved'
    );
  }

  async reorderTask(
    task: Task,
    offset: number
  ): Promise<void> {
    const current = this.store.findTask(task.id);

    if (!current || !this.store.canMoveTask()) {
      return;
    }

    const tasks = this.store.tasksForColumn(
      current.columnId
    );

    const index = tasks.findIndex(
      item => item.id === current.id
    );

    const position = index + offset;

    if (
      index < 0 ||
      position < 0 ||
      position >= tasks.length
    ) {
      return;
    }

    await this.perform(
      () => this.mutations.reorderTask(
        current.id,
        position
      ),
      'Task reordered'
    );
  }

  async removeTask(task: Task): Promise<void> {
    const version = this.contextVersion;
    const current = this.store.findTask(task.id);

    if (
      !current ||
      !this.isCurrent(version) ||
      this.busy() ||
      !this.store.canDeleteTask()
    ) {
      return;
    }

    this.actionPending.set(true);

    try {
      const confirmed = await firstValueFrom(
        this.dialogs.confirm({
          title: 'Delete task?',
          message:
            `Delete "${current.title}" permanently?`,
          confirmLabel: 'Delete task',
          destructive: true
        })
      );

      if (
        confirmed &&
        this.isCurrent(version) &&
        this.store.canDeleteTask() &&
        this.store.findTask(current.id)
      ) {
        const success =
          await this.mutations.deleteTask(current.id);

        if (success && this.isCurrent(version)) {
          this.toast.success('Task deleted');
        }
      }

    } catch (error) {
      if (this.isCurrent(version)) {
        this.toast.error(
          this.store.errorMessage(error)
        );
      }
    } finally {
      if (this.isCurrent(version)) {
        this.actionPending.set(false);
      }
    }
  }

  openColumnEditor(column?: BoardColumn): void {
    if (
      this.busy() ||
      !this.store.canManageColumns()
    ) {
      return;
    }

    const current = column
      ? this.store.findColumn(column.id)
      : undefined;

    if (column && !current) {
      return;
    }

    this.mutations.clearError();
    this.columnEditor.set(current?.id ?? 'NEW');
    this.columnName.set(current?.name ?? '');
  }

  updateColumnName(event: Event): void {
    this.columnName.set(
      (event.target as HTMLInputElement).value
    );
  }

  cancelColumnEditor(): void {
    if (!this.busy()) {
      this.columnEditor.set(null);
      this.columnName.set('');
    }
  }

  async saveColumn(event: Event): Promise<void> {
    event.preventDefault();

    const editor = this.columnEditor();
    const name = this.columnName().trim();
    const version = this.contextVersion;

    if (
      !editor ||
      !name ||
      name.length > 100 ||
      !this.store.canManageColumns()
    ) {
      return;
    }

    const success = await this.perform(
      () => editor === 'NEW'
        ? this.mutations.createColumn(name)
        : this.mutations.renameColumn(editor, name),
      editor === 'NEW'
        ? 'Column created'
        : 'Column renamed'
    );

    if (success && this.isCurrent(version)) {
      this.cancelColumnEditor();
    }
  }

  async reorderColumn(
    column: BoardColumn,
    offset: number
  ): Promise<void> {
    const current = this.store.findColumn(column.id);

    if (
      !current ||
      !this.store.canManageColumns()
    ) {
      return;
    }

    const position = current.position + offset;

    if (
      position < 0 ||
      position >= this.store.columns().length
    ) {
      return;
    }

    await this.perform(
      () => this.mutations.reorderColumn(
        current.id,
        position
      ),
      'Column reordered'
    );
  }

  async removeColumn(
    column: BoardColumn
  ): Promise<void> {
    const version = this.contextVersion;
    const current = this.store.findColumn(column.id);

    if (
      !current ||
      !this.isCurrent(version) ||
      this.busy() ||
      !this.store.canManageColumns()
    ) {
      return;
    }

    if (this.store.tasksForColumn(current.id).length) {
      this.toast.error(
        'Move all tasks before deleting this column.'
      );

      return;
    }

    this.actionPending.set(true);

    try {
      const confirmed = await firstValueFrom(
        this.dialogs.confirm({
          title: 'Delete column?',
          message:
            `Delete the empty column "${current.name}"?`,
          confirmLabel: 'Delete column',
          destructive: true
        })
      );

      if (
        confirmed &&
        this.isCurrent(version) &&
        this.store.canManageColumns() &&
        this.store.findColumn(current.id) &&
        !this.store.tasksForColumn(current.id).length
      ) {
        const success =
          await this.mutations.deleteColumn(current.id);

        if (success && this.isCurrent(version)) {
          this.toast.success('Column deleted');
        }
      }

    } catch (error) {
      if (this.isCurrent(version)) {
        this.toast.error(
          this.store.errorMessage(error)
        );
      }
    } finally {
      if (this.isCurrent(version)) {
        this.actionPending.set(false);
      }
    }
  }
}
