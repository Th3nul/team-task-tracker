package com.thenul.backend.dto.workspacemember;

import com.thenul.backend.entity.WorkspaceRole;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record WorkspaceMemberRequest(

    @NotNull(message = "User ID is required")
    UUID userId,

    @NotNull(message = "Role is required")
    WorkspaceRole role

) {}
