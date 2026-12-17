# REST API

[Overview](../README.md) · [Security details](rest-api-security.md) · [Request and response DTOs](../backend/src/main/java/com/thenul/backend/dto/)

| Target | Base URL |
|---|---|
| Local | `http://localhost:8081/api/v1` |
| Hosted | `https://team-task-tracker-backend-1k5l.onrender.com/api/v1` |

Send `Authorization: Bearer <Supabase access token>` on API requests. Use `Content-Type: application/json` for request bodies. The public `GET /actuator/health` endpoint is outside the API prefix. Registration and login use Supabase Auth.

## Reading the tables

The 29 operations below use paths relative to the base URL. Replace each placeholder with a UUID. **Self** refers to the authenticated profile. **Signed in** allows any authenticated account, with workspace listings scoped to that account. **Read** means any workspace role. **Write** includes owners, admins and members. **Manage** includes owners and admins.

**Manage\*** has additional restrictions. Only owners can assign or manage administrators. Ownership cannot be assigned through these endpoints. A member path takes the user's ID, distinct from the membership row ID.

## Board columns

| Method | Path | Body | Success | Access |
|---|---|---|---|---|
| POST | `/columns` | `BoardColumnRequest` | 201 | Manage |
| GET | `/projects/{projectId}/columns` | — | 200 | Read |
| GET | `/columns/{columnId}` | — | 200 | Read |
| PUT | `/columns/{columnId}` | `BoardColumnRequest` | 200 | Manage |
| DELETE | `/projects/{projectId}/columns/{columnId}` | — | 204 | Manage |

## Profile

| Method | Path | Body | Success | Access |
|---|---|---|---|---|
| GET | `/profiles/me` | — | 200 | Self |
| PUT | `/profiles/me` | `ProfileRequest` | 200 | Self |

## Project

| Method | Path | Body | Success | Access |
|---|---|---|---|---|
| POST | `/workspaces/{workspaceId}/projects` | `ProjectRequest` | 201 | Manage |
| GET | `/workspaces/{workspaceId}/projects` | — | 200 | Read |
| GET | `/projects/{projectId}` | — | 200 | Read |
| PUT | `/projects/{projectId}` | `ProjectRequest` | 200 | Manage |
| DELETE | `/projects/{projectId}` | — | 204 | Manage |

## Task

| Method | Path | Body | Success | Access |
|---|---|---|---|---|
| POST | `/tasks` | `TaskRequest` | 201 | Write |
| GET | `/tasks/{taskId}` | — | 200 | Read |
| GET | `/projects/{projectId}/tasks` | — | 200 | Read |
| GET | `/columns/{columnId}/tasks` | — | 200 | Read |
| PUT | `/tasks/{taskId}` | `TaskRequest` | 200 | Write |
| DELETE | `/projects/{projectId}/tasks/{taskId}` | — | 204 | Manage |

## Workspace

| Method | Path | Body | Success | Access |
|---|---|---|---|---|
| POST | `/workspaces` | `WorkspaceRequest` | 201 | Signed in |
| GET | `/workspaces` | — | 200 | Signed in |
| GET | `/workspaces/{workspaceId}` | — | 200 | Read |
| PUT | `/workspaces/{workspaceId}` | `WorkspaceRequest` | 200 | Manage |
| DELETE | `/workspaces/{workspaceId}` | — | 204 | Owner |

## Workspace membership

| Method | Path | Body | Success | Access |
|---|---|---|---|---|
| POST | `/workspaces/{workspaceId}/members/by-email` | `AddMemberByEmailRequest` | 201 | Manage\* |
| POST | `/workspaces/{workspaceId}/members` | `WorkspaceMemberRequest` | 201 | Manage\* |
| GET | `/workspaces/{workspaceId}/members` | — | 200 | Read |
| GET | `/workspaces/{workspaceId}/members/{memberUserId}` | — | 200 | Read |
| PATCH | `/workspaces/{workspaceId}/members/{memberUserId}/role` | `UpdateRoleRequest` | 200 | Manage\* |
| DELETE | `/workspaces/{workspaceId}/members/{memberUserId}` | — | 204 | Manage\* |


## Example workflow

1. `POST /workspaces` with `{"name":"Release planning","description":"Team schedule"}`. Keep the response ID.
2. `POST /workspaces/{workspaceId}/projects` with `{"name":"December release"}`. Use the new project ID in `GET /projects/{projectId}/columns`.
3. Pick a column ID from that response. Substitute these two example UUIDs before sending `POST /tasks`.

```json
{
  "projectId": "11111111-1111-4111-8111-111111111111",
  "columnId": "22222222-2222-4222-8222-222222222222",
  "title": "Review release notes",
  "description": "Confirm the migration steps",
  "position": 0,
  "priority": "HIGH",
  "assigneeId": null,
  "dueDate": null
}
```

To move a task, use `PUT /tasks/{taskId}` with the complete editable task body. Change `columnId` and set `position` to a valid zero-based index in that column. Priority accepts `LOW`, `MEDIUM`, `HIGH` or `URGENT`. If specified, the assignee must belong to the workspace.

To add a verified account use `POST /workspaces/{workspaceId}/members/by-email` with `{"email":"teammate@example.com","role":"VIEWER"}`. To change that role send `{"role":"MEMBER"}` to the role PATCH endpoint.

## Diagnosing responses

| Status | Check |
|---|---|
| 400 | Required fields, position bounds, task or column constraints |
| 401 | Missing, invalid or expired access token |
| 403 | Workspace membership and permission for this action |
| 404 | Resource ID or verified account lookup |

A successful DELETE returns 204 with an empty body. Read the collection again to verify removal.
