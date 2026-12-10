package com.thenul.backend.dto.workspace;

import java.time.OffsetDateTime;
import java.util.UUID;

public record WorkspaceResponse(
    UUID id,
    String name,
    String description,
    UUID createdBy,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
