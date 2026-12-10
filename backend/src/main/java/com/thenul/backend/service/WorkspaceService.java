package com.thenul.backend.service;

import com.thenul.backend.dto.workspace.WorkspaceRequest;
import com.thenul.backend.dto.workspace.WorkspaceResponse;

import java.util.List;
import java.util.UUID;

public interface WorkspaceService {

    WorkspaceResponse createWorkspace(
        UUID userId, WorkspaceRequest request
    );

    WorkspaceResponse getWorkspaceById(
        UUID workspaceId, UUID userId
    );

    List<WorkspaceResponse> getWorkspacesByUserId(
        UUID userId
    );

    WorkspaceResponse updateWorkspace(
        UUID workspaceId, UUID userId, WorkspaceRequest request
    );

    void deleteWorkspace(
        UUID workspaceId, UUID userId
    );
}
