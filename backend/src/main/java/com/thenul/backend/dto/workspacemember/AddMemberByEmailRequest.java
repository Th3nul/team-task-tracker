package com.thenul.backend.dto.workspacemember;

import com.thenul.backend.entity.WorkspaceRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AddMemberByEmailRequest(

    @NotBlank(message = "Email is required")
    @Email(message = "Email is invalid")
    @Size(max = 254)
    String email,

    @NotNull(message = "Role is required")
    WorkspaceRole role

) {}