# Frontend Project Management

## Overview

Phase 4.5 implements workspace-scoped project management
using Angular, Spring Boot REST APIs and Supabase authentication.

## Implemented Features

- Workspace-scoped project listing
- Project search by name and description
- Project creation and editing
- Project deletion with confirmation
- Dedicated project details page
- Board column overview
- Task count display
- Recent projects on workspace overview
- Direct project creation from workspace overview
- Loading, empty and error states
- Responsive layouts and light/dark themes
- Success and error notifications

## State Management

ProjectStore uses Angular signals to manage:

- Current workspace
- Workspace membership role
- Project collection
- Loading and error states
- Project permissions
- Search and recent projects

Request identifiers prevent outdated requests from
overwriting newer workspace state.

Cached data is scoped to the authenticated user.
Mismatched workspace and membership responses are rejected.

## Permission Matrix

| Operation | OWNER | ADMIN | MEMBER | VIEWER |
|-----------|-------|-------|--------|--------|
| View projects | Yes | Yes | Yes | Yes |
| Create projects | Yes | Yes | No | No |
| Edit projects | Yes | Yes | No | No |
| Delete projects | Yes | Yes | No | No |

Frontend permissions improve the user experience.
Backend authorization remains the primary security boundary.

## Validation

- Project name is required.
- Whitespace-only names are rejected.
- Maximum frontend name length: 100 characters.
- Maximum frontend description length: 1000 characters.
- Names and descriptions are trimmed.
- Empty descriptions are submitted as null.
- Duplicate submissions are prevented while saving.

## Default Board Structure

New projects automatically receive three backend-created columns:

1. To Do
2. In Progress
3. Done

## Routes

- /workspaces/:workspaceId/projects
- /projects/:projectId
- /projects/:projectId/board
- /projects/:projectId/tasks

Board and task management functionality will be completed
during Phase 4.7.

## Automated Testing

Project management test suites:

| Suite | Expected Tests |
|-------|----------------|
| Project permissions | 28 |
| ProjectStore including security tests | 37 |
| Project creation and editing dialog | 32 |
| Project integration | 20 |
| Total project-specific tests | 117 |

The previous regression confirmed 384 frontend tests passed.

The final automated batch added eight security tests and
completed successfully.

Expected final frontend test count: 392.
Previously verified backend test count: 242.
Expected combined test count: 634.

Final verification completed:

- TypeScript compilation
- Frontend regression tests
- Production build
- Git diff validation

## Manual Verification

All nine final manual checks passed:

- Project creation from workspace overview
- Existing project editing
- Project search
- Deletion cancellation
- Temporary project creation and deletion
- Browser refresh and persistence
- Logout and login
- Project navigation and counts
- Mobile layout and both themes

## Known Limitations and Future Work

- Live ADMIN, MEMBER and VIEWER authorization testing
  is scheduled for Phase 4.6.
- Automated permission tests use mocked services.
- Rapid authentication transitions require further review.
- Membership changes are reflected after refreshing data.
- Project statistics currently use collection responses.
- Board and task management are scheduled for Phase 4.7.
- Global dashboard project statistics remain future work.
- Mobile navigation focus warning and bundle optimization
  are scheduled for Phase 4.8.

## Phase Status

Project management implementation and testing completed.
