package com.thenul.backend.service.impl;

import com.thenul.backend.dto.workspace.WorkspaceRequest;
import com.thenul.backend.dto.workspace.WorkspaceResponse;
import com.thenul.backend.entity.Workspace;
import com.thenul.backend.entity.WorkspaceMember;
import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.exception.ForbiddenOperationException;
import com.thenul.backend.exception.ResourceNotFoundException;
import com.thenul.backend.repository.ProfileRepository;
import com.thenul.backend.repository.WorkspaceRepository;
import com.thenul.backend.repository.WorkspaceMemberRepository;
import com.thenul.backend.service.WorkspaceService;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class WorkspaceServiceImpl implements WorkspaceService {

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final ProfileRepository profileRepository;
    private final EntityManager entityManager;

    public WorkspaceServiceImpl(
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository memberRepository,
            ProfileRepository profileRepository,
            EntityManager entityManager) {

        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.profileRepository = profileRepository;
        this.entityManager = entityManager;
    }

    @Override
    @Transactional
    public WorkspaceResponse createWorkspace(
            UUID userId, WorkspaceRequest request) {

        validateRequest(request);
        validateUserId(userId);

        if (!profileRepository.existsById(userId)) {
            throw new ResourceNotFoundException(
                "User profile not found"
            );
        }

        Workspace workspace = new Workspace();
        workspace.setName(request.name().strip());
        workspace.setDescription(request.description());
        workspace.setCreatedBy(userId);

        Workspace savedWorkspace =
            workspaceRepository.saveAndFlush(workspace);

        WorkspaceMember owner = new WorkspaceMember();
        owner.setWorkspaceId(savedWorkspace.getId());
        owner.setUserId(userId);
        owner.setRole("OWNER");

        memberRepository.saveAndFlush(owner);

        entityManager.refresh(savedWorkspace);

        return toResponse(savedWorkspace);
    }

    @Override
    public WorkspaceResponse getWorkspaceById(
            UUID workspaceId, UUID userId) {

        Workspace workspace = findWorkspace(workspaceId);

        requireMembership(workspaceId, userId);

        return toResponse(workspace);
    }

    @Override
    public List<WorkspaceResponse> getWorkspacesByUserId(
            UUID userId) {

        validateUserId(userId);

        return workspaceRepository
            .findAllByMemberUserId(userId)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Override
    @Transactional
    public WorkspaceResponse updateWorkspace(
            UUID workspaceId,
            UUID userId,
            WorkspaceRequest request) {

        validateRequest(request);

        Workspace workspace = findWorkspace(workspaceId);

        WorkspaceMember member =
            requireMembership(workspaceId, userId);

        if (!"OWNER".equals(member.getRole())
                && !"ADMIN".equals(member.getRole())) {

            throw new ForbiddenOperationException(
                "Only owners and admins can update workspaces"
            );
        }

        workspace.setName(request.name().strip());
        workspace.setDescription(request.description());

        Workspace updatedWorkspace =
            workspaceRepository.saveAndFlush(workspace);

        entityManager.refresh(updatedWorkspace);

        return toResponse(updatedWorkspace);
    }

    @Override
    @Transactional
    public void deleteWorkspace(
            UUID workspaceId, UUID userId) {

        Workspace workspace = findWorkspace(workspaceId);

        WorkspaceMember member =
            requireMembership(workspaceId, userId);

        if (!"OWNER".equals(member.getRole())) {
            throw new ForbiddenOperationException(
                "Only owners can delete workspaces"
            );
        }

        workspaceRepository.delete(workspace);
    }

    private Workspace findWorkspace(UUID workspaceId) {

        if (workspaceId == null) {
            throw new BadRequestException(
                "Workspace ID is required"
            );
        }

        return workspaceRepository.findById(workspaceId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Workspace not found"
                )
            );
    }

    private WorkspaceMember requireMembership(
            UUID workspaceId, UUID userId) {

        validateUserId(userId);

        return memberRepository
            .findByWorkspaceIdAndUserId(workspaceId, userId)
            .orElseThrow(() ->
                new ForbiddenOperationException(
                    "You are not a member of this workspace"
                )
            );
    }

    private void validateUserId(UUID userId) {

        if (userId == null) {
            throw new BadRequestException(
                "User ID is required"
            );
        }
    }

    private void validateRequest(WorkspaceRequest request) {

        if (request == null
                || request.name() == null
                || request.name().isBlank()) {

            throw new BadRequestException(
                "Workspace name is required"
            );
        }
    }

    private WorkspaceResponse toResponse(Workspace workspace) {

        return new WorkspaceResponse(
            workspace.getId(),
            workspace.getName(),
            workspace.getDescription(),
            workspace.getCreatedBy(),
            workspace.getCreatedAt(),
            workspace.getUpdatedAt()
        );
    }
}
