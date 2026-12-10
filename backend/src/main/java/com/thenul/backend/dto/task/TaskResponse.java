package com.thenul.backend.dto.task;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

public record TaskResponse(
    UUID id,
    UUID projectId,
    UUID columnId,
    UUID assigneeId,
    UUID createdBy,
    String title,
    String description,
    String priority,
    LocalDate dueDate,
    Integer position,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
