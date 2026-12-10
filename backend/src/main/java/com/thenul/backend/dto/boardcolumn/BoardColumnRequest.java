package com.thenul.backend.dto.boardcolumn;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record BoardColumnRequest(

    @NotNull(message = "Project ID is required")
    UUID projectId,

    @NotBlank(message = "Column name is required")
    String name,

    @NotNull(message = "Position is required")
    @PositiveOrZero(message = "Position cannot be negative")
    Integer position

) {}
