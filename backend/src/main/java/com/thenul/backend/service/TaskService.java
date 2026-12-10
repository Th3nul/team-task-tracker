package com.thenul.backend.service;

import com.thenul.backend.dto.task.TaskRequest;
import com.thenul.backend.dto.task.TaskResponse;

import java.util.List;
import java.util.UUID;

public interface TaskService {

    TaskResponse createTask(
        UUID userId,
        TaskRequest request
    );

    TaskResponse getTaskById(
        UUID taskId,
        UUID userId
    );

    List<TaskResponse> getTasksByProjectId(
        UUID projectId,
        UUID userId
    );

    List<TaskResponse> getTasksByColumnId(
        UUID columnId,
        UUID userId
    );

    TaskResponse updateTask(
        UUID taskId,
        UUID userId,
        TaskRequest request
    );

    void deleteTask(
        UUID projectId,
        UUID taskId,
        UUID userId
    );
}
