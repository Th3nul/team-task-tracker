package com.thenul.backend.dto.workspacemember;

import java.time.OffsetDateTime;
import java.util.UUID;

public record WorkspaceMemberResponse(
    UUID id,
    UUID workspaceId,
    UUID userId,
    String role,
    OffsetDateTime joinedAt
) {}
