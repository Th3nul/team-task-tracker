package com.thenul.backend.repository;

import com.thenul.backend.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface WorkspaceRepository
        extends JpaRepository<Workspace, UUID> {

    @Query("""
        SELECT w FROM Workspace w
        WHERE w.id IN (
            SELECT m.workspaceId
            FROM WorkspaceMember m
            WHERE m.userId = :userId
        )
        ORDER BY w.createdAt DESC
        """)
    List<Workspace> findAllByMemberUserId(
        @Param("userId") UUID userId
    );
}
