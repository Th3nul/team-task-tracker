package com.thenul.backend.controller;

import com.thenul.backend.dto.project.*;
import com.thenul.backend.service.ProjectService;
import com.thenul.backend.security.CurrentUser;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService service;

    @PostMapping("/workspaces/{workspaceId}/projects")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProjectRequest request) {

        return service.createProject(
            workspaceId, CurrentUser.id(jwt), request
        );
    }

    @GetMapping("/workspaces/{workspaceId}/projects")
    public List<ProjectResponse> getAll(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getProjectsByWorkspaceId(
            workspaceId, CurrentUser.id(jwt)
        );
    }

    @GetMapping("/projects/{projectId}")
    public ProjectResponse getById(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getProjectById(
            projectId, CurrentUser.id(jwt)
        );
    }

    @PutMapping("/projects/{projectId}")
    public ProjectResponse update(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ProjectRequest request) {

        return service.updateProject(
            projectId, CurrentUser.id(jwt), request
        );
    }

    @DeleteMapping("/projects/{projectId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {

        service.deleteProject(
            projectId, CurrentUser.id(jwt)
        );
    }
}
