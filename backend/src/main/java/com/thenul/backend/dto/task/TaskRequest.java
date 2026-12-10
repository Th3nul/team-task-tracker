package com.thenul.backend.dto.task;

import com.thenul.backend.entity.TaskPriority;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.time.LocalDate;
import java.util.UUID;

public record TaskRequest(

    @NotNull(message = "Project ID is required")
    UUID projectId,

    @NotNull(message = "Column ID is required")
    UUID columnId,

    UUID assigneeId,

    @NotBlank(message = "Task title is required")
    String title,

    String description,

    TaskPriority priority,

    LocalDate dueDate,

    @NotNull(message = "Position is required")
    @PositiveOrZero(message = "Position cannot be negative")
    Integer position

) {}
