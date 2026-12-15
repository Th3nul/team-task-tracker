package com.thenul.backend.integration;

import com.thenul.backend.dto.workspacemember.*;
import com.thenul.backend.entity.WorkspaceRole;
import com.thenul.backend.repository.ProfileRepository;

import com.thenul.backend.dto.workspace.*;
import com.thenul.backend.dto.project.*;
import com.thenul.backend.dto.boardcolumn.*;
import com.thenul.backend.dto.task.*;
import com.thenul.backend.entity.TaskPriority;
import com.thenul.backend.exception.*;
import com.thenul.backend.service.*;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.TransactionDefinition;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@EnabledIfEnvironmentVariable(
    named = "RUN_DB_INTEGRATION",
    matches = "true"
)
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:postgresql://127.0.0.1:${TEST_DB_PORT}/task_tracker_test",
    "spring.datasource.username=test_user",
    "spring.datasource.password=local_test_password",
    "spring.flyway.baseline-on-migrate=false",
    "spring.flyway.default-schema=public",
    "spring.flyway.schemas=public",
    "spring.jpa.hibernate.ddl-auto=validate"
})
@Transactional
class DatabaseIntegrationTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private WorkspaceService workspaceService;

    @Autowired
    private ProjectService projectService;

    @Autowired
    private BoardColumnService columnService;

    @Autowired
    private TaskService taskService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private jakarta.persistence.EntityManager entityManager;


    @Autowired
    private WorkspaceMemberService memberService;

    @Autowired
    private ProfileRepository profileRepository;

    private UUID ownerId;
    private UUID outsiderId;

    @BeforeEach
    void setUp() {
        ownerId = UUID.randomUUID();
        outsiderId = UUID.randomUUID();

        createUser(ownerId);
        createUser(outsiderId);
    }

    private void createUser(UUID userId) {
        jdbc.update(
            """
            INSERT INTO auth.users
                (id, raw_user_meta_data)
            VALUES (?, '{"full_name":"Integration User"}'::jsonb)
            """,
            userId
        );
    }

    private WorkspaceResponse createWorkspace() {
        return workspaceService.createWorkspace(
            ownerId,
            new WorkspaceRequest(
                "Integration Workspace",
                "Test workspace"
            )
        );
    }

    private ProjectResponse createProject() {
        WorkspaceResponse workspace = createWorkspace();

        return projectService.createProject(
            workspace.id(),
            ownerId,
            new ProjectRequest(
                "Integration Project",
                "Test project"
            )
        );
    }

    private List<BoardColumnResponse> columns(UUID projectId) {
        return columnService.getBoardColumnsByProjectId(
            projectId, ownerId
        );
    }

    private TaskRequest request(
            UUID projectId,
            UUID columnId,
            String title,
            int position) {

        return new TaskRequest(
            projectId,
            columnId,
            null,
            title,
            "Integration task",
            TaskPriority.HIGH,
            null,
            position
        );
    }

    @Test
    void authUserAutomaticallyCreatesProfile() {
        String name = jdbc.queryForObject(
            "SELECT full_name FROM profiles WHERE id = ?",
            String.class,
            ownerId
        );

        assertEquals("Integration User", name);
    }

    @Test
    void workspaceCreationPersistsOwnerMembership() {
        WorkspaceResponse workspace = createWorkspace();

        assertNotNull(workspace.id());
        assertNotNull(workspace.createdAt());
        assertNotNull(workspace.updatedAt());

        String role = jdbc.queryForObject(
            """
            SELECT role FROM workspace_members
            WHERE workspace_id = ? AND user_id = ?
            """,
            String.class,
            workspace.id(),
            ownerId
        );

        assertEquals("OWNER", role);
    }

    @Test
    void projectCreationPersistsDefaultColumns() {
        ProjectResponse project = createProject();

        List<BoardColumnResponse> result =
            columns(project.id());

        assertEquals(3, result.size());

        assertEquals(
            List.of("To Do", "In Progress", "Done"),
            result.stream()
                .map(BoardColumnResponse::name)
                .toList()
        );

        assertEquals(
            List.of(0, 1, 2),
            result.stream()
                .map(BoardColumnResponse::position)
                .toList()
        );
    }

    @Test
    void columnReorderingRespectsUniqueConstraint() {
        ProjectResponse project = createProject();

        UUID firstColumnId =
            columns(project.id()).get(0).id();

        columnService.updateBoardColumn(
            firstColumnId,
            ownerId,
            new BoardColumnRequest(
                project.id(), "To Do", 2
            )
        );

        entityManager.flush();
        entityManager.clear();

        List<BoardColumnResponse> result =
            columns(project.id());

        assertEquals(firstColumnId, result.get(2).id());

        assertEquals(
            List.of(0, 1, 2),
            result.stream()
                .map(BoardColumnResponse::position)
                .toList()
        );
    }

    @Test
    void taskCreationGeneratesIdAndTimestamps() {
        ProjectResponse project = createProject();

        UUID columnId =
            columns(project.id()).get(0).id();

        TaskResponse task = taskService.createTask(
            ownerId,
            request(project.id(), columnId, "Task A", 0)
        );

        assertNotNull(task.id());
        assertNotNull(task.createdAt());
        assertNotNull(task.updatedAt());

        assertEquals(ownerId, task.createdBy());
        assertEquals("HIGH", task.priority());
        assertEquals(0, task.position());

        assertEquals(
            "Task A",
            jdbc.queryForObject(
                "SELECT title FROM tasks WHERE id = ?",
                String.class,
                task.id()
            )
        );
    }

    @Test
    void taskInsertionMaintainsSequentialPositions() {
        ProjectResponse project = createProject();

        UUID columnId =
            columns(project.id()).get(0).id();

        taskService.createTask(
            ownerId,
            request(project.id(), columnId, "A", 0)
        );

        taskService.createTask(
            ownerId,
            request(project.id(), columnId, "B", 1)
        );

        taskService.createTask(
            ownerId,
            request(project.id(), columnId, "C", 1)
        );

        entityManager.flush();
        entityManager.clear();

        List<TaskResponse> tasks =
            taskService.getTasksByColumnId(
                columnId, ownerId
            );

        assertEquals(
            List.of("A", "C", "B"),
            tasks.stream()
                .map(TaskResponse::title)
                .toList()
        );

        assertEquals(
            List.of(0, 1, 2),
            tasks.stream()
                .map(TaskResponse::position)
                .toList()
        );
    }

    @Test
    void taskMovementNormalizesBothColumns() {
        ProjectResponse project = createProject();

        List<BoardColumnResponse> result =
            columns(project.id());

        UUID source = result.get(0).id();
        UUID target = result.get(1).id();

        TaskResponse moving = taskService.createTask(
            ownerId,
            request(project.id(), source, "Moving", 0)
        );

        taskService.createTask(
            ownerId,
            request(project.id(), source, "Remaining", 1)
        );

        taskService.createTask(
            ownerId,
            request(project.id(), target, "Existing", 0)
        );

        taskService.updateTask(
            moving.id(),
            ownerId,
            request(project.id(), target, "Moving", 0)
        );

        entityManager.flush();
        entityManager.clear();

        List<TaskResponse> sourceTasks =
            taskService.getTasksByColumnId(source, ownerId);

        List<TaskResponse> targetTasks =
            taskService.getTasksByColumnId(target, ownerId);

        assertEquals(1, sourceTasks.size());
        assertEquals(0, sourceTasks.get(0).position());

        assertEquals(2, targetTasks.size());
        assertEquals(moving.id(), targetTasks.get(0).id());

        assertEquals(
            List.of(0, 1),
            targetTasks.stream()
                .map(TaskResponse::position)
                .toList()
        );
    }

    @Test
    void taskDeletionNormalizesPositions() {
        ProjectResponse project = createProject();

        UUID columnId =
            columns(project.id()).get(0).id();

        TaskResponse first = taskService.createTask(
            ownerId,
            request(project.id(), columnId, "First", 0)
        );

        taskService.createTask(
            ownerId,
            request(project.id(), columnId, "Second", 1)
        );

        taskService.deleteTask(
            project.id(), first.id(), ownerId
        );

        entityManager.flush();
        entityManager.clear();

        List<TaskResponse> tasks =
            taskService.getTasksByColumnId(
                columnId, ownerId
            );

        assertEquals(1, tasks.size());
        assertEquals("Second", tasks.get(0).title());
        assertEquals(0, tasks.get(0).position());
    }

    @Test
    void nonEmptyColumnCannotBeDeleted() {
        ProjectResponse project = createProject();

        UUID columnId =
            columns(project.id()).get(0).id();

        taskService.createTask(
            ownerId,
            request(project.id(), columnId, "Protected", 0)
        );

        assertThrows(
            BadRequestException.class,
            () -> columnService.deleteBoardColumn(
                project.id(), columnId, ownerId
            )
        );
    }

    @Test
    void outsiderCannotAccessProjectTasks() {
        ProjectResponse project = createProject();

        assertThrows(
            ForbiddenOperationException.class,
            () -> taskService.getTasksByProjectId(
                project.id(), outsiderId
            )
        );
    }

    @Test
    void projectDeletionCascadesToColumnsAndTasks() {
        ProjectResponse project = createProject();

        UUID columnId =
            columns(project.id()).get(0).id();

        taskService.createTask(
            ownerId,
            request(project.id(), columnId, "Task", 0)
        );

        projectService.deleteProject(
            project.id(), ownerId
        );

        entityManager.flush();
        entityManager.clear();

        assertEquals(
            0L,
            jdbc.queryForObject(
                "SELECT COUNT(*) FROM board_columns WHERE project_id = ?",
                Long.class,
                project.id()
            )
        );

        assertEquals(
            0L,
            jdbc.queryForObject(
                "SELECT COUNT(*) FROM tasks WHERE project_id = ?",
                Long.class,
                project.id()
            )
        );
    }

    @Test
    void transactionRollbackRemovesWorkspaceAndMembership() {
        TransactionTemplate transaction =
            new TransactionTemplate(transactionManager);

        transaction.setPropagationBehavior(
            TransactionDefinition.PROPAGATION_REQUIRES_NEW
        );

        UUID rollbackUser = UUID.randomUUID();

        UUID workspaceId = transaction.execute(status -> {
            createUser(rollbackUser);

            WorkspaceResponse workspace =
                workspaceService.createWorkspace(
                    rollbackUser,
                    new WorkspaceRequest(
                        "Rollback Workspace", null
                    )
                );

            status.setRollbackOnly();

            return workspace.id();
        });

        assertNotNull(workspaceId);

        assertEquals(
            0L,
            jdbc.queryForObject(
                "SELECT COUNT(*) FROM workspaces WHERE id = ?",
                Long.class,
                workspaceId
            )
        );

        assertEquals(
            0L,
            jdbc.queryForObject(
                "SELECT COUNT(*) FROM workspace_members WHERE workspace_id = ?",
                Long.class,
                workspaceId
            )
        );
    }


    private String configureEmail(UUID userId, boolean confirmed) {
        String email = userId + "@example.com";

        jdbc.update(
            """
            UPDATE auth.users
            SET email = ?,
                email_confirmed_at =
                    CASE WHEN ? THEN NOW() ELSE NULL END
            WHERE id = ?
            """,
            email, confirmed, userId
        );

        return email;
    }

    private UUID createConfirmedUser() {
        UUID userId = UUID.randomUUID();
        createUser(userId);
        configureEmail(userId, true);
        return userId;
    }

    private String emailOf(UUID userId) {
        return userId + "@example.com";
    }

    @Test
    void confirmedEmailLookupReturnsUser() {
        String email = configureEmail(outsiderId, true);

        assertEquals(
            outsiderId,
            profileRepository.findUserIdByEmail(email)
                .orElseThrow()
        );
    }

    @Test
    void emailLookupIsCaseInsensitive() {
        String email = configureEmail(outsiderId, true);

        assertEquals(
            outsiderId,
            profileRepository.findUserIdByEmail(
                email.toUpperCase(java.util.Locale.ROOT)
            ).orElseThrow()
        );
    }

    @Test
    void unconfirmedEmailIsExcluded() {
        String email = configureEmail(outsiderId, false);

        assertTrue(
            profileRepository.findUserIdByEmail(email).isEmpty()
        );
    }

    @Test
    void nonexistentEmailIsExcluded() {
        assertTrue(
            profileRepository.findUserIdByEmail(
                UUID.randomUUID() + "@example.com"
            ).isEmpty()
        );
    }

    @Test
    void ownerAddsMemberByEmailAndPersistsMembership() {
        WorkspaceResponse workspace = createWorkspace();
        String email = configureEmail(outsiderId, true);

        WorkspaceMemberResponse result =
            memberService.addMemberByEmail(
                workspace.id(),
                ownerId,
                email,
                WorkspaceRole.MEMBER
            );

        assertNotNull(result.id());
        assertNotNull(result.joinedAt());
        assertEquals(outsiderId, result.userId());
        assertEquals(workspace.id(), result.workspaceId());
        assertEquals("MEMBER", result.role());
        assertEquals("Integration User", result.fullName());

        entityManager.flush();
        entityManager.clear();

        assertEquals(
            "MEMBER",
            jdbc.queryForObject(
                """
                SELECT role FROM workspace_members
                WHERE workspace_id = ? AND user_id = ?
                """,
                String.class,
                workspace.id(),
                outsiderId
            )
        );
    }

    @Test
    void duplicateEmailMembershipIsRejected() {
        WorkspaceResponse workspace = createWorkspace();
        String email = configureEmail(outsiderId, true);

        memberService.addMemberByEmail(
            workspace.id(), ownerId, email, WorkspaceRole.MEMBER
        );

        assertThrows(
            DuplicateResourceException.class,
            () -> memberService.addMemberByEmail(
                workspace.id(),
                ownerId,
                email,
                WorkspaceRole.MEMBER
            )
        );

        assertEquals(
            1L,
            jdbc.queryForObject(
                """
                SELECT COUNT(*) FROM workspace_members
                WHERE workspace_id = ? AND user_id = ?
                """,
                Long.class,
                workspace.id(),
                outsiderId
            )
        );
    }

    @Test
    void ownerCannotAddUnconfirmedAccount() {
        WorkspaceResponse workspace = createWorkspace();
        String email = configureEmail(outsiderId, false);

        assertThrows(
            ResourceNotFoundException.class,
            () -> memberService.addMemberByEmail(
                workspace.id(),
                ownerId,
                email,
                WorkspaceRole.MEMBER
            )
        );
    }

    @Test
    void adminCanAddViewerByEmailWithRealDatabase() {
        WorkspaceResponse workspace = createWorkspace();

        UUID adminId = createConfirmedUser();
        UUID viewerId = createConfirmedUser();

        memberService.addMemberByEmail(
            workspace.id(),
            ownerId,
            emailOf(adminId),
            WorkspaceRole.ADMIN
        );

        WorkspaceMemberResponse viewer =
            memberService.addMemberByEmail(
                workspace.id(),
                adminId,
                emailOf(viewerId),
                WorkspaceRole.VIEWER
            );

        assertEquals(viewerId, viewer.userId());
        assertEquals("VIEWER", viewer.role());
    }

    @Test
    void adminCannotAssignAdminWithRealDatabase() {
        WorkspaceResponse workspace = createWorkspace();

        UUID adminId = createConfirmedUser();
        UUID targetId = createConfirmedUser();

        memberService.addMemberByEmail(
            workspace.id(),
            ownerId,
            emailOf(adminId),
            WorkspaceRole.ADMIN
        );

        assertThrows(
            ForbiddenOperationException.class,
            () -> memberService.addMemberByEmail(
                workspace.id(),
                adminId,
                emailOf(targetId),
                WorkspaceRole.ADMIN
            )
        );
    }

    @Test
    void memberCannotAddUsersWithRealDatabase() {
        WorkspaceResponse workspace = createWorkspace();

        UUID memberId = createConfirmedUser();
        UUID targetId = createConfirmedUser();

        memberService.addMemberByEmail(
            workspace.id(),
            ownerId,
            emailOf(memberId),
            WorkspaceRole.MEMBER
        );

        assertThrows(
            ForbiddenOperationException.class,
            () -> memberService.addMemberByEmail(
                workspace.id(),
                memberId,
                emailOf(targetId),
                WorkspaceRole.VIEWER
            )
        );
    }

    @Test
    void viewerCannotAddUsersWithRealDatabase() {
        WorkspaceResponse workspace = createWorkspace();

        UUID viewerId = createConfirmedUser();
        UUID targetId = createConfirmedUser();

        memberService.addMemberByEmail(
            workspace.id(),
            ownerId,
            emailOf(viewerId),
            WorkspaceRole.VIEWER
        );

        assertThrows(
            ForbiddenOperationException.class,
            () -> memberService.addMemberByEmail(
                workspace.id(),
                viewerId,
                emailOf(targetId),
                WorkspaceRole.MEMBER
            )
        );
    }

    @Test
    void removedMemberLosesWorkspaceMembershipAccess() {
        WorkspaceResponse workspace = createWorkspace();
        String email = configureEmail(outsiderId, true);

        memberService.addMemberByEmail(
            workspace.id(),
            ownerId,
            email,
            WorkspaceRole.MEMBER
        );

        assertEquals(
            2,
            memberService.getWorkspaceMembers(
                workspace.id(), outsiderId
            ).size()
        );

        memberService.removeMember(
            workspace.id(), outsiderId, ownerId
        );

        entityManager.flush();
        entityManager.clear();

        assertEquals(
            0L,
            jdbc.queryForObject(
                """
                SELECT COUNT(*) FROM workspace_members
                WHERE workspace_id = ? AND user_id = ?
                """,
                Long.class,
                workspace.id(),
                outsiderId
            )
        );

        assertThrows(
            ForbiddenOperationException.class,
            () -> memberService.getWorkspaceMembers(
                workspace.id(), outsiderId
            )
        );
    }

}
