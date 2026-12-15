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
  fullName?: string | null;
}

export interface WorkspaceMemberRequest {
  userId: string;
  role: WorkspaceRole;
}

export interface AddMemberByEmailRequest {
  email: string;
  role: WorkspaceRole;
}

export interface UpdateRoleRequest {
  role: WorkspaceRole;
}
