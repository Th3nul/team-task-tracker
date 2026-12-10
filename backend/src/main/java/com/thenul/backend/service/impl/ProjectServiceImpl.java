package com.thenul.backend.service.impl;

import com.thenul.backend.dto.project.ProjectRequest;
import com.thenul.backend.dto.project.ProjectResponse;
import com.thenul.backend.entity.Project;
import com.thenul.backend.entity.BoardColumn;
import com.thenul.backend.repository.BoardColumnRepository;
import com.thenul.backend.entity.WorkspaceMember;
import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.exception.ForbiddenOperationException;
import com.thenul.backend.exception.ResourceNotFoundException;
import com.thenul.backend.repository.ProjectRepository;
import com.thenul.backend.repository.WorkspaceRepository;
import com.thenul.backend.repository.WorkspaceMemberRepository;
import com.thenul.backend.service.ProjectService;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProjectServiceImpl implements ProjectService {

    private final ProjectRepository projectRepository;
    private final BoardColumnRepository columnRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final EntityManager entityManager;

    public ProjectServiceImpl(
            ProjectRepository projectRepository,
            BoardColumnRepository columnRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository memberRepository,
            EntityManager entityManager) {

        this.projectRepository = projectRepository;
        this.columnRepository = columnRepository;
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.entityManager = entityManager;
    }

    @Override
    @Transactional
    public ProjectResponse createProject(
            UUID workspaceId,
            UUID userId,
            ProjectRequest request) {

        validateRequest(request);
        requireWorkspace(workspaceId);

        WorkspaceMember member =
            requireMembership(workspaceId, userId);

        requireManager(member);

        Project project = new Project();

        project.setWorkspaceId(workspaceId);
        project.setName(request.name().strip());
        project.setDescription(request.description());
        project.setCreatedBy(userId);

        Project saved =
            projectRepository.saveAndFlush(project);

        createDefaultColumns(saved.getId());

        entityManager.refresh(saved);

        return toResponse(saved);
    }

    @Override
    public ProjectResponse getProjectById(
            UUID projectId,
            UUID userId) {

        Project project = findProject(projectId);

        requireMembership(
            project.getWorkspaceId(),
            userId
        );

        return toResponse(project);
    }

    @Override
    public List<ProjectResponse> getProjectsByWorkspaceId(
            UUID workspaceId,
            UUID userId) {

        requireWorkspace(workspaceId);
        requireMembership(workspaceId, userId);

        return projectRepository
            .findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Override
    @Transactional
    public ProjectResponse updateProject(
            UUID projectId,
            UUID userId,
            ProjectRequest request) {

        validateRequest(request);

        Project project = findProject(projectId);

        WorkspaceMember member = requireMembership(
            project.getWorkspaceId(),
            userId
        );

        requireManager(member);

        project.setName(request.name().strip());
        project.setDescription(request.description());

        Project updated =
            projectRepository.saveAndFlush(project);

        entityManager.refresh(updated);

        return toResponse(updated);
    }

    @Override
    @Transactional
    public void deleteProject(
            UUID projectId,
            UUID userId) {

        Project project = findProject(projectId);

        WorkspaceMember member = requireMembership(
            project.getWorkspaceId(),
            userId
        );

        requireManager(member);

        projectRepository.delete(project);
    }

    private void createDefaultColumns(UUID projectId) {

        List<String> names = List.of(
            "To Do",
            "In Progress",
            "Done"
        );

        List<BoardColumn> columns =
            new java.util.ArrayList<>();

        for (int i = 0; i < names.size(); i++) {

            BoardColumn column = new BoardColumn();

            column.setProjectId(projectId);
            column.setName(names.get(i));
            column.setPosition(i);

            columns.add(column);
        }

        columnRepository.saveAllAndFlush(columns);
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

    private void requireWorkspace(UUID workspaceId) {

        validateId(workspaceId, "Workspace ID");

        if (!workspaceRepository.existsById(workspaceId)) {
            throw new ResourceNotFoundException(
                "Workspace not found"
            );
        }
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
                "Only owners and admins can manage projects"
            );
        }
    }

    private void validateRequest(ProjectRequest request) {

        if (request == null) {
            throw new BadRequestException(
                "Project request is required"
            );
        }

        if (request.name() == null
                || request.name().isBlank()) {

            throw new BadRequestException(
                "Project name is required"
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

    private ProjectResponse toResponse(Project project) {

        return new ProjectResponse(
            project.getId(),
            project.getWorkspaceId(),
            project.getName(),
            project.getDescription(),
            project.getCreatedBy(),
            project.getCreatedAt(),
            project.getUpdatedAt()
        );
    }
}
