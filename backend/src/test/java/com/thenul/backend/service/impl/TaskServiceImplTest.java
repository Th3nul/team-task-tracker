package com.thenul.backend.service.impl;

import com.thenul.backend.dto.task.*;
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
class TaskServiceImplTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private BoardColumnRepository columnRepository;

    @Mock
    private WorkspaceMemberRepository memberRepository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private TaskServiceImpl service;

    private UUID projectId;
    private UUID workspaceId;
    private UUID userId;
    private UUID columnId;
    private UUID targetColumnId;
    private UUID taskId;
    private UUID assigneeId;

    @BeforeEach
    void setUp() {

        projectId = UUID.randomUUID();
        workspaceId = UUID.randomUUID();
        userId = UUID.randomUUID();
        columnId = UUID.randomUUID();
        targetColumnId = UUID.randomUUID();
        taskId = UUID.randomUUID();
        assigneeId = UUID.randomUUID();
    }

    private Project project() {

        Project project = new Project();

        project.setId(projectId);
        project.setWorkspaceId(workspaceId);

        return project;
    }

    private BoardColumn column(UUID id, UUID ownerProjectId) {

        BoardColumn column = new BoardColumn();

        column.setId(id);
        column.setProjectId(ownerProjectId);

        return column;
    }

    private Task task(UUID id, UUID taskColumnId, int position) {

        Task task = new Task();

        task.setId(id);
        task.setProjectId(projectId);
        task.setColumnId(taskColumnId);
        task.setCreatedBy(userId);
        task.setTitle("Existing task");
        task.setPriority("MEDIUM");
        task.setPosition(position);

        return task;
    }

    private TaskRequest request(int position) {

        return new TaskRequest(
            projectId,
            columnId,
            null,
            "Implement API",
            "Task description",
            TaskPriority.HIGH,
            null,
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

        member.setUserId(userId);
        member.setWorkspaceId(workspaceId);
        member.setRole(role);

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.of(member));
    }

    private void mockColumn(UUID id) {

        when(columnRepository.findById(id))
            .thenReturn(Optional.of(column(id, projectId)));
    }

    private void mockTasks(UUID id, Task... tasks) {

        when(taskRepository
            .findAllByColumnIdOrderByPositionAsc(id))
            .thenReturn(List.of(tasks));
    }

    private void mockTask(Task task) {

        when(taskRepository.findById(task.getId()))
            .thenReturn(Optional.of(task));
    }

    private void mockSave() {

        when(taskRepository.saveAllAndFlush(anyList()))
            .thenAnswer(invocation -> {

                List<Task> tasks = invocation.getArgument(0);

                for (Task task : tasks) {

                    if (task.getId() == null) {
                        task.setId(UUID.randomUUID());
                    }
                }

                return tasks;
            });
    }

    private void prepareCreate(String role) {

        mockLockedProject();
        mockMembership(role);
        mockColumn(columnId);
    }

    private void prepareUpdate(Task task, String role) {

        mockLockedProject();
        mockMembership(role);
        mockTask(task);
        mockColumn(columnId);
        mockTasks(columnId, task);
    }

    // ======================================
    // CREATE TASK TESTS
    // ======================================

    @Test
    void ownerCanCreateTask() {

        prepareCreate("OWNER");
        mockTasks(columnId);
        mockSave();

        TaskResponse response =
            service.createTask(userId, request(0));

        assertNotNull(response.id());
        assertEquals("Implement API", response.title());
        assertEquals("HIGH", response.priority());
        assertEquals(userId, response.createdBy());
        assertEquals(0, response.position());
    }

    @Test
    void adminCanCreateTask() {

        prepareCreate("ADMIN");
        mockTasks(columnId);
        mockSave();

        assertNotNull(
            service.createTask(userId, request(0)).id()
        );
    }

    @Test
    void memberCanCreateTask() {

        prepareCreate("MEMBER");
        mockTasks(columnId);
        mockSave();

        assertNotNull(
            service.createTask(userId, request(0)).id()
        );
    }

    @Test
    void viewerCannotCreateTask() {

        mockLockedProject();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.createTask(userId, request(0))
        );
    }

    @Test
    void nonMemberCannotCreateTask() {

        mockLockedProject();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.createTask(userId, request(0))
        );
    }

    @Test
    void cannotCreateTaskInMissingProject() {

        when(projectRepository.findByIdForUpdate(projectId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.createTask(userId, request(0))
        );
    }

    @Test
    void cannotCreateTaskInMissingColumn() {

        mockLockedProject();
        mockMembership("OWNER");

        when(columnRepository.findById(columnId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.createTask(userId, request(0))
        );
    }

    @Test
    void cannotCreateTaskInAnotherProjectsColumn() {

        mockLockedProject();
        mockMembership("OWNER");

        when(columnRepository.findById(columnId))
            .thenReturn(Optional.of(
                column(columnId, UUID.randomUUID())
            ));

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, request(0))
        );
    }

    @Test
    void cannotCreateTaskWithNullRequest() {

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, null)
        );
    }

    @Test
    void cannotCreateTaskWithBlankTitle() {

        TaskRequest invalid = new TaskRequest(
            projectId, columnId, null,
            " ", null, null, null, 0
        );

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, invalid)
        );
    }

    @Test
    void cannotCreateTaskWithNullTitle() {

        TaskRequest invalid = new TaskRequest(
            projectId, columnId, null,
            null, null, null, null, 0
        );

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, invalid)
        );
    }

    @Test
    void cannotCreateTaskWithNegativePosition() {

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, request(-1))
        );
    }

    @Test
    void cannotCreateTaskWithNullPosition() {

        TaskRequest invalid = new TaskRequest(
            projectId, columnId, null,
            "Task", null, null, null, null
        );

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, invalid)
        );
    }

    @Test
    void cannotCreateTaskWithNullProjectId() {

        TaskRequest invalid = new TaskRequest(
            null, columnId, null,
            "Task", null, null, null, 0
        );

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, invalid)
        );
    }

    @Test
    void cannotCreateTaskWithNullColumnId() {

        TaskRequest invalid = new TaskRequest(
            projectId, null, null,
            "Task", null, null, null, 0
        );

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, invalid)
        );
    }

    @Test
    void cannotCreateTaskWithNullUserId() {

        mockLockedProject();

        assertThrows(BadRequestException.class, () ->
            service.createTask(null, request(0))
        );
    }

    @Test
    void cannotCreateTaskOutsideColumn() {

        prepareCreate("OWNER");
        mockTasks(columnId);

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, request(5))
        );
    }

    @Test
    void missingPriorityDefaultsToMedium() {

        prepareCreate("OWNER");
        mockTasks(columnId);
        mockSave();

        TaskRequest input = new TaskRequest(
            projectId, columnId, null,
            "Task", null, null, null, 0
        );

        assertEquals(
            "MEDIUM",
            service.createTask(userId, input).priority()
        );
    }

    @Test
    void taskTitleIsTrimmed() {

        prepareCreate("OWNER");
        mockTasks(columnId);
        mockSave();

        TaskRequest input = new TaskRequest(
            projectId, columnId, null,
            "  Task title  ", null, null, null, 0
        );

        assertEquals(
            "Task title",
            service.createTask(userId, input).title()
        );
    }

    @Test
    void canAssignTaskToWorkspaceMember() {

        prepareCreate("OWNER");
        mockTasks(columnId);
        mockSave();

        when(memberRepository.existsByWorkspaceIdAndUserId(
            workspaceId, assigneeId
        )).thenReturn(true);

        TaskRequest input = new TaskRequest(
            projectId, columnId, assigneeId,
            "Task", null, null, null, 0
        );

        assertEquals(
            assigneeId,
            service.createTask(userId, input).assigneeId()
        );
    }

    @Test
    void cannotAssignTaskToOutsider() {

        prepareCreate("OWNER");

        when(memberRepository.existsByWorkspaceIdAndUserId(
            workspaceId, assigneeId
        )).thenReturn(false);

        TaskRequest input = new TaskRequest(
            projectId, columnId, assigneeId,
            "Task", null, null, null, 0
        );

        assertThrows(BadRequestException.class, () ->
            service.createTask(userId, input)
        );
    }

    @Test
    void insertionShiftsExistingTasks() {

        prepareCreate("OWNER");

        Task first = task(taskId, columnId, 0);
        Task second = task(UUID.randomUUID(), columnId, 1);

        mockTasks(columnId, first, second);
        mockSave();

        TaskResponse response =
            service.createTask(userId, request(1));

        assertEquals(0, first.getPosition());
        assertEquals(1, response.position());
        assertEquals(2, second.getPosition());
    }

    // ======================================
    // READ TASK TESTS
    // ======================================

    @Test
    void memberCanReadTask() {

        mockTask(task(taskId, columnId, 0));
        mockProject();
        mockMembership("MEMBER");

        assertEquals(
            taskId,
            service.getTaskById(taskId, userId).id()
        );
    }

    @Test
    void viewerCanReadTask() {

        mockTask(task(taskId, columnId, 0));
        mockProject();
        mockMembership("VIEWER");

        assertEquals(
            taskId,
            service.getTaskById(taskId, userId).id()
        );
    }

    @Test
    void missingTaskThrowsNotFound() {

        when(taskRepository.findById(taskId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.getTaskById(taskId, userId)
        );
    }

    @Test
    void viewerCanListProjectTasks() {

        mockProject();
        mockMembership("VIEWER");

        when(taskRepository
            .findAllByProjectIdOrderByColumnIdAscPositionAsc(
                projectId
            )).thenReturn(List.of(
                task(taskId, columnId, 0)
            ));

        assertEquals(
            1,
            service.getTasksByProjectId(projectId, userId).size()
        );
    }

    @Test
    void memberCanListColumnTasks() {

        mockColumn(columnId);
        mockProject();
        mockMembership("MEMBER");

        mockTasks(
            columnId,
            task(taskId, columnId, 0),
            task(UUID.randomUUID(), columnId, 1)
        );

        List<TaskResponse> result =
            service.getTasksByColumnId(columnId, userId);

        assertEquals(2, result.size());
        assertEquals(0, result.get(0).position());
        assertEquals(1, result.get(1).position());
    }

    @Test
    void outsiderCannotListProjectTasks() {

        mockProject();

        when(memberRepository.findByWorkspaceIdAndUserId(
            workspaceId, userId
        )).thenReturn(Optional.empty());

        assertThrows(ForbiddenOperationException.class, () ->
            service.getTasksByProjectId(projectId, userId)
        );
    }

    // ======================================
    // UPDATE TASK TESTS
    // ======================================

    @Test
    void memberCanUpdateTask() {

        Task task = task(taskId, columnId, 0);

        prepareUpdate(task, "MEMBER");
        mockSave();

        TaskResponse response = service.updateTask(
            taskId, userId, request(0)
        );

        assertEquals("Implement API", response.title());
        assertEquals("HIGH", response.priority());
    }

    @Test
    void viewerCannotUpdateTask() {

        mockLockedProject();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.updateTask(taskId, userId, request(0))
        );
    }

    @Test
    void taskCreatorRemainsUnchanged() {

        Task task = task(taskId, columnId, 0);
        UUID originalCreator = UUID.randomUUID();

        task.setCreatedBy(originalCreator);

        prepareUpdate(task, "OWNER");
        mockSave();

        TaskResponse response = service.updateTask(
            taskId, userId, request(0)
        );

        assertEquals(originalCreator, response.createdBy());
    }

    @Test
    void canUnassignTask() {

        Task task = task(taskId, columnId, 0);

        task.setAssigneeId(assigneeId);

        prepareUpdate(task, "OWNER");
        mockSave();

        TaskResponse response = service.updateTask(
            taskId, userId, request(0)
        );

        assertNull(response.assigneeId());
    }

    @Test
    void canReorderTasksWithinColumn() {

        mockLockedProject();
        mockMembership("MEMBER");
        mockColumn(columnId);

        Task first = task(taskId, columnId, 0);
        Task second = task(UUID.randomUUID(), columnId, 1);

        mockTask(first);
        mockTasks(columnId, first, second);
        mockSave();

        service.updateTask(taskId, userId, request(1));

        assertEquals(1, first.getPosition());
        assertEquals(0, second.getPosition());
    }

    @Test
    void cannotUpdateTaskOutsideColumn() {

        Task task = task(taskId, columnId, 0);

        prepareUpdate(task, "OWNER");

        assertThrows(BadRequestException.class, () ->
            service.updateTask(taskId, userId, request(5))
        );
    }

    @Test
    void cannotChangeTaskProject() {

        mockLockedProject();
        mockMembership("OWNER");

        Task task = task(taskId, columnId, 0);
        task.setProjectId(UUID.randomUUID());

        mockTask(task);

        assertThrows(BadRequestException.class, () ->
            service.updateTask(taskId, userId, request(0))
        );
    }

    @Test
    void cannotMoveTaskToAnotherProject() {

        mockLockedProject();
        mockMembership("OWNER");
        mockTask(task(taskId, columnId, 0));

        when(columnRepository.findById(targetColumnId))
            .thenReturn(Optional.of(
                column(targetColumnId, UUID.randomUUID())
            ));

        TaskRequest input = new TaskRequest(
            projectId, targetColumnId, null,
            "Moved task", null, null, null, 0
        );

        assertThrows(BadRequestException.class, () ->
            service.updateTask(taskId, userId, input)
        );
    }

    @Test
    void canMoveTaskBetweenColumns() {

        mockLockedProject();
        mockMembership("MEMBER");
        mockColumn(targetColumnId);

        Task moving = task(taskId, columnId, 0);

        Task remaining =
            task(UUID.randomUUID(), columnId, 1);

        Task target =
            task(UUID.randomUUID(), targetColumnId, 0);

        mockTask(moving);

        mockTasks(columnId, moving, remaining);
        mockTasks(targetColumnId, target);

        TaskRequest input = new TaskRequest(
            projectId, targetColumnId, null,
            "Moved task", null, TaskPriority.HIGH, null, 0
        );

        TaskResponse response = service.updateTask(
            taskId, userId, input
        );

        assertEquals(targetColumnId, response.columnId());
        assertEquals(0, response.position());
        assertEquals(0, remaining.getPosition());
        assertEquals(1, target.getPosition());
    }

    @Test
    void canMoveTaskIntoEmptyColumn() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumn(targetColumnId);

        Task moving = task(taskId, columnId, 0);

        mockTask(moving);
        mockTasks(columnId, moving);
        mockTasks(targetColumnId);

        TaskRequest input = new TaskRequest(
            projectId, targetColumnId, null,
            "Moved task", null, null, null, 0
        );

        TaskResponse response = service.updateTask(
            taskId, userId, input
        );

        assertEquals(targetColumnId, response.columnId());
        assertEquals(0, response.position());
    }

    @Test
    void cannotMoveTaskOutsideTargetColumn() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumn(targetColumnId);

        Task moving = task(taskId, columnId, 0);

        mockTask(moving);
        mockTasks(columnId, moving);
        mockTasks(targetColumnId);

        TaskRequest input = new TaskRequest(
            projectId, targetColumnId, null,
            "Moved task", null, null, null, 5
        );

        assertThrows(BadRequestException.class, () ->
            service.updateTask(taskId, userId, input)
        );
    }

    // ======================================
    // DELETE TASK TESTS
    // ======================================

    @Test
    void ownerCanDeleteTask() {

        mockLockedProject();
        mockMembership("OWNER");

        Task task = task(taskId, columnId, 0);

        mockTask(task);
        mockTasks(columnId, task);
        mockSave();

        service.deleteTask(projectId, taskId, userId);

        verify(taskRepository).delete(task);
    }

    @Test
    void adminCanDeleteTask() {

        mockLockedProject();
        mockMembership("ADMIN");

        Task task = task(taskId, columnId, 0);

        mockTask(task);
        mockTasks(columnId, task);
        mockSave();

        service.deleteTask(projectId, taskId, userId);

        verify(taskRepository).delete(task);
    }

    @Test
    void memberCannotDeleteTask() {

        mockLockedProject();
        mockMembership("MEMBER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.deleteTask(projectId, taskId, userId)
        );
    }

    @Test
    void viewerCannotDeleteTask() {

        mockLockedProject();
        mockMembership("VIEWER");

        assertThrows(ForbiddenOperationException.class, () ->
            service.deleteTask(projectId, taskId, userId)
        );
    }

    @Test
    void deletionNormalizesRemainingPositions() {

        mockLockedProject();
        mockMembership("OWNER");

        Task first = task(taskId, columnId, 0);

        Task second =
            task(UUID.randomUUID(), columnId, 1);

        mockTask(first);
        mockTasks(columnId, first, second);
        mockSave();

        service.deleteTask(projectId, taskId, userId);

        assertEquals(0, second.getPosition());

        verify(taskRepository).delete(first);
    }

    @Test
    void cannotDeleteTaskFromAnotherProject() {

        mockLockedProject();
        mockMembership("OWNER");

        Task task = task(taskId, columnId, 0);

        task.setProjectId(UUID.randomUUID());

        mockTask(task);

        assertThrows(BadRequestException.class, () ->
            service.deleteTask(projectId, taskId, userId)
        );

        verify(taskRepository, never())
            .delete(any(Task.class));
    }

    @Test
    void cannotDeleteMissingTask() {

        mockLockedProject();
        mockMembership("OWNER");

        when(taskRepository.findById(taskId))
            .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
            service.deleteTask(projectId, taskId, userId)
        );
    }

    @Test
    void reorderingUsesTemporaryPositions() {

        mockLockedProject();
        mockMembership("OWNER");
        mockColumn(columnId);

        Task first = task(taskId, columnId, 0);

        Task second =
            task(UUID.randomUUID(), columnId, 1);

        mockTask(first);
        mockTasks(columnId, first, second);
        mockSave();

        doAnswer(invocation -> {

            assertTrue(first.getPosition() >= 2);
            assertTrue(second.getPosition() >= 2);

            assertNotEquals(
                first.getPosition(),
                second.getPosition()
            );

            return null;

        }).when(taskRepository).flush();

        service.updateTask(taskId, userId, request(1));

        assertEquals(1, first.getPosition());
        assertEquals(0, second.getPosition());
    }
}
