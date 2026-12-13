export type WorkspaceRole =
  | 'OWNER'
  | 'ADMIN'
  | 'MEMBER'
  | 'VIEWER';

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface WorkspaceMemberRequest {
  userId: string;
  role: WorkspaceRole;
}

export interface UpdateRoleRequest {
  role: WorkspaceRole;
}
