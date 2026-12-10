package com.thenul.backend.repository;

import com.thenul.backend.entity.Task;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface TaskRepository
        extends JpaRepository<Task, UUID> {

    boolean existsByColumnId(UUID columnId);

    List<Task> findAllByColumnIdOrderByPositionAsc(
        UUID columnId
    );

    List<Task> findAllByProjectIdOrderByColumnIdAscPositionAsc(
        UUID projectId
    );
}
