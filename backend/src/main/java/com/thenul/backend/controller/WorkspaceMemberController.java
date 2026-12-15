package com.thenul.backend.controller;

import com.thenul.backend.dto.workspacemember.*;
import com.thenul.backend.entity.WorkspaceRole;
import com.thenul.backend.service.WorkspaceMemberService;
import com.thenul.backend.security.CurrentUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/members")
@RequiredArgsConstructor
public class WorkspaceMemberController {

    private final WorkspaceMemberService service;

    @PostMapping("/by-email")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceMemberResponse addByEmail(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody AddMemberByEmailRequest request) {

        return service.addMemberByEmail(
            workspaceId,
            CurrentUser.id(jwt),
            request.email(),
            request.role()
        );
    }

    public record UpdateRoleRequest(
        @NotNull WorkspaceRole role
    ) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WorkspaceMemberResponse add(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WorkspaceMemberRequest request) {

        return service.addMember(
            workspaceId, CurrentUser.id(jwt), request
        );
    }

    @GetMapping
    public List<WorkspaceMemberResponse> getAll(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getWorkspaceMembers(
            workspaceId, CurrentUser.id(jwt)
        );
    }

    @GetMapping("/{memberUserId}")
    public WorkspaceMemberResponse getMember(
            @PathVariable UUID workspaceId,
            @PathVariable UUID memberUserId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getMember(
            workspaceId, memberUserId, CurrentUser.id(jwt)
        );
    }

    @PatchMapping("/{memberUserId}/role")
    public WorkspaceMemberResponse updateRole(
            @PathVariable UUID workspaceId,
            @PathVariable UUID memberUserId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateRoleRequest request) {

        return service.updateMemberRole(
            workspaceId, memberUserId,
            CurrentUser.id(jwt), request.role()
        );
    }

    @DeleteMapping("/{memberUserId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(
            @PathVariable UUID workspaceId,
            @PathVariable UUID memberUserId,
            @AuthenticationPrincipal Jwt jwt) {

        service.removeMember(
            workspaceId, memberUserId, CurrentUser.id(jwt)
        );
    }
}
