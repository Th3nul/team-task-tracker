package com.thenul.backend.service.impl;

import com.thenul.backend.dto.workspacemember.WorkspaceMemberRequest;
import com.thenul.backend.dto.workspacemember.WorkspaceMemberResponse;
import com.thenul.backend.entity.WorkspaceMember;
import com.thenul.backend.entity.WorkspaceRole;
import com.thenul.backend.exception.*;
import com.thenul.backend.repository.*;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WorkspaceMemberServiceImplTest {

    @Mock
    private WorkspaceMemberRepository memberRepository;

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private ProfileRepository profileRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private WorkspaceMemberServiceImpl service;

    private UUID workspaceId;
    private UUID actorId;
    private UUID targetId;

    @BeforeEach
    void setUp() {
        workspaceId = UUID.randomUUID();
        actorId = UUID.randomUUID();
        targetId = UUID.randomUUID();
    }

    private WorkspaceMember member(UUID userId, String role) {
        WorkspaceMember member = new WorkspaceMember();
        member.setId(UUID.randomUUID());
        member.setWorkspaceId(workspaceId);
        member.setUserId(userId);
        member.setRole(role);
        member.setJoinedAt(OffsetDateTime.now());
        return member;
    }

    private void mockActor(String role) {
        when(workspaceRepository.existsById(workspaceId))
            .thenReturn(true);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, actorId
        )).thenReturn(Optional.of(member(actorId, role)));
    }

    private WorkspaceMember mockTarget(String role) {
        WorkspaceMember target = member(targetId, role);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, targetId
        )).thenReturn(Optional.of(target));

        return target;
    }

    private WorkspaceMemberRequest request(WorkspaceRole role) {
        return new WorkspaceMemberRequest(targetId, role);
    }

    private void mockSuccessfulAdd() {
        when(profileRepository.existsById(targetId))
            .thenReturn(true);

        when(memberRepository.saveAndFlush(
            any(WorkspaceMember.class)
        )).thenAnswer(invocation -> {
            WorkspaceMember saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            saved.setJoinedAt(OffsetDateTime.now());
            return saved;
        });
    }

    @Test
    void ownerCanAddMember() {
        mockActor("OWNER");
        mockSuccessfulAdd();

        WorkspaceMemberResponse response = service.addMember(
            workspaceId, actorId, request(WorkspaceRole.MEMBER)
        );

        assertEquals(targetId, response.userId());
        assertEquals(workspaceId, response.workspaceId());
        assertEquals("MEMBER", response.role());
        assertNotNull(response.id());
        assertNotNull(response.joinedAt());

        verify(entityManager).refresh(any(WorkspaceMember.class));
    }

    @Test
    void ownerCanAddAdmin() {
        mockActor("OWNER");
        mockSuccessfulAdd();

        WorkspaceMemberResponse response = service.addMember(
            workspaceId, actorId, request(WorkspaceRole.ADMIN)
        );

        assertEquals("ADMIN", response.role());
    }

    @Test
    void adminCanAddViewer() {
        mockActor("ADMIN");
        mockSuccessfulAdd();

        WorkspaceMemberResponse response = service.addMember(
            workspaceId, actorId, request(WorkspaceRole.VIEWER)
        );

        assertEquals("VIEWER", response.role());
    }

    @Test
    void adminCannotAddAdmin() {
        mockActor("ADMIN");

        assertThrows(ForbiddenOperationException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.ADMIN)
            )
        );

        verify(memberRepository, never())
            .saveAndFlush(any(WorkspaceMember.class));
    }

    @Test
    void memberCannotAddMembers() {
        mockActor("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.MEMBER)
            )
        );
    }

    @Test
    void viewerCannotAddMembers() {
        mockActor("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.MEMBER)
            )
        );
    }

    @Test
    void cannotAssignOwnerDirectly() {
        mockActor("OWNER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.OWNER)
            )
        );
    }

    @Test
    void cannotAddDuplicateMember() {
        mockActor("OWNER");

        when(profileRepository.existsById(targetId))
            .thenReturn(true);

        when(memberRepository.existsByWorkspaceIdAndUserId(
            workspaceId, targetId
        )).thenReturn(true);

        assertThrows(DuplicateResourceException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.MEMBER)
            )
        );

        verify(memberRepository, never())
            .saveAndFlush(any(WorkspaceMember.class));
    }

    @Test
    void cannotAddMissingProfile() {
        mockActor("OWNER");

        when(profileRepository.existsById(targetId))
            .thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.MEMBER)
            )
        );
    }

    @Test
    void cannotAddToMissingWorkspace() {
        when(workspaceRepository.existsById(workspaceId))
            .thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () ->
            service.addMember(
                workspaceId, actorId, request(WorkspaceRole.MEMBER)
            )
        );
    }

    @Test
    void cannotAddNullRequest() {
        assertThrows(BadRequestException.class, () ->
            service.addMember(workspaceId, actorId, null)
        );
    }

    @Test
    void cannotAddNullUserId() {
        assertThrows(BadRequestException.class, () ->
            service.addMember(
                workspaceId,
                actorId,
                new WorkspaceMemberRequest(null, WorkspaceRole.MEMBER)
            )
        );
    }

    @Test
    void cannotAddNullRole() {
        assertThrows(BadRequestException.class, () ->
            service.addMember(workspaceId, actorId, request(null))
        );
    }

    @Test
    void memberCanViewAnotherMember() {
        mockActor("MEMBER");
        mockTarget("VIEWER");

        WorkspaceMemberResponse response = service.getMember(
            workspaceId, targetId, actorId
        );

        assertEquals(targetId, response.userId());
        assertEquals("VIEWER", response.role());
    }

    @Test
    void viewerCanListMembers() {
        mockActor("VIEWER");

        when(memberRepository
            .findAllByWorkspaceIdOrderByJoinedAtAsc(workspaceId))
            .thenReturn(List.of(
                member(actorId, "VIEWER"),
                member(targetId, "OWNER")
            ));

        List<WorkspaceMemberResponse> responses =
            service.getWorkspaceMembers(workspaceId, actorId);

        assertEquals(2, responses.size());
    }

    @Test
    void nonMemberCannotListMembers() {
        when(workspaceRepository.existsById(workspaceId))
            .thenReturn(true);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, actorId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.getWorkspaceMembers(workspaceId, actorId)
        );
    }

    @Test
    void ownerCanPromoteMemberToAdmin() {
        mockActor("OWNER");
        WorkspaceMember target = mockTarget("MEMBER");

        when(memberRepository.saveAndFlush(target))
            .thenReturn(target);

        WorkspaceMemberResponse response = service.updateMemberRole(
            workspaceId, targetId, actorId, WorkspaceRole.ADMIN
        );

        assertEquals("ADMIN", response.role());
    }

    @Test
    void adminCanChangeViewerToMember() {
        mockActor("ADMIN");
        WorkspaceMember target = mockTarget("VIEWER");

        when(memberRepository.saveAndFlush(target))
            .thenReturn(target);

        WorkspaceMemberResponse response = service.updateMemberRole(
            workspaceId, targetId, actorId, WorkspaceRole.MEMBER
        );

        assertEquals("MEMBER", response.role());
    }

    @Test
    void adminCannotPromoteMemberToAdmin() {
        mockActor("ADMIN");
        mockTarget("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateMemberRole(
                workspaceId, targetId, actorId, WorkspaceRole.ADMIN
            )
        );
    }

    @Test
    void adminCannotModifyAnotherAdmin() {
        mockActor("ADMIN");
        mockTarget("ADMIN");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateMemberRole(
                workspaceId, targetId, actorId, WorkspaceRole.MEMBER
            )
        );
    }

    @Test
    void ownerCannotBeDemoted() {
        mockActor("OWNER");
        mockTarget("OWNER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateMemberRole(
                workspaceId, targetId, actorId, WorkspaceRole.MEMBER
            )
        );
    }

    @Test
    void memberCannotChangeRoles() {
        mockActor("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateMemberRole(
                workspaceId, targetId, actorId, WorkspaceRole.ADMIN
            )
        );
    }

    @Test
    void ownerCanRemoveAdmin() {
        mockActor("OWNER");
        WorkspaceMember target = mockTarget("ADMIN");

        service.removeMember(workspaceId, targetId, actorId);

        verify(memberRepository).delete(target);
    }

    @Test
    void adminCanRemoveMember() {
        mockActor("ADMIN");
        WorkspaceMember target = mockTarget("MEMBER");

        service.removeMember(workspaceId, targetId, actorId);

        verify(memberRepository).delete(target);
    }

    @Test
    void adminCannotRemoveAdmin() {
        mockActor("ADMIN");
        mockTarget("ADMIN");

        assertThrows(ForbiddenOperationException.class, () ->
            service.removeMember(workspaceId, targetId, actorId)
        );

        verify(memberRepository, never())
            .delete(any(WorkspaceMember.class));
    }

    @Test
    void ownerCannotBeRemoved() {
        mockActor("OWNER");
        mockTarget("OWNER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.removeMember(workspaceId, targetId, actorId)
        );

        verify(memberRepository, never())
            .delete(any(WorkspaceMember.class));
    }

    @Test
    void memberCannotRemoveMembers() {
        mockActor("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.removeMember(workspaceId, targetId, actorId)
        );
    }

    @Test
    void cannotRemoveMissingMember() {
        mockActor("OWNER");

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, targetId
        )).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.removeMember(workspaceId, targetId, actorId)
        );
    }


    @Test
    void ownerCanAddRegisteredUserByEmail() {
        mockActor("OWNER");
        mockSuccessfulAdd();

        when(profileRepository.findUserIdByEmail("member@example.com"))
            .thenReturn(Optional.of(targetId));

        WorkspaceMemberResponse response = service.addMemberByEmail(
            workspaceId, actorId,
            "member@example.com", WorkspaceRole.MEMBER
        );

        assertEquals(targetId, response.userId());
        assertEquals("MEMBER", response.role());
    }

    @Test
    void adminCanAddViewerByEmail() {
        mockActor("ADMIN");
        mockSuccessfulAdd();

        when(profileRepository.findUserIdByEmail("viewer@example.com"))
            .thenReturn(Optional.of(targetId));

        WorkspaceMemberResponse response = service.addMemberByEmail(
            workspaceId, actorId,
            "viewer@example.com", WorkspaceRole.VIEWER
        );

        assertEquals(targetId, response.userId());
        assertEquals("VIEWER", response.role());
    }

    @Test
    void unknownEmailRejected() {
        mockActor("OWNER");

        when(profileRepository.findUserIdByEmail("unknown@example.com"))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
            () -> service.addMemberByEmail(
                workspaceId, actorId,
                "unknown@example.com", WorkspaceRole.MEMBER
            ));

        verify(memberRepository, never())
            .saveAndFlush(any(WorkspaceMember.class));
    }

    @Test
    void memberCannotLookupUserByEmail() {
        mockActor("MEMBER");

        assertThrows(ForbiddenOperationException.class,
            () -> service.addMemberByEmail(
                workspaceId, actorId,
                "target@example.com", WorkspaceRole.MEMBER
            ));

        verifyNoInteractions(profileRepository);
    }

    @Test
    void viewerCannotLookupUserByEmail() {
        mockActor("VIEWER");

        assertThrows(ForbiddenOperationException.class,
            () -> service.addMemberByEmail(
                workspaceId, actorId,
                "target@example.com", WorkspaceRole.MEMBER
            ));

        verifyNoInteractions(profileRepository);
    }

    @Test
    void adminCannotCreateAnotherAdminByEmail() {
        mockActor("ADMIN");

        assertThrows(ForbiddenOperationException.class,
            () -> service.addMemberByEmail(
                workspaceId, actorId,
                "target@example.com", WorkspaceRole.ADMIN
            ));

        verifyNoInteractions(profileRepository);
    }

    @Test
    void duplicateEmailMembershipRejected() {
        mockActor("OWNER");

        when(profileRepository.findUserIdByEmail("target@example.com"))
            .thenReturn(Optional.of(targetId));

        when(profileRepository.existsById(targetId))
            .thenReturn(true);

        when(memberRepository.existsByWorkspaceIdAndUserId(
            workspaceId, targetId
        )).thenReturn(true);

        assertThrows(DuplicateResourceException.class,
            () -> service.addMemberByEmail(
                workspaceId, actorId,
                "target@example.com", WorkspaceRole.MEMBER
            ));

        verify(memberRepository, never())
            .saveAndFlush(any(WorkspaceMember.class));
    }



    @Test
    void bulkLookupReturnsCorrectProfileNamesInMembershipOrder() {
        mockActor("OWNER");

        when(memberRepository
            .findAllByWorkspaceIdOrderByJoinedAtAsc(workspaceId))
            .thenReturn(List.of(
                member(actorId, "OWNER"),
                member(targetId, "MEMBER")
            ));

        var ownerProfile =
            new com.thenul.backend.entity.Profile();

        ownerProfile.setId(actorId);
        ownerProfile.setFullName("Test Owner");

        var memberProfile =
            new com.thenul.backend.entity.Profile();

        memberProfile.setId(targetId);
        memberProfile.setFullName("Test Member");

        when(profileRepository.findAllById(
            List.of(actorId, targetId)
        )).thenReturn(List.of(memberProfile, ownerProfile));

        var responses =
            service.getWorkspaceMembers(workspaceId, actorId);

        assertEquals(2, responses.size());
        assertEquals(actorId, responses.get(0).userId());
        assertEquals("Test Owner", responses.get(0).fullName());
        assertEquals(targetId, responses.get(1).userId());
        assertEquals("Test Member", responses.get(1).fullName());

        verify(profileRepository)
            .findAllById(List.of(actorId, targetId));

        verify(profileRepository, never()).findById(any());
    }

    @Test
    void bulkLookupHandlesMissingProfile() {
        mockActor("OWNER");

        when(memberRepository
            .findAllByWorkspaceIdOrderByJoinedAtAsc(workspaceId))
            .thenReturn(List.of(
                member(actorId, "OWNER"),
                member(targetId, "MEMBER")
            ));

        var ownerProfile =
            new com.thenul.backend.entity.Profile();

        ownerProfile.setId(actorId);
        ownerProfile.setFullName("Test Owner");

        when(profileRepository.findAllById(
            List.of(actorId, targetId)
        )).thenReturn(List.of(ownerProfile));

        var responses =
            service.getWorkspaceMembers(workspaceId, actorId);

        assertEquals(2, responses.size());
        assertEquals("Test Owner", responses.get(0).fullName());

        org.junit.jupiter.api.Assertions.assertNull(
            responses.get(1).fullName()
        );

        verify(profileRepository, never()).findById(any());
    }

    @Test
    void emptyMembershipListSkipsProfileLookup() {
        mockActor("OWNER");

        when(memberRepository
            .findAllByWorkspaceIdOrderByJoinedAtAsc(workspaceId))
            .thenReturn(List.of());

        var responses =
            service.getWorkspaceMembers(workspaceId, actorId);

        assertEquals(0, responses.size());

        verify(profileRepository, never()).findAllById(any());
        verify(profileRepository, never()).findById(any());
    }

    @Test
    void unauthorizedMembershipListSkipsProfileLookup() {
        when(workspaceRepository.existsById(workspaceId))
            .thenReturn(true);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, actorId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.getWorkspaceMembers(workspaceId, actorId)
        );

        verify(profileRepository, never()).findAllById(any());
        verify(profileRepository, never()).findById(any());
    }

}
