package com.thenul.backend.service;

import com.thenul.backend.dto.workspacemember.WorkspaceMemberRequest;
import com.thenul.backend.dto.workspacemember.WorkspaceMemberResponse;
import com.thenul.backend.entity.WorkspaceRole;

import java.util.List;
import java.util.UUID;

public interface WorkspaceMemberService {

    WorkspaceMemberResponse addMemberByEmail(
        UUID workspaceId,
        UUID actingUserId,
        String email,
        WorkspaceRole role
    );

    WorkspaceMemberResponse addMember(
        UUID workspaceId,
        UUID actingUserId,
        WorkspaceMemberRequest request
    );

    WorkspaceMemberResponse getMember(
        UUID workspaceId,
        UUID memberUserId,
        UUID actingUserId
    );

    List<WorkspaceMemberResponse> getWorkspaceMembers(
        UUID workspaceId,
        UUID actingUserId
    );

    WorkspaceMemberResponse updateMemberRole(
        UUID workspaceId,
        UUID memberUserId,
        UUID actingUserId,
        WorkspaceRole newRole
    );

    void removeMember(
        UUID workspaceId,
        UUID memberUserId,
        UUID actingUserId
    );
}
