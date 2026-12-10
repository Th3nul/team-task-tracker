package com.thenul.backend.service.impl;

import com.thenul.backend.dto.task.TaskRequest;
import com.thenul.backend.dto.task.TaskResponse;

import com.thenul.backend.entity.Task;
import com.thenul.backend.entity.TaskPriority;
import com.thenul.backend.entity.Project;
import com.thenul.backend.entity.BoardColumn;
import com.thenul.backend.entity.WorkspaceMember;

import com.thenul.backend.exception.BadRequestException;
import com.thenul.backend.exception.ForbiddenOperationException;
import com.thenul.backend.exception.ResourceNotFoundException;

import com.thenul.backend.repository.TaskRepository;
import com.thenul.backend.repository.ProjectRepository;
import com.thenul.backend.repository.BoardColumnRepository;
import com.thenul.backend.repository.WorkspaceMemberRepository;

import com.thenul.backend.service.TaskService;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class TaskServiceImpl implements TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final BoardColumnRepository columnRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final EntityManager entityManager;

    public TaskServiceImpl(
            TaskRepository taskRepository,
            ProjectRepository projectRepository,
            BoardColumnRepository columnRepository,
            WorkspaceMemberRepository memberRepository,
            EntityManager entityManager) {

        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.columnRepository = columnRepository;
        this.memberRepository = memberRepository;
        this.entityManager = entityManager;
    }

    // ======================================
    // CREATE TASK
    // ======================================

    @Override
    @Transactional
    public TaskResponse createTask(
            UUID userId,
            TaskRequest request) {

        validateRequest(request);

        Project project = lockProject(request.projectId());

        requireWriter(
            requireMembership(project.getWorkspaceId(), userId)
        );

        requireColumn(
            project.getId(),
            request.columnId()
        );

        validateAssignee(
            project.getWorkspaceId(),
            request.assigneeId()
        );

        List<Task> tasks = loadTasks(request.columnId());

        if (request.position() > tasks.size()) {
            throw new BadRequestException(
                "Task position is outside the column"
            );
        }

        Task task = new Task();

        task.setProjectId(project.getId());
        task.setColumnId(request.columnId());
        task.setCreatedBy(userId);

        applyRequest(task, request);

        tasks.add(request.position(), task);

        persistOrder(tasks);

        entityManager.refresh(task);

        return toResponse(task);
    }

    // ======================================
    // GET INDIVIDUAL TASK
    // ======================================

    @Override
    public TaskResponse getTaskById(
            UUID taskId,
            UUID userId) {

        Task task = findTask(taskId);

        Project project = findProject(task.getProjectId());

        requireMembership(project.getWorkspaceId(), userId);

        return toResponse(task);
    }

    // ======================================
    // LIST PROJECT TASKS
    // ======================================

    @Override
    public List<TaskResponse> getTasksByProjectId(
            UUID projectId,
            UUID userId) {

        Project project = findProject(projectId);

        requireMembership(project.getWorkspaceId(), userId);

        return taskRepository
            .findAllByProjectIdOrderByColumnIdAscPositionAsc(
                projectId
            )
            .stream()
            .map(this::toResponse)
            .toList();
    }

    // ======================================
    // LIST COLUMN TASKS
    // ======================================

    @Override
    public List<TaskResponse> getTasksByColumnId(
            UUID columnId,
            UUID userId) {

        BoardColumn column = findColumn(columnId);

        Project project = findProject(column.getProjectId());

        requireMembership(project.getWorkspaceId(), userId);

        return loadTasks(columnId)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    // ======================================
    // UPDATE, ASSIGN AND MOVE TASK
    // ======================================

    @Override
    @Transactional
    public TaskResponse updateTask(
            UUID taskId,
            UUID userId,
            TaskRequest request) {

        validateRequest(request);

        Project project = lockProject(request.projectId());

        requireWriter(
            requireMembership(project.getWorkspaceId(), userId)
        );

        Task task = findTask(taskId);

        if (!project.getId().equals(task.getProjectId())) {
            throw new BadRequestException(
                "Task does not belong to this project"
            );
        }

        requireColumn(
            project.getId(),
            request.columnId()
        );

        validateAssignee(
            project.getWorkspaceId(),
            request.assigneeId()
        );

        UUID sourceColumnId = task.getColumnId();
        UUID targetColumnId = request.columnId();

        List<Task> sourceTasks = loadTasks(sourceColumnId);

        Task managedTask = sourceTasks.stream()
            .filter(item -> taskId.equals(item.getId()))
            .findFirst()
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Task not found in its column"
                )
            );

        if (sourceColumnId.equals(targetColumnId)) {

            if (request.position() >= sourceTasks.size()) {
                throw new BadRequestException(
                    "Task position is outside the column"
                );
            }

            applyRequest(managedTask, request);

            sourceTasks.remove(managedTask);
            sourceTasks.add(request.position(), managedTask);

            persistOrder(sourceTasks);

        } else {

            List<Task> targetTasks =
                loadTasks(targetColumnId);

            if (request.position() > targetTasks.size()) {
                throw new BadRequestException(
                    "Task position is outside the target column"
                );
            }

            // Move both columns into temporary positions.
            // This avoids uniqueness conflicts.

            moveToTemporaryPositions(sourceTasks);
            moveToTemporaryPositions(targetTasks);

            taskRepository.flush();

            sourceTasks.remove(managedTask);

            managedTask.setColumnId(targetColumnId);

            applyRequest(managedTask, request);

            targetTasks.add(
                request.position(),
                managedTask
            );

            assignFinalPositions(sourceTasks);
            assignFinalPositions(targetTasks);

            taskRepository.saveAll(sourceTasks);
            taskRepository.saveAll(targetTasks);
            taskRepository.flush();
        }

        entityManager.refresh(managedTask);

        return toResponse(managedTask);
    }

    // ======================================
    // DELETE TASK
    // ======================================

    @Override
    @Transactional
    public void deleteTask(
            UUID projectId,
            UUID taskId,
            UUID userId) {

        Project project = lockProject(projectId);

        requireManager(
            requireMembership(project.getWorkspaceId(), userId)
        );

        Task task = findTask(taskId);

        if (!projectId.equals(task.getProjectId())) {
            throw new BadRequestException(
                "Task does not belong to this project"
            );
        }

        List<Task> tasks = loadTasks(task.getColumnId());

        taskRepository.delete(task);
        taskRepository.flush();

        tasks.removeIf(
            item -> taskId.equals(item.getId())
        );

        persistOrder(tasks);
    }

    // ======================================
    // SAFE POSITION MANAGEMENT
    // ======================================

    private List<Task> loadTasks(UUID columnId) {

        return new ArrayList<>(
            taskRepository
                .findAllByColumnIdOrderByPositionAsc(columnId)
        );
    }

    private void persistOrder(List<Task> tasks) {

        moveToTemporaryPositions(tasks);

        taskRepository.flush();

        assignFinalPositions(tasks);

        taskRepository.saveAllAndFlush(tasks);
    }

    private void moveToTemporaryPositions(List<Task> tasks) {

        if (tasks.isEmpty()) {
            return;
        }

        int maximum = tasks.stream()
            .filter(task -> task.getId() != null)
            .mapToInt(Task::getPosition)
            .max()
            .orElse(-1);

        // Reserve an additional position for cross-column moves.

        long temporaryStart = Math.max(
            (long) maximum + 1,
            (long) tasks.size() + 1
        );

        if (temporaryStart + tasks.size() - 1
                > Integer.MAX_VALUE) {

            throw new BadRequestException(
                "Task positions exceed the supported range"
            );
        }

        for (int i = 0; i < tasks.size(); i++) {

            Task task = tasks.get(i);

            if (task.getId() != null) {
                task.setPosition((int) temporaryStart + i);
            }
        }
    }

    private void assignFinalPositions(List<Task> tasks) {

        for (int i = 0; i < tasks.size(); i++) {
            tasks.get(i).setPosition(i);
        }
    }

    // ======================================
    // APPLY REQUEST
    // ======================================

    private void applyRequest(
            Task task,
            TaskRequest request) {

        task.setTitle(request.title().strip());
        task.setDescription(request.description());
        task.setAssigneeId(request.assigneeId());
        task.setDueDate(request.dueDate());

        TaskPriority priority = request.priority() == null
            ? TaskPriority.MEDIUM
            : request.priority();

        task.setPriority(priority.name());
    }

    // ======================================
    // RESOURCE LOOKUPS
    // ======================================

    private Task findTask(UUID taskId) {

        validateId(taskId, "Task ID");

        return taskRepository.findById(taskId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Task not found"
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

    private BoardColumn findColumn(UUID columnId) {

        validateId(columnId, "Column ID");

        return columnRepository.findById(columnId)
            .orElseThrow(() ->
                new ResourceNotFoundException(
                    "Board column not found"
                )
            );
    }

    private void requireColumn(
            UUID projectId,
            UUID columnId) {

        BoardColumn column = findColumn(columnId);

        if (!projectId.equals(column.getProjectId())) {
            throw new BadRequestException(
                "Column does not belong to this project"
            );
        }
    }

    // ======================================
    // AUTHORIZATION
    // ======================================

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

    private void requireWriter(WorkspaceMember member) {

        String role = member.getRole();

        if (!"OWNER".equals(role)
                && !"ADMIN".equals(role)
                && !"MEMBER".equals(role)) {

            throw new ForbiddenOperationException(
                "You do not have permission to modify tasks"
            );
        }
    }

    private void requireManager(WorkspaceMember member) {

        String role = member.getRole();

        if (!"OWNER".equals(role)
                && !"ADMIN".equals(role)) {

            throw new ForbiddenOperationException(
                "Only owners and admins can delete tasks"
            );
        }
    }

    private void validateAssignee(
            UUID workspaceId,
            UUID assigneeId) {

        if (assigneeId == null) {
            return;
        }

        if (!memberRepository.existsByWorkspaceIdAndUserId(
                workspaceId, assigneeId)) {

            throw new BadRequestException(
                "Assignee must be a member of this workspace"
            );
        }
    }

    // ======================================
    // VALIDATION
    // ======================================

    private void validateRequest(TaskRequest request) {

        if (request == null) {
            throw new BadRequestException(
                "Task request is required"
            );
        }

        validateId(request.projectId(), "Project ID");
        validateId(request.columnId(), "Column ID");

        if (request.title() == null
                || request.title().isBlank()) {

            throw new BadRequestException(
                "Task title is required"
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

    // ======================================
    // RESPONSE MAPPING
    // ======================================

    private TaskResponse toResponse(Task task) {

        return new TaskResponse(
            task.getId(),
            task.getProjectId(),
            task.getColumnId(),
            task.getAssigneeId(),
            task.getCreatedBy(),
            task.getTitle(),
            task.getDescription(),
            task.getPriority(),
            task.getDueDate(),
            task.getPosition(),
            task.getCreatedAt(),
            task.getUpdatedAt()
        );
    }
}
