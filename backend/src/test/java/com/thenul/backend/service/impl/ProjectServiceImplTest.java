package com.thenul.backend.service.impl;

import com.thenul.backend.dto.project.ProjectRequest;
import com.thenul.backend.dto.project.ProjectResponse;
import com.thenul.backend.entity.Project;
import com.thenul.backend.entity.BoardColumn;
import org.mockito.ArgumentCaptor;
import com.thenul.backend.entity.WorkspaceMember;
import com.thenul.backend.exception.*;
import com.thenul.backend.repository.*;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProjectServiceImplTest {

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private BoardColumnRepository columnRepository;

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository memberRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private ProjectServiceImpl service;

    private UUID workspaceId;
    private UUID projectId;
    private UUID userId;

    @BeforeEach
    void setUp() {
        workspaceId = UUID.randomUUID();
        projectId = UUID.randomUUID();
        userId = UUID.randomUUID();
    }

    private ProjectRequest request() {
        return new ProjectRequest(
            "Team Task Tracker",
            "Project description"
        );
    }

    private Project project() {

        Project project = new Project();

        project.setId(projectId);
        project.setWorkspaceId(workspaceId);
        project.setName("Existing project");
        project.setDescription("Existing description");
        project.setCreatedBy(userId);
        project.setCreatedAt(OffsetDateTime.now());
        project.setUpdatedAt(OffsetDateTime.now());

        return project;
    }

    private void mockWorkspace() {
        when(workspaceRepository.existsById(workspaceId))
            .thenReturn(true);
    }

    private void mockMembership(String role) {

        WorkspaceMember member = new WorkspaceMember();

        member.setId(UUID.randomUUID());
        member.setWorkspaceId(workspaceId);
        member.setUserId(userId);
        member.setRole(role);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.of(member));
    }

    private Project mockProject() {

        Project project = project();

        when(projectRepository.findById(projectId))
            .thenReturn(Optional.of(project));

        return project;
    }

    private void mockSuccessfulCreate() {

        when(projectRepository.saveAndFlush(
            any(Project.class)
        )).thenAnswer(invocation -> {

            Project saved = invocation.getArgument(0);

            saved.setId(projectId);
            saved.setCreatedAt(OffsetDateTime.now());
            saved.setUpdatedAt(OffsetDateTime.now());

            return saved;
        });
    }

    @Test
    void ownerCanCreateProject() {

        mockWorkspace();
        mockMembership("OWNER");
        mockSuccessfulCreate();

        ProjectResponse response = service.createProject(
            workspaceId, userId, request()
        );

        assertEquals(projectId, response.id());
        assertEquals(workspaceId, response.workspaceId());
        assertEquals(userId, response.createdBy());
        assertEquals("Team Task Tracker", response.name());
        assertEquals("Project description", response.description());
        assertNotNull(response.createdAt());
        assertNotNull(response.updatedAt());

        verify(entityManager).refresh(any(Project.class));
    }

    @Test
    void adminCanCreateProject() {

        mockWorkspace();
        mockMembership("ADMIN");
        mockSuccessfulCreate();

        ProjectResponse response = service.createProject(
            workspaceId, userId, request()
        );

        assertEquals(projectId, response.id());
    }

    @Test
    void memberCannotCreateProject() {

        mockWorkspace();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.createProject(
                workspaceId, userId, request()
            )
        );

        verify(projectRepository, never())
            .saveAndFlush(any(Project.class));
    }

    @Test
    void viewerCannotCreateProject() {

        mockWorkspace();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.createProject(
                workspaceId, userId, request()
            )
        );
    }

    @Test
    void nonMemberCannotCreateProject() {

        mockWorkspace();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.createProject(
                workspaceId, userId, request()
            )
        );
    }

    @Test
    void cannotCreateProjectInMissingWorkspace() {

        when(workspaceRepository.existsById(workspaceId))
            .thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () ->
            service.createProject(
                workspaceId, userId, request()
            )
        );
    }

    @Test
    void cannotCreateProjectWithBlankName() {

        assertThrows(BadRequestException.class, () ->
            service.createProject(
                workspaceId,
                userId,
                new ProjectRequest("   ", "Description")
            )
        );
    }

    @Test
    void cannotCreateProjectWithNullName() {

        assertThrows(BadRequestException.class, () ->
            service.createProject(
                workspaceId,
                userId,
                new ProjectRequest(null, "Description")
            )
        );
    }

    @Test
    void cannotCreateProjectWithNullRequest() {

        assertThrows(BadRequestException.class, () ->
            service.createProject(
                workspaceId, userId, null
            )
        );
    }

    @Test
    void cannotCreateProjectWithNullWorkspaceId() {

        assertThrows(BadRequestException.class, () ->
            service.createProject(
                null, userId, request()
            )
        );
    }

    @Test
    void cannotCreateProjectWithNullUserId() {

        mockWorkspace();

        assertThrows(BadRequestException.class, () ->
            service.createProject(
                workspaceId, null, request()
            )
        );
    }

    @Test
    void projectNameIsTrimmed() {

        mockWorkspace();
        mockMembership("OWNER");
        mockSuccessfulCreate();

        ProjectResponse response = service.createProject(
            workspaceId,
            userId,
            new ProjectRequest("  My Project  ", null)
        );

        assertEquals("My Project", response.name());
        assertNull(response.description());
    }

    @Test
    void memberCanViewProject() {

        mockProject();
        mockMembership("MEMBER");

        ProjectResponse response =
            service.getProjectById(projectId, userId);

        assertEquals(projectId, response.id());
    }

    @Test
    void viewerCanViewProject() {

        mockProject();
        mockMembership("VIEWER");

        ProjectResponse response =
            service.getProjectById(projectId, userId);

        assertEquals(projectId, response.id());
    }

    @Test
    void nonMemberCannotViewProject() {

        mockProject();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.getProjectById(projectId, userId)
        );
    }

    @Test
    void cannotViewMissingProject() {

        when(projectRepository.findById(projectId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.getProjectById(projectId, userId)
        );
    }

    @Test
    void cannotViewProjectWithNullId() {

        assertThrows(BadRequestException.class, () ->
            service.getProjectById(null, userId)
        );
    }

    @Test
    void memberCanListWorkspaceProjects() {

        mockWorkspace();
        mockMembership("MEMBER");

        when(projectRepository
            .findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId))
            .thenReturn(List.of(project()));

        List<ProjectResponse> responses =
            service.getProjectsByWorkspaceId(
                workspaceId, userId
            );

        assertEquals(1, responses.size());
        assertEquals(projectId, responses.get(0).id());
    }

    @Test
    void emptyWorkspaceReturnsEmptyProjectList() {

        mockWorkspace();
        mockMembership("OWNER");

        when(projectRepository
            .findAllByWorkspaceIdOrderByCreatedAtDesc(workspaceId))
            .thenReturn(List.of());

        assertTrue(
            service.getProjectsByWorkspaceId(
                workspaceId, userId
            ).isEmpty()
        );
    }

    @Test
    void nonMemberCannotListProjects() {

        mockWorkspace();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.getProjectsByWorkspaceId(
                workspaceId, userId
            )
        );
    }

    @Test
    void ownerCanUpdateProject() {

        Project project = mockProject();
        mockMembership("OWNER");

        when(projectRepository.saveAndFlush(project))
            .thenReturn(project);

        ProjectResponse response = service.updateProject(
            projectId,
            userId,
            new ProjectRequest("Updated project", "New description")
        );

        assertEquals("Updated project", response.name());
        assertEquals("New description", response.description());
        assertEquals(workspaceId, response.workspaceId());
        assertEquals(userId, response.createdBy());

        verify(entityManager).refresh(project);
    }

    @Test
    void adminCanUpdateProject() {

        Project project = mockProject();
        mockMembership("ADMIN");

        when(projectRepository.saveAndFlush(project))
            .thenReturn(project);

        ProjectResponse response = service.updateProject(
            projectId, userId, request()
        );

        assertEquals("Team Task Tracker", response.name());
    }

    @Test
    void memberCannotUpdateProject() {

        mockProject();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateProject(
                projectId, userId, request()
            )
        );

        verify(projectRepository, never())
            .saveAndFlush(any(Project.class));
    }

    @Test
    void viewerCannotUpdateProject() {

        mockProject();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateProject(
                projectId, userId, request()
            )
        );
    }

    @Test
    void cannotUpdateProjectWithBlankName() {

        assertThrows(BadRequestException.class, () ->
            service.updateProject(
                projectId,
                userId,
                new ProjectRequest(" ", null)
            )
        );
    }

    @Test
    void ownerCanDeleteProject() {

        Project project = mockProject();
        mockMembership("OWNER");

        service.deleteProject(projectId, userId);

        verify(projectRepository).delete(project);
    }

    @Test
    void adminCanDeleteProject() {

        Project project = mockProject();
        mockMembership("ADMIN");

        service.deleteProject(projectId, userId);

        verify(projectRepository).delete(project);
    }

    @Test
    void memberCannotDeleteProject() {

        mockProject();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.deleteProject(projectId, userId)
        );

        verify(projectRepository, never())
            .delete(any(Project.class));
    }

    @Test
    void viewerCannotDeleteProject() {

        mockProject();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.deleteProject(projectId, userId)
        );
    }

    @Test
    void cannotDeleteMissingProject() {

        when(projectRepository.findById(projectId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.deleteProject(projectId, userId)
        );
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void projectCreationCreatesDefaultColumns() {

        mockWorkspace();
        mockMembership("OWNER");
        mockSuccessfulCreate();

        service.createProject(
            workspaceId, userId, request()
        );

        ArgumentCaptor<List<BoardColumn>> captor =
            ArgumentCaptor.forClass((Class) List.class);

        verify(columnRepository)
            .saveAllAndFlush(captor.capture());

        List<BoardColumn> columns = captor.getValue();

        assertEquals(3, columns.size());

        assertEquals(
            List.of("To Do", "In Progress", "Done"),
            columns.stream()
                .map(BoardColumn::getName)
                .toList()
        );

        assertEquals(
            List.of(0, 1, 2),
            columns.stream()
                .map(BoardColumn::getPosition)
                .toList()
        );

        assertTrue(columns.stream().allMatch(
            column -> projectId.equals(column.getProjectId())
        ));
    }
}
