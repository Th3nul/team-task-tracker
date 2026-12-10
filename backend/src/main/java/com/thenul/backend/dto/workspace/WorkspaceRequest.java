package com.thenul.backend.dto.workspace;

import jakarta.validation.constraints.NotBlank;

public record WorkspaceRequest(

    @NotBlank(message = "Workspace name is required")
    String name,

    String description

) {}
