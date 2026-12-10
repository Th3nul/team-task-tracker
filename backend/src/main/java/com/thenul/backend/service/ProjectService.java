package com.thenul.backend.service;

import com.thenul.backend.dto.project.ProjectRequest;
import com.thenul.backend.dto.project.ProjectResponse;

import java.util.List;
import java.util.UUID;

public interface ProjectService {

    ProjectResponse createProject(
        UUID workspaceId,
        UUID userId,
        ProjectRequest request
    );

    ProjectResponse getProjectById(
        UUID projectId,
        UUID userId
    );

    List<ProjectResponse> getProjectsByWorkspaceId(
        UUID workspaceId,
        UUID userId
    );

    ProjectResponse updateProject(
        UUID projectId,
        UUID userId,
        ProjectRequest request
    );

    void deleteProject(
        UUID projectId,
        UUID userId
    );
}
