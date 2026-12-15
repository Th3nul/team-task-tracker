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

import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, firstValueFrom, map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { TaskStore } from '../../core/services/task.store';
import {
  TaskMutationService
} from '../../core/services/task-mutation.service';

import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import {
  TaskEditorDialog,
  TaskEditorDialogData
} from './task-editor-dialog/task-editor-dialog';

import type {
  Task,
  TaskPriority
} from '../../core/models';

type TaskSort =
  | 'POSITION'
  | 'TITLE'
  | 'PRIORITY'
  | 'DUE_DATE'
  | 'NEWEST';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  URGENT: 4
};

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './task-list.html',
  styleUrl: './task-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TaskList {
  readonly store = inject(TaskStore);
  readonly mutations = inject(TaskMutationService);
  readonly auth = inject(AuthService);

  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(Dialog);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly projectId = signal<string | null>(null);

  readonly query = signal('');
  readonly priorityFilter = signal('ALL');
  readonly columnFilter = signal('ALL');
  readonly assigneeFilter = signal('ALL');
  readonly sort = signal<TaskSort>('POSITION');

  readonly actionPending = signal(false);

  private contextVersion = 0;

  private editorRef: DialogRef<boolean> | null = null;
  private activeUser = this.auth.userId();
  private activeIdentity = this.auth.identityVersion?.() ?? 0;

  readonly priorities: TaskPriority[] = [
    'LOW',
    'MEDIUM',
    'HIGH',
    'URGENT'
  ];

  readonly busy = computed(() =>
    this.actionPending() || this.mutations.busy()
  );

  readonly urgentTasks = computed(() =>
    this.store.tasks().filter(
      task => task.priority === 'URGENT'
    ).length
  );

  readonly filteredTasks = computed(() => {
    const priority = this.priorityFilter();
    const column = this.columnFilter();
    const assignee = this.assigneeFilter();

    const tasks = this.store.search(this.query())
      .filter(task =>
        priority === 'ALL' ||
        task.priority === priority
      )
      .filter(task =>
        column === 'ALL' ||
        task.columnId === column
      )
      .filter(task => {
        if (assignee === 'ALL') {
          return true;
        }

        if (assignee === 'UNASSIGNED') {
          return task.assigneeId === null;
        }

        if (assignee === 'ME') {
          return task.assigneeId === this.auth.userId();
        }

        return task.assigneeId === assignee;
      });

    return [...tasks].sort((a, b) => {
      switch (this.sort()) {
        case 'TITLE':
          return a.title.localeCompare(b.title);

        case 'PRIORITY':
          return PRIORITY_RANK[b.priority] -
            PRIORITY_RANK[a.priority];

        case 'DUE_DATE':
          return (a.dueDate ?? '9999-12-31')
            .localeCompare(b.dueDate ?? '9999-12-31');

        case 'NEWEST':
          return Date.parse(b.createdAt) -
            Date.parse(a.createdAt);

        default:
          return (
            (this.store.findColumn(a.columnId)?.position ?? 0) -
            (this.store.findColumn(b.columnId)?.position ?? 0)
          ) || a.position - b.position;
      }
    });
  });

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
      this.editorRef = null;
      this.store.clear();
    });
  }

  private resetContext(): void {
    this.contextVersion++;
    this.editorRef?.close(false);
    this.editorRef = null;
    this.actionPending.set(false);
    this.clearFilters();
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

  private value(event: Event): string {
    return (
      event.target as HTMLInputElement | HTMLSelectElement
    ).value;
  }

  search(event: Event): void {
    this.query.set(this.value(event));
  }

  filterPriority(event: Event): void {
    this.priorityFilter.set(this.value(event));
  }

  filterColumn(event: Event): void {
    this.columnFilter.set(this.value(event));
  }

  filterAssignee(event: Event): void {
    this.assigneeFilter.set(this.value(event));
  }

  changeSort(event: Event): void {
    this.sort.set(this.value(event) as TaskSort);
  }

  clearFilters(): void {
    this.query.set('');
    this.priorityFilter.set('ALL');
    this.columnFilter.set('ALL');
    this.assigneeFilter.set('ALL');
    this.sort.set('POSITION');
  }

  retry(): void {
    const projectId = this.projectId();

    if (projectId && !this.busy()) {
      this.mutations.clearError();
      void this.store.load(projectId);
    }
  }

  columnName(columnId: string): string {
    return this.store.findColumn(columnId)?.name ??
      'Unknown column';
  }

  isOverdue(task: Task): boolean {
    if (!task.dueDate) {
      return false;
    }

    const now = new Date();

    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('-');

    return task.dueDate < today;
  }

  async openEditor(task?: Task): Promise<void> {
    const projectId = this.projectId();
    const version = this.contextVersion;

    if (
      !projectId ||
      !this.isCurrent(version) ||
      this.busy() ||
      !this.store.canWrite() ||
      !this.store.columns().length
    ) {
      return;
    }

    const currentTask = task
      ? this.store.findTask(task.id)
      : undefined;

    if (task && !currentTask) {
      return;
    }

    this.actionPending.set(true);
    this.mutations.clearError();

    try {
      const data: TaskEditorDialogData = {
        projectId,
        task: currentTask
      };

      const ref = this.dialog.open<boolean>(
        TaskEditorDialog,
        {
          data,
          width: '600px',
          maxWidth: 'calc(100vw - 32px)',
          ariaLabel: task ? 'Edit task' : 'Create task',
          autoFocus: 'first-tabbable',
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

  async removeTask(task: Task): Promise<void> {
    const version = this.contextVersion;

    if (
      !this.isCurrent(version) ||
      this.busy() ||
      !this.store.canDeleteTask()
    ) {
      return;
    }

    const current = this.store.findTask(task.id);

    if (!current) {
      return;
    }

    this.actionPending.set(true);
    this.mutations.clearError();

    try {
      const confirmed = await firstValueFrom(
        this.dialogs.confirm({
          title: 'Delete task?',
          message:
            `Delete "${current.title}"? This cannot be undone.`,
          confirmLabel: 'Delete task',
          destructive: true
        })
      );

      if (
        !confirmed ||
        !this.isCurrent(version) ||
        !this.store.canDeleteTask() ||
        !this.store.findTask(current.id)
      ) {
        return;
      }

      const success = await this.mutations.deleteTask(
        current.id
      );

      if (success && this.isCurrent(version)) {
        this.toast.success('Task deleted');
      }

    } catch (error) {
      if (this.isCurrent(version)) {
        this.toast.error(
          'Unable to delete task',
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
