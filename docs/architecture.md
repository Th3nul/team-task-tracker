# Architecture and data model

[Overview](../README.md) · [REST API](api.md) · [Migrations](../backend/src/main/resources/db/migration/)

## From a board action to a database transaction

```mermaid
sequenceDiagram
    actor User
    participant UI as Angular board
    participant API as Spring Boot
    participant DB as PostgreSQL
    User->>UI: Move a task to Done
    UI->>API: PUT /api/v1/tasks/{taskId} with bearer token
    API->>API: Validate JWT and request
    API->>DB: Lock project and check membership, task and column
    alt Writer in the correct workspace
        API->>DB: Reorder affected columns in one transaction
        DB-->>API: Persisted task
        API-->>UI: 200 with new column and position
        UI->>API: Refresh project, workspace, members, columns and tasks
        UI-->>User: Render the refreshed board
    else Insufficient workspace permissions
        API-->>UI: 403 Forbidden
        UI-->>User: Show the error
    end
```

The board and task list share the task store. During a refresh the board can temporarily disappear. Browser tests should wait for the destination card and confirm persistence after reload. See [testing](testing.md).

## Entity relationships

Selected fields from V1 and V2 are shown below. `AUTH_USERS` represents Supabase's `auth.users`. The remaining six tables live in `public`.

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : provisions
    PROFILES ||--o{ WORKSPACE_MEMBERS : joins
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : contains
    PROFILES o|--o{ WORKSPACES : creates
    WORKSPACES ||--o{ PROJECTS : contains
    PROFILES o|--o{ PROJECTS : creates
    PROJECTS ||--o{ BOARD_COLUMNS : orders
    PROJECTS ||--o{ TASKS : contains
    BOARD_COLUMNS ||--o{ TASKS : orders
    PROFILES o|--o{ TASKS : assigned
    PROFILES o|--o{ TASKS : creates
    AUTH_USERS {
        uuid id PK
        text email
    }
    PROFILES {
        uuid id PK, FK
        text full_name
        text username
        text avatar_url
    }
    WORKSPACES {
        uuid id PK
        text name
        text description
        uuid created_by FK
    }
    WORKSPACE_MEMBERS {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        text role
        timestamptz joined_at
    }
    PROJECTS {
        uuid id PK
        uuid workspace_id FK
        text name
        text description
        uuid created_by FK
    }
    BOARD_COLUMNS {
        uuid id PK
        uuid project_id FK
        text name
        int position
    }
    TASKS {
        uuid id PK
        uuid project_id FK
        uuid column_id FK
        uuid assignee_id FK
        uuid created_by FK
        text title
        text description
        text priority
        date due_date
        int position
    }
```

## Constraints that affect application behavior

- **Profiles.** An insert into `auth.users` triggers `handle_new_user()`, which creates a matching profile. The trigger handles new accounts only. Existing users may need a separate profile backfill.
- **Ownership.** The workspace service inserts an owner membership when creating a workspace. A partial unique index permits at most one owner. A separate unique constraint prevents duplicate membership for a user and workspace.
- **Ordering.** Column positions are unique within a project. Task positions are unique within a column. Both start at zero. The service temporarily moves records out of the final position range before assigning consecutive positions.
- **Consistency.** The composite foreign key `tasks(project_id, column_id)` references `board_columns(project_id, id)`. A task cannot point to a column in another project.
- **Deletion.** Workspace deletion cascades to memberships and projects. Project deletion cascades to columns and tasks. The column service rejects deletion of a nonempty column even though the database foreign key cascades. Profile deletion removes memberships and clears creator and assignee references.
- **Timestamps.** Database triggers update `updated_at` on profiles, workspaces, projects, columns and tasks.

## Access boundaries

The Angular interceptor attaches the session token only to requests under the configured API base URL. The backend validates issuer, audience and signature, then resolves the acting user from the JWT. Membership is checked on the server. See the [role matrix](../README.md#workspace-permissions).

The exported migrations do not declare row-level security policies. Spring authorization covers requests through the backend. Review Supabase Data API exposure, grants and policies separately for every exposed table before storing sensitive data. The export does not establish the live project's access settings.
