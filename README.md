# Team Task Tracker

[Open the app](https://team-task-tracker-flax-rho.vercel.app/) · [API health](https://team-task-tracker-backend-1k5l.onrender.com/actuator/health) · [Local setup](docs/setup.md) · [REST API](docs/api.md)

Team Task Tracker lets teams organize work into private workspaces and projects. Each project has a searchable task list and a Kanban board. Moving a card updates the same task you see in the list.

<!-- tracker-preview:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/11-dark-mode.png">
  <img alt="Customer Analytics Platform board with tasks in To Do, In Progress and Done" src="docs/screenshots/07-kanban-board.png" width="100%">
</picture>

*The board and screenshots below use fictional team data.*

<details>
<summary>Explore the dashboard, task list, workspace roles and mobile layout</summary>

### Dashboard

![Workspace totals, assigned tasks and upcoming deadlines](docs/screenshots/02-dashboard.png)

### Task list

![Project tasks with priority, column and assignee filters](docs/screenshots/08-tasks.png)

### Workspace members

![Workspace owner, admin, member and viewer with role controls](docs/screenshots/09-members.png)

### Mobile dashboard

<img src="docs/screenshots/12-mobile-dashboard.png" alt="Dashboard with stacked workspace and task summaries on a phone" width="320">

</details>
<!-- tracker-preview:end -->

## Try a project

1. Register or sign in, then create a workspace. Its creator becomes the owner.
2. Add a teammate by their verified account email and choose a workspace role.
3. Create a project. It starts with **To Do**, **In Progress** and **Done**.
4. Add a task with an assignee, priority and due date. Move it by dragging the card or using its **Move to** menu.
5. Open the task list, filter by priority or assignee, and confirm the new column. Refresh to verify that the move persisted.

## How it works

```mermaid
flowchart LR
  UI["Angular 22 · Vercel"] -->|Sign in| AUTH["Supabase Auth"]
  AUTH -->|Session| UI
  UI -->|HTTPS + bearer token| API["Spring Boot 4.2 · Render"]
  API -->|Signing keys| AUTH
  API -->|JPA / JDBC| DB[("PostgreSQL 17 · Supabase")]
```

The browser signs in through Supabase. Spring Security validates the access token, then the service layer checks membership in the requested workspace. A user can manage one workspace and have read-only access to another.

### Workspace permissions

| Action | Owner | Admin | Member | Viewer |
|---|:---:|:---:|:---:|:---:|
| View members, projects and tasks | Yes | Yes | Yes | Yes |
| Create, edit and move tasks | Yes | Yes | Yes | — |
| Delete tasks or manage columns | Yes | Yes | — | — |
| Edit workspace or manage projects | Yes | Yes | — | — |
| Manage members and viewers | Yes | Yes | — | — |
| Assign or manage admins | Yes | — | — | — |
| Delete workspace | Yes | — | — | — |

The membership API protects the owner from removal or role changes. An authenticated user outside a workspace cannot read its projects or tasks.

### Engineering highlights

- **Ordered boards.** The backend updates task positions inside a transaction. A composite foreign key keeps each task in a column that belongs to its project.
- **Account changes.** The Angular interceptor checks the active identity again after authentication initializes. The task store discards stale responses when the user or project changes.
- **Two ways to work.** The board supports movement and reordering. The list supports search, filtering and sorting. Both views use the same project data.

## Run locally

Use JDK 21, Node.js 24.15+, npm and a dedicated development Supabase project. Follow the [setup guide](docs/setup.md) before starting either process. The API defaults to `http://localhost:8081` and the UI to `http://localhost:4200`.

| Directory | Contents |
|---|---|
| [backend](backend/) | Spring Boot, Spring Security, JPA, Flyway migrations, Maven wrapper and Dockerfile |
| [frontend/task-tracker-ui](frontend/task-tracker-ui/) | Angular, TypeScript, SCSS, Angular CDK, Vitest and Playwright |
| [docs](docs/) | Architecture, domain rules, setup and verification guides |

## Documentation

| Start here | More detail |
|---|---|
| [Architecture and database diagram](docs/architecture.md) | [Frontend architecture](docs/frontend-architecture.md) · [Design system](docs/frontend-design-system.md) |
| [API reference](docs/api.md) | [REST security](docs/rest-api-security.md) · [Frontend authentication](docs/frontend-authentication.md) |
| [Setup and deployment](docs/setup.md) | [Testing and release checks](docs/testing.md) |
| [Workspaces](docs/frontend-workspace-management.md) | [Projects](docs/frontend-project-management.md) · [Tasks](docs/frontend-task-management.md) |
