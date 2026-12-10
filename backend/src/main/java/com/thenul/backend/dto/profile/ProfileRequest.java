package com.thenul.backend.dto.profile;

import jakarta.validation.constraints.NotBlank;

public record ProfileRequest(
    @NotBlank(message = "Full name is required")
    String fullName
) {}
