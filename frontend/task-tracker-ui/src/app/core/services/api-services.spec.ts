import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Observable } from 'rxjs';

import {
  ProfileService,
  WorkspaceService,
  WorkspaceMemberService,
  ProjectService,
  BoardColumnService,
  TaskService
} from './index';

import {
  WorkspaceRequest,
  ProjectRequest,
  BoardColumnRequest,
  TaskRequest,
  WorkspaceMemberRequest
} from '../models';

import { environment } from '../../../environments/environment';

describe('REST API services', () => {
  let http: HttpTestingController;

  const base = environment.apiBaseUrl;
  const workspaceId = 'workspace-1';
  const projectId = 'project-1';
  const columnId = 'column-1';
  const taskId = 'task-1';
  const userId = 'user-1';

  const workspace: WorkspaceRequest = {
    name: 'Test Workspace',
    description: 'Workspace description'
  };

  const project: ProjectRequest = {
    name: 'Test Project',
    description: 'Project description'
  };

  const column: BoardColumnRequest = {
    projectId,
    name: 'To Do',
    position: 0
  };

  const task: TaskRequest = {
    projectId,
    columnId,
    title: 'Test Task',
    priority: 'HIGH',
    position: 0
  };

  const member: WorkspaceMemberRequest = {
    userId,
    role: 'MEMBER'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function verifyRequest(
    source: Observable<unknown>,
    method: string,
    path: string,
    body?: unknown
  ): void {
    const response = method === 'DELETE'
      ? null
      : method === 'GET'
        ? []
        : { id: 'test-id' };

    let received: unknown;

    source.subscribe(value => {
      received = value;
    });

    const request = http.expectOne(`${base}${path}`);

    expect(request.request.method).toBe(method);

    if (body !== undefined) {
      expect(request.request.body).toEqual(body);
    } else {
      expect(request.request.body).toBeNull();
    }

    if (method === 'DELETE') {
      request.flush(null, {
        status: 204,
        statusText: 'No Content'
      });
    } else {
      request.flush(response);
    }

    expect(received).toEqual(response);
  }

  describe('ProfileService', () => {
    it('gets the current profile', () => {
      verifyRequest(
        TestBed.inject(ProfileService).getProfile(),
        'GET', '/profiles/me'
      );
    });

    it('updates the current profile', () => {
      const body = { fullName: 'Test User' };

      verifyRequest(
        TestBed.inject(ProfileService).updateProfile(body),
        'PUT', '/profiles/me', body
      );
    });
  });

  describe('WorkspaceService', () => {
    it('lists workspaces', () => {
      verifyRequest(
        TestBed.inject(WorkspaceService).getWorkspaces(),
        'GET', '/workspaces'
      );
    });

    it('gets a workspace', () => {
      verifyRequest(
        TestBed.inject(WorkspaceService).getWorkspace(workspaceId),
        'GET', `/workspaces/${workspaceId}`
      );
    });

    it('creates a workspace', () => {
      verifyRequest(
        TestBed.inject(WorkspaceService).createWorkspace(workspace),
        'POST', '/workspaces', workspace
      );
    });

    it('updates a workspace', () => {
      verifyRequest(
        TestBed.inject(WorkspaceService)
          .updateWorkspace(workspaceId, workspace),
        'PUT', `/workspaces/${workspaceId}`, workspace
      );
    });

    it('deletes a workspace', () => {
      verifyRequest(
        TestBed.inject(WorkspaceService).deleteWorkspace(workspaceId),
        'DELETE', `/workspaces/${workspaceId}`
      );
    });
  });

  describe('WorkspaceMemberService', () => {
    const path = `/workspaces/${workspaceId}/members`;

    it('lists members', () => {
      verifyRequest(
        TestBed.inject(WorkspaceMemberService).getMembers(workspaceId),
        'GET', path
      );
    });

    it('gets a member', () => {
      verifyRequest(
        TestBed.inject(WorkspaceMemberService)
          .getMember(workspaceId, userId),
        'GET', `${path}/${userId}`
      );
    });

    it('adds a member', () => {
      verifyRequest(
        TestBed.inject(WorkspaceMemberService)
          .addMember(workspaceId, member),
        'POST', path, member
      );
    });

    it('adds a registered member by email', () => {
      const body = {
        email: 'member@example.com',
        role: 'MEMBER'
      } as const;

      verifyRequest(
        TestBed.inject(WorkspaceMemberService)
          .addMemberByEmail(workspaceId, body),
        'POST', `${path}/by-email`, body
      );
    });

    it('returns profile name from email membership creation', () => {
      const body = {
        email: 'viewer@example.com',
        role: 'VIEWER'
      } as const;

      const response = {
        id: 'membership-1',
        workspaceId,
        userId,
        role: 'VIEWER',
        fullName: 'Test Viewer',
        joinedAt: '2026-12-14T00:00:00Z'
      };

      let received: unknown;

      TestBed.inject(WorkspaceMemberService)
        .addMemberByEmail(workspaceId, body)
        .subscribe(value => received = value);

      const request = http.expectOne(
        `${base}${path}/by-email`
      );

      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(body);

      request.flush(response, {
        status: 201,
        statusText: 'Created'
      });

      expect(received).toEqual(response);
    });

    it('propagates duplicate email membership errors', () => {
      let status: number | undefined;

      TestBed.inject(WorkspaceMemberService)
        .addMemberByEmail(workspaceId, {
          email: 'existing@example.com',
          role: 'MEMBER'
        })
        .subscribe({
          error: error => status = error.status
        });

      const request = http.expectOne(
        `${base}${path}/by-email`
      );

      request.flush(
        { message: 'Member already exists' },
        { status: 409, statusText: 'Conflict' }
      );

      expect(status).toBe(409);
    });

    it('updates a member role', () => {
      const body = { role: 'ADMIN' } as const;

      verifyRequest(
        TestBed.inject(WorkspaceMemberService)
          .updateRole(workspaceId, userId, body),
        'PATCH', `${path}/${userId}/role`, body
      );
    });

    it('removes a member', () => {
      verifyRequest(
        TestBed.inject(WorkspaceMemberService)
          .removeMember(workspaceId, userId),
        'DELETE', `${path}/${userId}`
      );
    });
  });

  describe('ProjectService', () => {
    it('lists projects', () => {
      verifyRequest(
        TestBed.inject(ProjectService).getProjects(workspaceId),
        'GET', `/workspaces/${workspaceId}/projects`
      );
    });

    it('gets a project', () => {
      verifyRequest(
        TestBed.inject(ProjectService).getProject(projectId),
        'GET', `/projects/${projectId}`
      );
    });

    it('creates a project', () => {
      verifyRequest(
        TestBed.inject(ProjectService)
          .createProject(workspaceId, project),
        'POST', `/workspaces/${workspaceId}/projects`, project
      );
    });

    it('updates a project', () => {
      verifyRequest(
        TestBed.inject(ProjectService)
          .updateProject(projectId, project),
        'PUT', `/projects/${projectId}`, project
      );
    });

    it('deletes a project', () => {
      verifyRequest(
        TestBed.inject(ProjectService).deleteProject(projectId),
        'DELETE', `/projects/${projectId}`
      );
    });
  });

  describe('BoardColumnService', () => {
    it('lists project columns', () => {
      verifyRequest(
        TestBed.inject(BoardColumnService).getColumns(projectId),
        'GET', `/projects/${projectId}/columns`
      );
    });

    it('gets a column', () => {
      verifyRequest(
        TestBed.inject(BoardColumnService).getColumn(columnId),
        'GET', `/columns/${columnId}`
      );
    });

    it('creates a column', () => {
      verifyRequest(
        TestBed.inject(BoardColumnService).createColumn(column),
        'POST', '/columns', column
      );
    });

    it('updates a column', () => {
      verifyRequest(
        TestBed.inject(BoardColumnService)
          .updateColumn(columnId, column),
        'PUT', `/columns/${columnId}`, column
      );
    });

    it('deletes a column', () => {
      verifyRequest(
        TestBed.inject(BoardColumnService)
          .deleteColumn(projectId, columnId),
        'DELETE', `/projects/${projectId}/columns/${columnId}`
      );
    });
  });

  describe('TaskService', () => {
    it('lists project tasks', () => {
      verifyRequest(
        TestBed.inject(TaskService).getProjectTasks(projectId),
        'GET', `/projects/${projectId}/tasks`
      );
    });

    it('lists column tasks', () => {
      verifyRequest(
        TestBed.inject(TaskService).getColumnTasks(columnId),
        'GET', `/columns/${columnId}/tasks`
      );
    });

    it('gets a task', () => {
      verifyRequest(
        TestBed.inject(TaskService).getTask(taskId),
        'GET', `/tasks/${taskId}`
      );
    });

    it('creates a task', () => {
      verifyRequest(
        TestBed.inject(TaskService).createTask(task),
        'POST', '/tasks', task
      );
    });

    it('updates a task', () => {
      verifyRequest(
        TestBed.inject(TaskService).updateTask(taskId, task),
        'PUT', `/tasks/${taskId}`, task
      );
    });

    it('deletes a task', () => {
      verifyRequest(
        TestBed.inject(TaskService).deleteTask(projectId, taskId),
        'DELETE', `/projects/${projectId}/tasks/${taskId}`
      );
    });
  });
});
