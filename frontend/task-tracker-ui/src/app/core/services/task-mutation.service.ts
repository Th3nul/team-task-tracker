import {
  Injectable,
  computed,
  inject,
  signal
} from '@angular/core';

import { firstValueFrom, Observable } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { TaskStore } from './task.store';
import { TaskService } from './task.service';
import { BoardColumnService } from './board-column.service';

import type {
  Task,
  TaskRequest,
  BoardColumnRequest
} from '../models';

interface MutationContext {
  contextVersion: number;
  userId: string;
  identityVersion: number;
  projectId: string;
}

@Injectable({ providedIn: 'root' })
export class TaskMutationService {
  private readonly auth = inject(AuthService);
  private readonly store = inject(TaskStore);
  private readonly tasks = inject(TaskService);
  private readonly columns = inject(BoardColumnService);

  private readonly pending =
    signal<MutationContext | null>(null);

  private readonly failure = signal<{
    context: MutationContext;
    message: string;
  } | null>(null);

  readonly busy = computed(() => {
    const context = this.pending();

    return context !== null && this.isCurrent(context);
  });

  readonly error = computed(() => {
    const failure = this.failure();

    return failure && this.isCurrent(failure.context)
      ? failure.message
      : '';
  });

  clearError(): void {
    this.failure.set(null);
  }

  private identityVersion(): number {
    return this.auth.identityVersion?.() ?? 0;
  }

  private context(): MutationContext | null {
    const userId = this.auth.userId();
    const projectId = this.store.projectId();

    if (!userId || !projectId) {
      return null;
    }

    return {
      userId,
      projectId,
      identityVersion: this.identityVersion(),
      contextVersion: this.store.contextVersion()
    };
  }

  private isCurrent(context: MutationContext): boolean {
    return context.userId === this.auth.userId() &&
      context.identityVersion === this.identityVersion() &&
      context.projectId === this.store.projectId() &&
      context.contextVersion === this.store.contextVersion();
  }

  private reject(message: string): false {
    const context = this.context();

    if (context && !this.busy()) {
      this.failure.set({ context, message });
    }

    return false;
  }

  private async execute<T>(
    allowed: boolean,
    operation: () => Observable<T>
  ): Promise<boolean> {
    if (this.busy()) {
      return false;
    }

    if (!allowed) {
      return this.reject(
        'You do not have permission for this operation.'
      );
    }

    const context = this.context();

    if (!context || !this.store.canRead()) {
      return false;
    }

    this.pending.set(context);
    this.failure.set(null);

    try {
      await firstValueFrom(operation());

      if (!this.isCurrent(context)) {
        return false;
      }

      await this.store.refresh();

      if (!this.isCurrent(context)) {
        return false;
      }

      if (!this.store.loaded()) {
        return this.rejectRefresh(context);
      }

      return true;

    } catch (error) {
      if (this.isCurrent(context)) {
        this.failure.set({
          context,
          message: this.store.errorMessage(error)
        });

        await this.store.refresh();
      }

      return false;

    } finally {
      if (this.pending() === context) {
        this.pending.set(null);
      }
    }
  }

  private rejectRefresh(context: MutationContext): true {
    this.failure.set({
      context,
      message:
        'The change was saved, but refreshing failed. Reload the project.'
    });

    return true;
  }

  private validTaskRequest(
    request: TaskRequest,
    existingTask?: Task
  ): boolean {
    if (
      request.projectId !== this.store.projectId() ||
      !this.store.findColumn(request.columnId) ||
      !request.title?.trim() ||
      request.title.trim().length > 200 ||
      (request.description?.length ?? 0) > 5000 ||
      !Number.isInteger(request.position) ||
      request.position < 0
    ) {
      return false;
    }

    const destinationCount = this.store
      .tasksForColumn(request.columnId)
      .filter(task => task.id !== existingTask?.id)
      .length;

    if (request.position > destinationCount) {
      return false;
    }

    if (
      request.priority !== undefined &&
      !['LOW', 'MEDIUM', 'HIGH', 'URGENT']
        .includes(request.priority)
    ) {
      return false;
    }

    if (
      request.assigneeId &&
      !this.store.members().some(
        member => member.userId === request.assigneeId
      )
    ) {
      return false;
    }

    return true;
  }

