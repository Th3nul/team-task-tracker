import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { Task, TaskRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly api = inject(ApiService);

  getProjectTasks(projectId: string) {
    return this.api.get<Task[]>(
      `/projects/${projectId}/tasks`
    );
  }

  getColumnTasks(columnId: string) {
    return this.api.get<Task[]>(
      `/columns/${columnId}/tasks`
    );
  }

  getTask(taskId: string) {
    return this.api.get<Task>(`/tasks/${taskId}`);
  }

  createTask(request: TaskRequest) {
    return this.api.post<Task>('/tasks', request);
  }

  updateTask(taskId: string, request: TaskRequest) {
    return this.api.put<Task>(`/tasks/${taskId}`, request);
  }

  deleteTask(projectId: string, taskId: string) {
    return this.api.delete(
      `/projects/${projectId}/tasks/${taskId}`
    );
  }
}
