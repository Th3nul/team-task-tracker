import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';

import {
  WorkspaceMember,
  WorkspaceMemberRequest,
  AddMemberByEmailRequest,
  UpdateRoleRequest
} from '../models';

@Injectable({ providedIn: 'root' })
export class WorkspaceMemberService {
  private readonly api = inject(ApiService);

  getMembers(workspaceId: string) {
    return this.api.get<WorkspaceMember[]>(
      `/workspaces/${workspaceId}/members`
    );
  }

  getMember(workspaceId: string, userId: string) {
    return this.api.get<WorkspaceMember>(
      `/workspaces/${workspaceId}/members/${userId}`
    );
  }

  addMember(
    workspaceId: string,
    request: WorkspaceMemberRequest
  ) {
    return this.api.post<WorkspaceMember>(
      `/workspaces/${workspaceId}/members`, request
    );
  }

  addMemberByEmail(
    workspaceId: string,
    request: AddMemberByEmailRequest
  ) {
    return this.api.post<WorkspaceMember>(
      `/workspaces/${workspaceId}/members/by-email`,
      request
    );
  }

  updateRole(
    workspaceId: string,
    userId: string,
    request: UpdateRoleRequest
  ) {
    return this.api.patch<WorkspaceMember>(
      `/workspaces/${workspaceId}/members/${userId}/role`,
      request
    );
  }

  removeMember(workspaceId: string, userId: string) {
    return this.api.delete(
      `/workspaces/${workspaceId}/members/${userId}`
    );
  }
}
