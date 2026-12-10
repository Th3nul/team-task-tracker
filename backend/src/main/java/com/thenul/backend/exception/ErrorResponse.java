package com.thenul.backend.exception;

import java.time.OffsetDateTime;
import java.util.Map;

public record ErrorResponse(
    OffsetDateTime timestamp,
    int status,
    String error,
    String message,
    String path,
    Map<String, String> validationErrors
) {}
