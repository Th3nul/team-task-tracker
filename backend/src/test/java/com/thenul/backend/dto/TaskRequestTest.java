package com.thenul.backend.dto;

import com.thenul.backend.dto.task.TaskRequest;
import com.thenul.backend.entity.TaskPriority;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.*;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class TaskRequestTest {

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

    private TaskRequest request(
            UUID projectId, UUID columnId,
            String title, Integer position) {

        return new TaskRequest(
            projectId, columnId, null, title,
            null, TaskPriority.MEDIUM, null, position
        );
    }

    @Test
    void validRequestShouldPass() {
        assertTrue(validator.validate(request(
            UUID.randomUUID(), UUID.randomUUID(), "Task", 0
        )).isEmpty());
    }

    @Test
    void missingProjectIdShouldFail() {
        assertFalse(validator.validate(request(
            null, UUID.randomUUID(), "Task", 0
        )).isEmpty());
    }

    @Test
    void missingColumnIdShouldFail() {
        assertFalse(validator.validate(request(
            UUID.randomUUID(), null, "Task", 0
        )).isEmpty());
    }

    @Test
    void missingTitleShouldFail() {
        assertFalse(validator.validate(request(
            UUID.randomUUID(), UUID.randomUUID(), null, 0
        )).isEmpty());
    }

    @Test
    void blankTitleShouldFail() {
        assertFalse(validator.validate(request(
            UUID.randomUUID(), UUID.randomUUID(), " ", 0
        )).isEmpty());
    }

    @Test
    void missingPositionShouldFail() {
        assertFalse(validator.validate(request(
            UUID.randomUUID(), UUID.randomUUID(), "Task", null
        )).isEmpty());
    }

    @Test
    void negativePositionShouldFail() {
        assertFalse(validator.validate(request(
            UUID.randomUUID(), UUID.randomUUID(), "Task", -1
        )).isEmpty());
    }

    @Test
    void optionalFieldsCanBeNull() {
        TaskRequest input = new TaskRequest(
            UUID.randomUUID(), UUID.randomUUID(),
            null, "Task", null, null, null, 0
        );

        assertTrue(validator.validate(input).isEmpty());
    }
}
