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

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WorkspaceServiceImplTest {

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository memberRepository;

    @Mock
    private ProfileRepository profileRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private WorkspaceServiceImpl workspaceService;

    private UUID workspaceId;
    private UUID userId;
    private Workspace workspace;
    private WorkspaceRequest request;

    @BeforeEach
    void setUp() {

        workspaceId = UUID.randomUUID();
        userId = UUID.randomUUID();

        workspace = new Workspace();
        workspace.setId(workspaceId);
        workspace.setName("Development Team");
        workspace.setDescription("Team workspace");
        workspace.setCreatedBy(userId);
        workspace.setCreatedAt(OffsetDateTime.now());
        workspace.setUpdatedAt(OffsetDateTime.now());

        request = new WorkspaceRequest(
            "Updated Workspace",
            "Updated description"
        );
    }

    private void mockMembership(String role) {

        WorkspaceMember member = new WorkspaceMember();
        member.setWorkspaceId(workspaceId);
        member.setUserId(userId);
        member.setRole(role);

        when(workspaceRepository.findById(workspaceId))
            .thenReturn(Optional.of(workspace));

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.of(member));
    }

    @Test
    void createWorkspaceShouldCreateOwnerMembership() {

        when(profileRepository.existsById(userId))
            .thenReturn(true);

        when(workspaceRepository.saveAndFlush(any(Workspace.class)))
            .thenAnswer(invocation -> {

                Workspace saved = invocation.getArgument(0);
                saved.setId(workspaceId);
                return saved;
            });

        WorkspaceResponse response =
            workspaceService.createWorkspace(userId, request);

        assertEquals(workspaceId, response.id());
        assertEquals(request.name(), response.name());
        assertEquals(request.description(), response.description());
        assertEquals(userId, response.createdBy());

        ArgumentCaptor<WorkspaceMember> captor =
            ArgumentCaptor.forClass(WorkspaceMember.class);

        verify(memberRepository).saveAndFlush(captor.capture());

        WorkspaceMember owner = captor.getValue();

        assertEquals("OWNER", owner.getRole());
        assertEquals(userId, owner.getUserId());
        assertEquals(workspaceId, owner.getWorkspaceId());

        verify(entityManager).refresh(any(Workspace.class));
    }

    @Test
    void createWorkspaceShouldRejectMissingProfile() {

        when(profileRepository.existsById(userId))
            .thenReturn(false);

        assertThrows(
            ResourceNotFoundException.class,
            () -> workspaceService.createWorkspace(userId, request)
        );

        verifyNoInteractions(workspaceRepository, memberRepository);
    }

    @Test
    void createWorkspaceShouldRejectBlankName() {

        WorkspaceRequest invalidRequest =
            new WorkspaceRequest("   ", null);

        assertThrows(
            BadRequestException.class,
            () -> workspaceService.createWorkspace(
                userId, invalidRequest
            )
        );

        verifyNoInteractions(workspaceRepository, memberRepository);
    }

    @Test
    void createWorkspaceShouldRejectNullRequest() {

        assertThrows(
            BadRequestException.class,
            () -> workspaceService.createWorkspace(userId, null)
        );
    }

    @Test
    void createWorkspaceShouldRejectNullUserId() {

        assertThrows(
            BadRequestException.class,
            () -> workspaceService.createWorkspace(null, request)
        );
    }

    @Test
    void getWorkspaceShouldAllowMember() {

        mockMembership("MEMBER");

        WorkspaceResponse response =
            workspaceService.getWorkspaceById(workspaceId, userId);

        assertEquals(workspaceId, response.id());
        assertEquals(workspace.getName(), response.name());
    }

    @Test
    void getWorkspaceShouldRejectNonMember() {

        when(workspaceRepository.findById(workspaceId))
            .thenReturn(Optional.of(workspace));

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(
            ForbiddenOperationException.class,
            () -> workspaceService.getWorkspaceById(
                workspaceId, userId
            )
        );
    }

    @Test
    void getWorkspaceShouldRejectMissingWorkspace() {

        when(workspaceRepository.findById(workspaceId))
            .thenReturn(Optional.empty());

        assertThrows(
            ResourceNotFoundException.class,
            () -> workspaceService.getWorkspaceById(
                workspaceId, userId
            )
        );
    }

    @Test
    void getWorkspacesShouldReturnUserWorkspaces() {

        when(workspaceRepository.findAllByMemberUserId(userId))
            .thenReturn(List.of(workspace));

        List<WorkspaceResponse> responses =
            workspaceService.getWorkspacesByUserId(userId);

        assertEquals(1, responses.size());
        assertEquals(workspaceId, responses.get(0).id());

        verify(workspaceRepository)
            .findAllByMemberUserId(userId);
    }

    @Test
    void updateWorkspaceShouldAllowOwner() {

        mockMembership("OWNER");

        when(workspaceRepository.saveAndFlush(workspace))
            .thenReturn(workspace);

        WorkspaceResponse response =
            workspaceService.updateWorkspace(
                workspaceId, userId, request
            );

        assertEquals(request.name(), response.name());
        assertEquals(request.description(), response.description());

        verify(entityManager).refresh(workspace);
    }

    @Test
    void updateWorkspaceShouldAllowAdmin() {

        mockMembership("ADMIN");

        when(workspaceRepository.saveAndFlush(workspace))
            .thenReturn(workspace);

        WorkspaceResponse response =
            workspaceService.updateWorkspace(
                workspaceId, userId, request
            );

        assertEquals(request.name(), response.name());
    }

    @Test
    void updateWorkspaceShouldRejectMember() {

        mockMembership("MEMBER");

        assertThrows(
            ForbiddenOperationException.class,
            () -> workspaceService.updateWorkspace(
                workspaceId, userId, request
            )
        );

        verify(workspaceRepository, never())
            .saveAndFlush(any(Workspace.class));
    }

    @Test
    void updateWorkspaceShouldRejectViewer() {

        mockMembership("VIEWER");

        assertThrows(
            ForbiddenOperationException.class,
            () -> workspaceService.updateWorkspace(
                workspaceId, userId, request
            )
        );

        verify(workspaceRepository, never())
            .saveAndFlush(any(Workspace.class));
    }

    @Test
    void deleteWorkspaceShouldAllowOwner() {

        mockMembership("OWNER");

        workspaceService.deleteWorkspace(workspaceId, userId);

        verify(workspaceRepository).delete(workspace);
    }

    @Test
    void deleteWorkspaceShouldRejectAdmin() {

        mockMembership("ADMIN");

        assertThrows(
            ForbiddenOperationException.class,
            () -> workspaceService.deleteWorkspace(
                workspaceId, userId
            )
        );

        verify(workspaceRepository, never())
            .delete(any(Workspace.class));
    }

    @Test
    void deleteWorkspaceShouldRejectMember() {

        mockMembership("MEMBER");

        assertThrows(
            ForbiddenOperationException.class,
            () -> workspaceService.deleteWorkspace(
                workspaceId, userId
            )
        );

        verify(workspaceRepository, never())
            .delete(any(Workspace.class));
    }

    @Test
    void deleteWorkspaceShouldRejectViewer() {

        mockMembership("VIEWER");

        assertThrows(
            ForbiddenOperationException.class,
            () -> workspaceService.deleteWorkspace(
                workspaceId, userId
            )
        );

        verify(workspaceRepository, never())
            .delete(any(Workspace.class));
    }
}
