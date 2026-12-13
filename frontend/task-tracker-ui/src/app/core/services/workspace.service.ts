import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { Workspace, WorkspaceRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly api = inject(ApiService);

  getWorkspaces() {
    return this.api.get<Workspace[]>('/workspaces');
  }

  getWorkspace(workspaceId: string) {
    return this.api.get<Workspace>(`/workspaces/${workspaceId}`);
  }

  createWorkspace(request: WorkspaceRequest) {
    return this.api.post<Workspace>('/workspaces', request);
  }

  updateWorkspace(workspaceId: string, request: WorkspaceRequest) {
    return this.api.put<Workspace>(
      `/workspaces/${workspaceId}`, request
    );
  }

  deleteWorkspace(workspaceId: string) {
    return this.api.delete(`/workspaces/${workspaceId}`);
  }
}
