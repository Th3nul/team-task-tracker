import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { Project, ProjectRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly api = inject(ApiService);

  getProjects(workspaceId: string) {
    return this.api.get<Project[]>(
      `/workspaces/${workspaceId}/projects`
    );
  }

  getProject(projectId: string) {
    return this.api.get<Project>(`/projects/${projectId}`);
  }

  createProject(workspaceId: string, request: ProjectRequest) {
    return this.api.post<Project>(
      `/workspaces/${workspaceId}/projects`, request
    );
  }

  updateProject(projectId: string, request: ProjectRequest) {
    return this.api.put<Project>(
      `/projects/${projectId}`, request
    );
  }

  deleteProject(projectId: string) {
    return this.api.delete(`/projects/${projectId}`);
  }
}
