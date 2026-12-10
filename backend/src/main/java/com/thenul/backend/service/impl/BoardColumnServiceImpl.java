package com.thenul.backend.service.impl;

import com.thenul.backend.dto.boardcolumn.BoardColumnRequest;
import com.thenul.backend.dto.boardcolumn.BoardColumnResponse;
import com.thenul.backend.entity.BoardColumn;
import com.thenul.backend.entity.Project;
import com.thenul.backend.entity.WorkspaceMember;
import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.exception.ForbiddenOperationException;
import com.thenul.backend.exception.ResourceNotFoundException;
import com.thenul.backend.repository.BoardColumnRepository;
import com.thenul.backend.repository.ProjectRepository;
import com.thenul.backend.repository.TaskRepository;
import com.thenul.backend.repository.WorkspaceMemberRepository;
import com.thenul.backend.service.BoardColumnService;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class BoardColumnServiceImpl implements BoardColumnService {

    private final BoardColumnRepository columnRepository;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final EntityManager entityManager;

    public BoardColumnServiceImpl(
            BoardColumnRepository columnRepository,
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            WorkspaceMemberRepository memberRepository,
            EntityManager entityManager) {

        this.columnRepository = columnRepository;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.memberRepository = memberRepository;
        this.entityManager = entityManager;
    }

    @Override
    @Transactional
    public BoardColumnResponse createBoardColumn(
            UUID userId,
            BoardColumnRequest request) {

        validateRequest(request);

        Project project = lockProject(request.projectId());

        requireManager(
            requireMembership(project.getWorkspaceId(), userId)
        );

        List<BoardColumn> columns =
            loadColumns(project.getId());

        if (request.position() > columns.size()) {
            throw new BadRequestException(
                "Column position is outside the board"
            );
        }

        BoardColumn column = new BoardColumn();

        column.setProjectId(project.getId());
        column.setName(request.name().strip());

        columns.add(request.position(), column);

        persistOrder(columns);

        entityManager.refresh(column);

        return toResponse(column);
    }

    @Override
    public BoardColumnResponse getBoardColumnById(
            UUID columnId,
            UUID userId) {

        validateId(columnId, "Column ID");

        BoardColumn column = columnRepository
            .findById(columnId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Board column not found"
                )
            );

        Project project = findProject(column.getProjectId());

        requireMembership(project.getWorkspaceId(), userId);

        return toResponse(column);
    }

    @Override
    public List<BoardColumnResponse> getBoardColumnsByProjectId(
            UUID projectId,
            UUID userId) {

        Project project = findProject(projectId);

        requireMembership(project.getWorkspaceId(), userId);

        return loadColumns(projectId)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Override
    @Transactional
    public BoardColumnResponse updateBoardColumn(
            UUID columnId,
            UUID userId,
            BoardColumnRequest request) {

        validateRequest(request);
        validateId(columnId, "Column ID");

        Project project = lockProject(request.projectId());

        requireManager(
            requireMembership(project.getWorkspaceId(), userId)
        );

        List<BoardColumn> columns =
            loadColumns(project.getId());

        BoardColumn column =
            findColumnInProject(columns, columnId);

        if (request.position() >= columns.size()) {
            throw new BadRequestException(
                "Column position is outside the board"
            );
        }

        column.setName(request.name().strip());

        columns.remove(column);
        columns.add(request.position(), column);

        persistOrder(columns);

        entityManager.refresh(column);

        return toResponse(column);
    }

    @Override
    @Transactional
    public void deleteBoardColumn(
            UUID projectId,
            UUID columnId,
            UUID userId) {

        validateId(columnId, "Column ID");

        Project project = lockProject(projectId);

        requireManager(
            requireMembership(project.getWorkspaceId(), userId)
        );

        List<BoardColumn> columns =
            loadColumns(projectId);

        BoardColumn column =
            findColumnInProject(columns, columnId);

        if (taskRepository.existsByColumnId(columnId)) {
            throw new BadRequestException(
                "Move or delete the tasks before deleting this column"
            );
        }

        columnRepository.delete(column);
        columnRepository.flush();

        columns.remove(column);

        persistOrder(columns);
    }

    private List<BoardColumn> loadColumns(UUID projectId) {

        return new ArrayList<>(
            columnRepository
                .findAllByProjectIdOrderByPositionAsc(projectId)
        );
    }

    private void persistOrder(List<BoardColumn> columns) {

        int maximum = columns.stream()
            .filter(column -> column.getId() != null)
            .mapToInt(BoardColumn::getPosition)
            .max()
            .orElse(-1);

        long temporaryStart = Math.max(
            (long) maximum + 1,
            columns.size()
        );

        if (temporaryStart + columns.size() - 1
                > Integer.MAX_VALUE) {

            throw new BadRequestException(
                "Column positions exceed the supported range"
            );
        }

        // Phase 1: Move existing columns to unused positions.

        for (int i = 0; i < columns.size(); i++) {

            BoardColumn column = columns.get(i);

            if (column.getId() != null) {
                column.setPosition((int) temporaryStart + i);
            }
        }

        columnRepository.flush();

        // Phase 2: Assign the final sequential positions.

        for (int i = 0; i < columns.size(); i++) {
            columns.get(i).setPosition(i);
        }

        columnRepository.saveAllAndFlush(columns);
    }

    private BoardColumn findColumnInProject(
            List<BoardColumn> columns,
            UUID columnId) {

        return columns.stream()
            .filter(column -> columnId.equals(column.getId()))
            .findFirst()
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Board column not found in this project"
                )
            );
    }

    private Project findProject(UUID projectId) {

        validateId(projectId, "Project ID");

        return projectRepository.findById(projectId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Project not found"
                )
            );
    }

    private Project lockProject(UUID projectId) {

        validateId(projectId, "Project ID");

        return projectRepository.findByIdForUpdate(projectId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Project not found"
                )
            );
    }

    private WorkspaceMember requireMembership(
            UUID workspaceId,
            UUID userId) {

        validateId(userId, "User ID");

        return memberRepository
            .findByWorkspaceIdAndUserId(workspaceId, userId)
            .orElseThrow(() ->
                new ForbiddenOperationException(
                    "You are not a member of this workspace"
                )
            );
    }

    private void requireManager(WorkspaceMember member) {

        if (!"OWNER".equals(member.getRole())
                && !"ADMIN".equals(member.getRole())) {

            throw new ForbiddenOperationException(
                "Only owners and admins can manage columns"
            );
        }
    }

    private void validateRequest(BoardColumnRequest request) {

        if (request == null) {
            throw new BadRequestException(
                "Board column request is required"
            );
        }

        validateId(request.projectId(), "Project ID");

        if (request.name() == null
                || request.name().isBlank()) {

            throw new BadRequestException(
                "Column name is required"
            );
        }

        if (request.position() == null
                || request.position() < 0) {

            throw new BadRequestException(
                "Position must be zero or greater"
            );
        }
    }

    private void validateId(UUID id, String fieldName) {

        if (id == null) {
            throw new BadRequestException(
                fieldName + " is required"
            );
        }
    }

    private BoardColumnResponse toResponse(BoardColumn column) {

        return new BoardColumnResponse(
            column.getId(),
            column.getProjectId(),
            column.getName(),
            column.getPosition(),
            column.getCreatedAt(),
            column.getUpdatedAt()
        );
    }
}
