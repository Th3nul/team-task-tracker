export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceRequest {
  name: string;
  description?: string | null;
}
