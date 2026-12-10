
package com.thenul.backend.dto;

import com.thenul.backend.dto.boardcolumn.BoardColumnRequest;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class BoardColumnRequestTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    @Test
    void validRequestShouldPass() {

        BoardColumnRequest request = new BoardColumnRequest(
            UUID.randomUUID(),
            "In Progress",
            1
        );

        Set<?> violations = validator.validate(request);

        assertTrue(violations.isEmpty());
    }

    @Test
    void missingProjectIdShouldFail() {

        BoardColumnRequest request = new BoardColumnRequest(
            null,
            "In Progress",
            1
        );

        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void missingNameShouldFail() {

        BoardColumnRequest request = new BoardColumnRequest(
            UUID.randomUUID(),
            null,
            1
        );

        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void blankNameShouldFail() {

        BoardColumnRequest request = new BoardColumnRequest(
            UUID.randomUUID(),
            "   ",
            1
        );

        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void missingPositionShouldFail() {

        BoardColumnRequest request = new BoardColumnRequest(
            UUID.randomUUID(),
            "In Progress",
            null
        );

        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void negativePositionShouldFail() {

        BoardColumnRequest request = new BoardColumnRequest(
            UUID.randomUUID(),
            "In Progress",
            -1
        );

        assertFalse(
            validator.validate(request).isEmpty()
        );
    }
}
