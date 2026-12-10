package com.thenul.backend.dto.boardcolumn;

import java.time.OffsetDateTime;
import java.util.UUID;

public record BoardColumnResponse(
    UUID id,
    UUID projectId,
    String name,
    Integer position,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
