package com.thenul.backend.controller;

import com.thenul.backend.dto.task.*;
import com.thenul.backend.service.TaskService;
import com.thenul.backend.security.CurrentUser;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService service;

    @PostMapping("/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody TaskRequest request) {

        return service.createTask(
            CurrentUser.id(jwt), request
        );
    }

    @GetMapping("/tasks/{taskId}")
    public TaskResponse getById(
            @PathVariable UUID taskId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getTaskById(
            taskId, CurrentUser.id(jwt)
        );
    }

    @GetMapping("/projects/{projectId}/tasks")
    public List<TaskResponse> getByProject(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getTasksByProjectId(
            projectId, CurrentUser.id(jwt)
        );
    }

    @GetMapping("/columns/{columnId}/tasks")
    public List<TaskResponse> getByColumn(
            @PathVariable UUID columnId,
            @AuthenticationPrincipal Jwt jwt) {

        return service.getTasksByColumnId(
            columnId, CurrentUser.id(jwt)
        );
    }

    @PutMapping("/tasks/{taskId}")
    public TaskResponse update(
            @PathVariable UUID taskId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody TaskRequest request) {

        return service.updateTask(
            taskId, CurrentUser.id(jwt), request
        );
    }

    @DeleteMapping("/projects/{projectId}/tasks/{taskId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID projectId,
            @PathVariable UUID taskId,
            @AuthenticationPrincipal Jwt jwt) {

        service.deleteTask(
            projectId, taskId, CurrentUser.id(jwt)
        );
    }
}
