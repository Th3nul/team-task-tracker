package com.thenul.backend.exception;

import jakarta.servlet.http.HttpServletRequest;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;
    private HttpServletRequest request;

    @BeforeEach
    void setUp() {

        handler = new GlobalExceptionHandler();

        request = mock(HttpServletRequest.class);

        when(request.getRequestURI())
            .thenReturn("/api/tasks");
    }

    @Test
    void badRequestReturns400() {

        ResponseEntity<ErrorResponse> response =
            handler.handleBadRequest(
                new BadRequestException("Invalid position"),
                request
            );

        assertEquals(
            HttpStatus.BAD_REQUEST,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().status());
        assertEquals(
            "Invalid position",
            response.getBody().message()
        );
    }

    @Test
    void missingResourceReturns404() {

        ResponseEntity<ErrorResponse> response =
            handler.handleNotFound(
                new ResourceNotFoundException("Task not found"),
                request
            );

        assertEquals(
            HttpStatus.NOT_FOUND,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());
        assertEquals(404, response.getBody().status());
    }

    @Test
    void forbiddenOperationReturns403() {

        ResponseEntity<ErrorResponse> response =
            handler.handleForbidden(
                new ForbiddenOperationException("Access denied"),
                request
            );

        assertEquals(
            HttpStatus.FORBIDDEN,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());
        assertEquals(403, response.getBody().status());
    }

    @Test
    void duplicateResourceReturns409() {

        ResponseEntity<ErrorResponse> response =
            handler.handleDuplicate(
                new DuplicateResourceException("Already exists"),
                request
            );

        assertEquals(
            HttpStatus.CONFLICT,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());
        assertEquals(409, response.getBody().status());
    }

    @Test
    void validationReturnsFieldErrors() {

        MethodArgumentNotValidException exception =
            mock(MethodArgumentNotValidException.class);

        BindingResult bindingResult =
            mock(BindingResult.class);

        when(exception.getBindingResult())
            .thenReturn(bindingResult);

        when(bindingResult.getFieldErrors())
            .thenReturn(List.of(
                new FieldError(
                    "taskRequest",
                    "title",
                    "Task title is required"
                ),
                new FieldError(
                    "taskRequest",
                    "position",
                    "Position cannot be negative"
                )
            ));

        ResponseEntity<ErrorResponse> response =
            handler.handleValidation(exception, request);

        assertEquals(
            HttpStatus.BAD_REQUEST,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());

        assertEquals(
            2,
            response.getBody().validationErrors().size()
        );

        assertEquals(
            "Task title is required",
            response.getBody()
                .validationErrors()
                .get("title")
        );
    }

    @Test
    void malformedBodyReturns400() {

        HttpMessageNotReadableException exception =
            mock(HttpMessageNotReadableException.class);

        ResponseEntity<ErrorResponse> response =
            handler.handleInvalidBody(exception, request);

        assertEquals(
            HttpStatus.BAD_REQUEST,
            response.getStatusCode()
        );
    }

    @Test
    void invalidArgumentTypeReturns400() {

        MethodArgumentTypeMismatchException exception =
            mock(MethodArgumentTypeMismatchException.class);

        when(exception.getName()).thenReturn("taskId");

        ResponseEntity<ErrorResponse> response =
            handler.handleTypeMismatch(exception, request);

        assertEquals(
            HttpStatus.BAD_REQUEST,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());

        assertEquals(
            "Invalid value for taskId",
            response.getBody().message()
        );
    }

    @Test
    void databaseConflictReturns409() {

        ResponseEntity<ErrorResponse> response =
            handler.handleDataIntegrity(
                new DataIntegrityViolationException(
                    "Internal database constraint details"
                ),
                request
            );

        assertEquals(
            HttpStatus.CONFLICT,
            response.getStatusCode()
        );

        assertNotNull(response.getBody());

        assertFalse(
            response.getBody().message()
                .contains("Internal database")
        );
    }

    @Test
    void responseContainsTimestampAndPath() {

        ResponseEntity<ErrorResponse> response =
            handler.handleBadRequest(
                new BadRequestException("Invalid request"),
                request
            );

        assertNotNull(response.getBody());
        assertNotNull(response.getBody().timestamp());

        assertEquals(
            "/api/tasks",
            response.getBody().path()
        );

        assertTrue(
            response.getBody().validationErrors().isEmpty()
        );
    }
}
