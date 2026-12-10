
package com.thenul.backend.dto.profile;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ProfileResponse(
    UUID id,
    String fullName,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {}
