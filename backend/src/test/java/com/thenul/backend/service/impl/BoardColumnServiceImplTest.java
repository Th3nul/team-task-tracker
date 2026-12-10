package com.thenul.backend.service.impl;

import com.thenul.backend.dto.boardcolumn.*;
import com.thenul.backend.entity.*;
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

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BoardColumnServiceImplTest {

    @Mock
    private BoardColumnRepository columnRepository;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private WorkspaceMemberRepository memberRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private BoardColumnServiceImpl service;

    private UUID projectId;
    private UUID workspaceId;
    private UUID userId;
    private UUID columnId;

    @BeforeEach
    void setUp() {

        projectId = UUID.randomUUID();
        workspaceId = UUID.randomUUID();
        userId = UUID.randomUUID();
        columnId = UUID.randomUUID();
    }

    private Project project() {

        Project project = new Project();

        project.setId(projectId);
        project.setWorkspaceId(workspaceId);

        return project;
    }

    private BoardColumn column(
            UUID id,
            String name,
            int position) {

        BoardColumn column = new BoardColumn();

        column.setId(id);
        column.setProjectId(projectId);
        column.setName(name);
        column.setPosition(position);

        return column;
    }

    private BoardColumnRequest request(int position) {

        return new BoardColumnRequest(
            projectId,
            "Review",
            position
        );
    }

    private void mockLockedProject() {

        when(projectRepository.findByIdForUpdate(projectId))
            .thenReturn(Optional.of(project()));
    }

    private void mockProject() {

        when(projectRepository.findById(projectId))
            .thenReturn(Optional.of(project()));
    }

    private void mockMembership(String role) {

        WorkspaceMember member = new WorkspaceMember();

        member.setWorkspaceId(workspaceId);
        member.setUserId(userId);
        member.setRole(role);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.of(member));
    }

    private void mockColumns(BoardColumn... columns) {

        when(columnRepository
            .findAllByProjectIdOrderByPositionAsc(projectId))
            .thenReturn(List.of(columns));
    }

    private void mockSave() {

        when(columnRepository.saveAllAndFlush(anyList()))
            .thenAnswer(invocation -> {

                List<BoardColumn> columns =
                    invocation.getArgument(0);

                for (BoardColumn column : columns) {

                    if (column.getId() == null) {
                        column.setId(UUID.randomUUID());
                    }
                }

                return columns;
            });
    }

    @Test
    void ownerCanCreateColumn() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumns();
        mockSave();

        BoardColumnResponse response =
            service.createBoardColumn(userId, request(0));

        assertNotNull(response.id());
        assertEquals("Review", response.name());
        assertEquals(0, response.position());
        assertEquals(projectId, response.projectId());
    }

    @Test
    void adminCanCreateColumn() {

        mockLockedProject();
        mockMembership("ADMIN");
        mockColumns();
        mockSave();

        assertNotNull(
            service.createBoardColumn(userId, request(0)).id()
        );
    }

    @Test
    void memberCannotCreateColumn() {

        mockLockedProject();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.createBoardColumn(userId, request(0))
        );
    }

    @Test
    void viewerCannotCreateColumn() {

        mockLockedProject();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.createBoardColumn(userId, request(0))
        );
    }

    @Test
    void nonMemberCannotCreateColumn() {

        mockLockedProject();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.createBoardColumn(userId, request(0))
        );
    }

    @Test
    void cannotCreateColumnInMissingProject() {

        when(projectRepository.findByIdForUpdate(projectId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.createBoardColumn(userId, request(0))
        );
    }

    @Test
    void cannotCreateColumnWithNullRequest() {

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(userId, null)
        );
    }

    @Test
    void cannotCreateColumnWithBlankName() {

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(
                userId,
                new BoardColumnRequest(projectId, " ", 0)
            )
        );
    }

    @Test
    void cannotCreateColumnWithNullName() {

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(
                userId,
                new BoardColumnRequest(projectId, null, 0)
            )
        );
    }

    @Test
    void cannotCreateColumnWithNullPosition() {

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(
                userId,
                new BoardColumnRequest(projectId, "Review", null)
            )
        );
    }

    @Test
    void cannotCreateColumnWithNegativePosition() {

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(userId, request(-1))
        );
    }

    @Test
    void cannotCreateColumnOutsideBoard() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumns();

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(userId, request(5))
        );
    }

    @Test
    void cannotCreateColumnWithNullProjectId() {

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(
                userId,
                new BoardColumnRequest(null, "Review", 0)
            )
        );
    }

    @Test
    void cannotCreateColumnWithNullUserId() {

        mockLockedProject();

        assertThrows(BadRequestException.class, () ->
            service.createBoardColumn(null, request(0))
        );
    }

    @Test
    void insertionShiftsExistingColumns() {

        mockLockedProject();
        mockMembership("OWNER");

        BoardColumn first =
            column(columnId, "To Do", 0);

        BoardColumn second =
            column(UUID.randomUUID(), "Done", 1);

        mockColumns(first, second);
        mockSave();

        BoardColumnResponse response =
            service.createBoardColumn(userId, request(1));

        assertEquals(0, first.getPosition());
        assertEquals(1, response.position());
        assertEquals(2, second.getPosition());
    }

    @Test
    void memberCanViewColumn() {

        BoardColumn column =
            column(columnId, "To Do", 0);

        when(columnRepository.findById(columnId))
            .thenReturn(Optional.of(column));

        mockProject();
        mockMembership("MEMBER");

        assertEquals(
            columnId,
            service.getBoardColumnById(columnId, userId).id()
        );
    }

    @Test
    void viewerCanListColumns() {

        mockProject();
        mockMembership("VIEWER");

        mockColumns(
            column(columnId, "To Do", 0),
            column(UUID.randomUUID(), "Done", 1)
        );

        List<BoardColumnResponse> result =
            service.getBoardColumnsByProjectId(
                projectId, userId
            );

        assertEquals(2, result.size());
        assertEquals("To Do", result.get(0).name());
        assertEquals("Done", result.get(1).name());
    }

    @Test
    void nonMemberCannotListColumns() {

        mockProject();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.getBoardColumnsByProjectId(
                projectId, userId
            )
        );
    }

    @Test
    void missingColumnThrowsNotFound() {

        when(columnRepository.findById(columnId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.getBoardColumnById(columnId, userId)
        );
    }

    @Test
    void ownerCanRenameColumn() {

        mockLockedProject();
        mockMembership("OWNER");

        mockColumns(column(columnId, "To Do", 0));
        mockSave();

        BoardColumnResponse response =
            service.updateBoardColumn(
                columnId, userId, request(0)
            );

        assertEquals("Review", response.name());
    }

    @Test
    void adminCanReorderColumns() {

        mockLockedProject();
        mockMembership("ADMIN");

        BoardColumn first =
            column(columnId, "To Do", 0);

        BoardColumn second =
            column(UUID.randomUUID(), "Done", 1);

        mockColumns(first, second);
        mockSave();

        service.updateBoardColumn(
            columnId, userId, request(1)
        );

        assertEquals(1, first.getPosition());
        assertEquals(0, second.getPosition());
    }

    @Test
    void memberCannotUpdateColumn() {

        mockLockedProject();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateBoardColumn(
                columnId, userId, request(0)
            )
        );
    }

    @Test
    void cannotUpdateColumnOutsideBoard() {

        mockLockedProject();
        mockMembership("OWNER");

        mockColumns(column(columnId, "To Do", 0));

        assertThrows(BadRequestException.class, () ->
            service.updateBoardColumn(
                columnId, userId, request(2)
            )
        );
    }

    @Test
    void cannotUpdateColumnFromAnotherProject() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumns();

        assertThrows(ResourceNotFoundException.class, () ->
            service.updateBoardColumn(
                columnId, userId, request(0)
            )
        );
    }

    @Test
    void ownerCanDeleteEmptyColumn() {

        mockLockedProject();
        mockMembership("OWNER");

        BoardColumn column =
            column(columnId, "To Do", 0);

        mockColumns(column);

        when(taskRepository.existsByColumnId(columnId))
            .thenReturn(false);

        mockSave();

        service.deleteBoardColumn(
            projectId, columnId, userId
        );

        verify(columnRepository).delete(column);
    }

    @Test
    void cannotDeleteColumnContainingTasks() {

        mockLockedProject();
        mockMembership("OWNER");

        mockColumns(column(columnId, "To Do", 0));

        when(taskRepository.existsByColumnId(columnId))
            .thenReturn(true);

        assertThrows(BadRequestException.class, () ->
            service.deleteBoardColumn(
                projectId, columnId, userId
            )
        );

        verify(columnRepository, never())
            .delete(any(BoardColumn.class));
    }

    @Test
    void memberCannotDeleteColumn() {

        mockLockedProject();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.deleteBoardColumn(
                projectId, columnId, userId
            )
        );
    }

    @Test
    void deletionNormalizesRemainingPositions() {

        mockLockedProject();
        mockMembership("ADMIN");

        BoardColumn first =
            column(columnId, "To Do", 0);

        BoardColumn second =
            column(UUID.randomUUID(), "Done", 1);

        mockColumns(first, second);

        when(taskRepository.existsByColumnId(columnId))
            .thenReturn(false);

        mockSave();

        service.deleteBoardColumn(
            projectId, columnId, userId
        );

        assertEquals(0, second.getPosition());
        verify(columnRepository).delete(first);
    }

    @Test
    void reorderingUsesTemporaryPositionsBeforeFinalPositions() {

        mockLockedProject();
        mockMembership("OWNER");

        BoardColumn first =
            column(columnId, "To Do", 0);

        BoardColumn second =
            column(UUID.randomUUID(), "Done", 1);

        mockColumns(first, second);
        mockSave();

        doAnswer(invocation -> {

            assertTrue(first.getPosition() >= 2);
            assertTrue(second.getPosition() >= 2);

            assertNotEquals(
                first.getPosition(),
                second.getPosition()
            );

            return null;

        }).when(columnRepository).flush();

        service.updateBoardColumn(
            columnId, userId, request(1)
        );

        assertEquals(1, first.getPosition());
        assertEquals(0, second.getPosition());
    }

    @Test
    void cannotDeleteMissingColumn() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumns();

        assertThrows(ResourceNotFoundException.class, () ->
            service.deleteBoardColumn(
                projectId, columnId, userId
            )
        );
    }
}
