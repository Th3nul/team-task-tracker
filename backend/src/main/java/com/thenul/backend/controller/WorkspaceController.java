package com.thenul.backend.controller;

import com.thenul.backend.dto.workspace.*;
import com.thenul.backend.service.WorkspaceService;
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
@RequestMapping("/api/v1/workspaces")
@RequiredArgsConstructor
public class WorkspaceController {

    private final WorkspaceService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceResponse create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WorkspaceRequest request) {

        return service.createWorkspace(
            CurrentUser.id(jwt), request
        );
    }

    @GetMapping
    public List<WorkspaceResponse> getAll(
            @AuthenticationPrincipal Jwt jwt) {

        return service.getWorkspacesByUserId(
            CurrentUser.id(jwt)
        );
    }

    @GetMapping("/{workspaceId}")
    public WorkspaceResponse getById(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getWorkspaceById(
            workspaceId, CurrentUser.id(jwt)
        );
    }

    @PutMapping("/{workspaceId}")
    public WorkspaceResponse update(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WorkspaceRequest request) {

        return service.updateWorkspace(
            workspaceId, CurrentUser.id(jwt), request
        );
    }

    @DeleteMapping("/{workspaceId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt) {

        service.deleteWorkspace(
            workspaceId, CurrentUser.id(jwt)
        );
    }
}