  private normalizeTask(
    request: TaskRequest
  ): TaskRequest {
    return {
      ...request,
      title: request.title.trim(),
      description: request.description?.trim() || null,
      assigneeId: request.assigneeId || null,
      priority: request.priority ?? 'MEDIUM',
      dueDate: request.dueDate || null
    };
  }

  async createTask(request: TaskRequest): Promise<boolean> {
    if (!this.validTaskRequest(request)) {
      return this.reject('Invalid task details.');
    }

    return this.execute(
      this.store.canCreateTask(),
      () => this.tasks.createTask(
        this.normalizeTask(request)
      )
    );
  }

  async updateTask(
    taskId: string,
    request: TaskRequest
  ): Promise<boolean> {
    const task = this.store.findTask(taskId);

    if (!task || !this.validTaskRequest(request, task)) {
      return this.reject('Invalid task details.');
    }

    return this.execute(
      this.store.canEditTask(),
      () => this.tasks.updateTask(
        taskId,
        this.normalizeTask(request)
      )
    );
  }

  async deleteTask(taskId: string): Promise<boolean> {
    const task = this.store.findTask(taskId);
    const projectId = this.store.projectId();

    if (!task || !projectId) {
      return this.reject('Task not found.');
    }

    return this.execute(
      this.store.canDeleteTask(),
      () => this.tasks.deleteTask(projectId, taskId)
    );
  }

  async moveTask(
    taskId: string,
    columnId: string,
    position: number
  ): Promise<boolean> {
    const task = this.store.findTask(taskId);
    const column = this.store.findColumn(columnId);

    if (!task || !column) {
      return this.reject('Invalid task or destination.');
    }

    if (!this.store.canMoveTask()) {
      return this.reject(
        'You do not have permission to move tasks.'
      );
    }

    if (
      task.columnId === columnId &&
      task.position === position
    ) {
      return !this.busy();
    }

    const request: TaskRequest = {
      projectId: task.projectId,
      columnId,
      position,
      title: task.title,
      description: task.description,
      assigneeId: task.assigneeId,
      priority: task.priority,
      dueDate: task.dueDate
    };

    return this.updateTask(taskId, request);
  }

  async reorderTask(
    taskId: string,
    position: number
  ): Promise<boolean> {
    const task = this.store.findTask(taskId);

    if (!task) {
      return this.reject('Task not found.');
    }

    return this.moveTask(
      taskId,
      task.columnId,
      position
    );
  }

  private validColumnName(name: string): boolean {
    return !!name.trim() &&
      name.trim().length <= 100;
  }

  async createColumn(name: string): Promise<boolean> {
    const projectId = this.store.projectId();

    if (!projectId || !this.validColumnName(name)) {
      return this.reject('Invalid column name.');
    }

    const request: BoardColumnRequest = {
      projectId,
      name: name.trim(),
      position: this.store.columns().length
    };

    return this.execute(
      this.store.canManageColumns(),
      () => this.columns.createColumn(request)
    );
  }

  async renameColumn(
    columnId: string,
    name: string
  ): Promise<boolean> {
    const column = this.store.findColumn(columnId);

    if (!column || !this.validColumnName(name)) {
      return this.reject('Invalid column details.');
    }

    return this.execute(
      this.store.canManageColumns(),
      () => this.columns.updateColumn(columnId, {
        projectId: column.projectId,
        name: name.trim(),
        position: column.position
      })
    );
  }

  async reorderColumn(
    columnId: string,
    position: number
  ): Promise<boolean> {
    const column = this.store.findColumn(columnId);

    if (
      !column ||
      !Number.isInteger(position) ||
      position < 0 ||
      position >= this.store.columns().length
    ) {
      return this.reject('Invalid column position.');
    }

    return this.execute(
      this.store.canManageColumns(),
      () => this.columns.updateColumn(columnId, {
        projectId: column.projectId,
        name: column.name,
        position
      })
    );
  }

  async deleteColumn(
    columnId: string
  ): Promise<boolean> {
    const column = this.store.findColumn(columnId);

    if (!column) {
      return this.reject('Column not found.');
    }

    if (!this.store.canManageColumns()) {
      return this.reject(
        'You do not have permission to delete columns.'
      );
    }

    if (this.store.tasksForColumn(columnId).length > 0) {
      return this.reject(
        'Move or delete all tasks before deleting this column.'
      );
    }

    return this.execute(
      this.store.canManageColumns(),
      () => this.columns.deleteColumn(
        column.projectId,
        columnId
      )
    );
  }
}
