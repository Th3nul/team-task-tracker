export type TaskPriority =
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'URGENT';

export interface Task {
  id: string;
  projectId: string;
  columnId: string;
  assigneeId: string | null;
  createdBy: string | null;
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRequest {
  projectId: string;
  columnId: string;
  assigneeId?: string | null;
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
  position: number;
}
