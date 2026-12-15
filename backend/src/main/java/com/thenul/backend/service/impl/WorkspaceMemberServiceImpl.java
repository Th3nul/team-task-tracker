package com.thenul.backend.service.impl;

import com.thenul.backend.dto.workspacemember.WorkspaceMemberRequest;
import com.thenul.backend.dto.workspacemember.WorkspaceMemberResponse;
import com.thenul.backend.entity.WorkspaceMember;
import com.thenul.backend.entity.WorkspaceRole;
import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.exception.DuplicateResourceException;
import com.thenul.backend.exception.ForbiddenOperationException;
import com.thenul.backend.exception.ResourceNotFoundException;
import com.thenul.backend.repository.ProfileRepository;
import com.thenul.backend.repository.WorkspaceRepository;
import com.thenul.backend.repository.WorkspaceMemberRepository;
import com.thenul.backend.service.WorkspaceMemberService;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class WorkspaceMemberServiceImpl
        implements WorkspaceMemberService {

    private final WorkspaceMemberRepository memberRepository;
    private final WorkspaceRepository workspaceRepository;
    private final ProfileRepository profileRepository;
    private final EntityManager entityManager;

    public WorkspaceMemberServiceImpl(
            WorkspaceMemberRepository memberRepository,
            WorkspaceRepository workspaceRepository,
            ProfileRepository profileRepository,
            EntityManager entityManager) {

        this.memberRepository = memberRepository;
        this.workspaceRepository = workspaceRepository;
        this.profileRepository = profileRepository;
        this.entityManager = entityManager;
    }

    @Override
    @Transactional
    public WorkspaceMemberResponse addMember(
            UUID workspaceId,
            UUID actingUserId,
            WorkspaceMemberRequest request) {

        if (request == null) {
            throw new BadRequestException(
                "Membership request is required"
            );
        }

        validateId(request.userId(), "User ID");
        validateRole(request.role());

        requireWorkspace(workspaceId);

        WorkspaceMember actor =
            requireMembership(workspaceId, actingUserId);

        requireManager(actor);

        validateAssignableRole(actor, request.role());

        if (!profileRepository.existsById(request.userId())) {
            throw new ResourceNotFoundException(
                "User profile not found"
            );
        }

        if (memberRepository.existsByWorkspaceIdAndUserId(
                workspaceId, request.userId())) {

            throw new DuplicateResourceException(
                "User is already a member of this workspace"
            );
        }

        WorkspaceMember member = new WorkspaceMember();
        member.setWorkspaceId(workspaceId);
        member.setUserId(request.userId());
        member.setRole(request.role().name());

        WorkspaceMember saved =
            memberRepository.saveAndFlush(member);

        entityManager.refresh(saved);

        return toResponse(saved);
    }

    @Override
    public WorkspaceMemberResponse getMember(
            UUID workspaceId,
            UUID memberUserId,
            UUID actingUserId) {

        requireWorkspace(workspaceId);
        requireMembership(workspaceId, actingUserId);

        return toResponse(
            findMember(workspaceId, memberUserId)
        );
    }

    @Override
    public List<WorkspaceMemberResponse> getWorkspaceMembers(
            UUID workspaceId,
            UUID actingUserId) {

        requireWorkspace(workspaceId);
        requireMembership(workspaceId, actingUserId);

        List<WorkspaceMember> members = memberRepository
            .findAllByWorkspaceIdOrderByJoinedAtAsc(workspaceId);

        if (members.isEmpty()) {
            return List.of();
        }

        List<UUID> userIds = members.stream()
            .map(WorkspaceMember::getUserId)
            .distinct()
            .toList();

        java.util.Map<UUID, String> profileNames =
            new java.util.HashMap<>();

        profileRepository.findAllById(userIds)
            .forEach(profile -> profileNames.put(
                profile.getId(),
                profile.getFullName()
            ));

        return members.stream()
            .map(member -> new WorkspaceMemberResponse(
                member.getId(),
                member.getWorkspaceId(),
                member.getUserId(),
                member.getRole(),
                member.getJoinedAt(),
                profileNames.get(member.getUserId())
            ))
            .toList();
    }

    @Override
    @Transactional
    public WorkspaceMemberResponse updateMemberRole(
            UUID workspaceId,
            UUID memberUserId,
            UUID actingUserId,
            WorkspaceRole newRole) {

        validateRole(newRole);
        requireWorkspace(workspaceId);

        WorkspaceMember actor =
            requireMembership(workspaceId, actingUserId);

        requireManager(actor);

        WorkspaceMember target =
            findMember(workspaceId, memberUserId);

        validateManageableMember(actor, target);
        validateAssignableRole(actor, newRole);

        target.setRole(newRole.name());

        WorkspaceMember updated =
            memberRepository.saveAndFlush(target);

        return toResponse(updated);
    }

    @Override
    @Transactional
    public void removeMember(
            UUID workspaceId,
            UUID memberUserId,
            UUID actingUserId) {

        requireWorkspace(workspaceId);

        WorkspaceMember actor =
            requireMembership(workspaceId, actingUserId);

        requireManager(actor);

        WorkspaceMember target =
            findMember(workspaceId, memberUserId);

        validateManageableMember(actor, target);

        memberRepository.delete(target);
    }

    @Override
    @Transactional
    public WorkspaceMemberResponse addMemberByEmail(
            UUID workspaceId,
            UUID actingUserId,
            String email,
            WorkspaceRole role) {

        validateRole(role);
        requireWorkspace(workspaceId);

        WorkspaceMember actor =
            requireMembership(workspaceId, actingUserId);

        requireManager(actor);
        validateAssignableRole(actor, role);

        if (email == null || email.isBlank()
                || email.strip().length() > 254) {
            throw new BadRequestException(
                "A valid email is required"
            );
        }

        UUID targetUserId = profileRepository
            .findUserIdByEmail(email.strip())
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Registered user not found"
                )
            );

        return addMember(
            workspaceId,
            actingUserId,
            new WorkspaceMemberRequest(targetUserId, role)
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

        validateId(userId, "Acting user ID");

        return memberRepository
            .findByWorkspaceIdAndUserId(workspaceId, userId)
            .orElseThrow(() ->
                new ForbiddenOperationException(
                    "You are not a member of this workspace"
                )
            );
    }

    private WorkspaceMember findMember(
            UUID workspaceId,
            UUID userId) {

        validateId(userId, "Member user ID");

        return memberRepository
            .findByWorkspaceIdAndUserId(workspaceId, userId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Workspace member not found"
                )
            );
    }

    private void requireManager(WorkspaceMember actor) {

        if (!"OWNER".equals(actor.getRole())
                && !"ADMIN".equals(actor.getRole())) {

            throw new ForbiddenOperationException(
                "Only owners and admins can manage members"
            );
        }
    }

    private void validateAssignableRole(
            WorkspaceMember actor,
            WorkspaceRole role) {

        if (role == WorkspaceRole.OWNER) {
            throw new ForbiddenOperationException(
                "Owner role cannot be assigned directly"
            );
        }

        if (role == WorkspaceRole.ADMIN
                && !"OWNER".equals(actor.getRole())) {

            throw new ForbiddenOperationException(
                "Only owners can assign the admin role"
            );
        }
    }

    private void validateManageableMember(
            WorkspaceMember actor,
            WorkspaceMember target) {

        if ("OWNER".equals(target.getRole())) {
            throw new ForbiddenOperationException(
                "Workspace owner cannot be modified or removed"
            );
        }

        if ("ADMIN".equals(target.getRole())
                && !"OWNER".equals(actor.getRole())) {

            throw new ForbiddenOperationException(
                "Only owners can manage admins"
            );
        }
    }

    private void validateRole(WorkspaceRole role) {

        if (role == null) {
            throw new BadRequestException(
                "Workspace role is required"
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

    private WorkspaceMemberResponse toResponse(
            WorkspaceMember member) {

        return new WorkspaceMemberResponse(
            member.getId(),
            member.getWorkspaceId(),
            member.getUserId(),
            member.getRole(),
            member.getJoinedAt(),
            profileRepository.findById(member.getUserId())
                .map(profile -> profile.getFullName())
                .orElse(null)
        );
    }
}
