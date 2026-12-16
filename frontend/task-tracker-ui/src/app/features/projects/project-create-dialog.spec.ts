import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { ProjectCreateDialog } from './project-create-dialog';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { ProjectStore } from '../../core/services/project.store';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';

import type {
  Project,
  WorkspaceRole
} from '../../core/models';

describe('ProjectCreateDialog', () => {
  const workspaceId = 'workspace-1';
  const date = '2026-12-14T00:00:00Z';

  const project: Project = {
    id: 'project-1',
    workspaceId,
    name: 'Website Redesign',
    description: 'Original description',
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  const userId = signal<string | null>('user-1');
  const activeWorkspace = signal<string | null>(workspaceId);
  const canCreate = signal(true);

  const api = {
    createProject: vi.fn(),
    updateProject: vi.fn()
  };

  const members = {
    getMember: vi.fn()
  };

  const dialogRef = {
    close: vi.fn(),
    disableClose: false
  };

  function membership(role: WorkspaceRole = 'OWNER') {
    return {
      id: 'membership-1',
      workspaceId,
      userId: 'user-1',
      role,
      joinedAt: date
    };
  }

  const identityVersion = signal(0);

  beforeEach(() => {
    identityVersion.set(0);
    vi.resetAllMocks();

    userId.set('user-1');
    activeWorkspace.set(workspaceId);
    canCreate.set(true);

    dialogRef.disableClose = false;

    api.createProject.mockReturnValue(of(project));
    api.updateProject.mockReturnValue(of(project));

    members.getMember.mockReturnValue(
      of(membership())
    );
  });

  async function createDialog(existing?: Project) {
    await TestBed.configureTestingModule({
      imports: [ProjectCreateDialog],
      providers: [
        {
          provide: AuthService,
          useValue: { userId, identityVersion }
        },
        {
          provide: ProjectService,
          useValue: api
        },
        {
          provide: WorkspaceMemberService,
          useValue: members
        },
        {
          provide: ProjectStore,
          useValue: {
            canCreate,
            workspaceId: activeWorkspace
          }
        },
        {
          provide: DialogRef,
          useValue: dialogRef
        },
        {
          provide: DIALOG_DATA,
          useValue: {
            workspaceId,
            workspaceName: 'Engineering',
            project: existing
          }
        }
      ]
    }).compileComponents();

    const fixture =
      TestBed.createComponent(ProjectCreateDialog);

    fixture.detectChanges();

    return {
      fixture,
      component: fixture.componentInstance
    };
  }

  it('opens in creation mode', async () => {
    const { component } = await createDialog();

    expect(component.editing).toBe(false);
    expect(component.form.controls.name.value).toBe('');
    expect(component.saving()).toBe(false);
  });

  it('renders the creation heading', async () => {
    const { fixture } = await createDialog();

    expect(fixture.nativeElement.textContent)
      .toContain('Create project');
  });

  it('opens in editing mode with existing values', async () => {
    const { component } = await createDialog(project);

    expect(component.editing).toBe(true);
    expect(component.form.controls.name.value)
      .toBe(project.name);

    expect(component.form.controls.description.value)
      .toBe(project.description);
  });

  it('renders the editing heading', async () => {
    const { fixture } = await createDialog(project);

    expect(fixture.nativeElement.textContent)
      .toContain('Edit project');
  });

  it.each(['', '   ', 'a'.repeat(101)])(
    'rejects invalid project names',
    async name => {
      const { component } = await createDialog();

      component.form.controls.name.setValue(name);

      await component.submit();

      expect(component.form.invalid).toBe(true);
      expect(api.createProject).not.toHaveBeenCalled();
    }
  );

  it('rejects excessively long descriptions', async () => {
    const { component } = await createDialog();

    component.form.setValue({
      name: 'Valid project',
      description: 'a'.repeat(1001)
    });

    await component.submit();

    expect(component.form.invalid).toBe(true);
    expect(api.createProject).not.toHaveBeenCalled();
  });

  it('creates a project with trimmed values', async () => {
    const { component } = await createDialog();

    component.form.setValue({
      name: '  Website Redesign  ',
      description: '  New description  '
    });

    await component.submit();

    expect(api.createProject).toHaveBeenCalledWith(
      workspaceId,
      {
        name: 'Website Redesign',
        description: 'New description'
      }
    );

    expect(dialogRef.close).toHaveBeenCalledWith(project);
  });

  it('converts blank descriptions to null', async () => {
    const { component } = await createDialog();

    component.form.setValue({
      name: 'New project',
      description: '   '
    });

    await component.submit();

    expect(api.createProject).toHaveBeenCalledWith(
      workspaceId,
      {
        name: 'New project',
        description: null
      }
    );
  });

  it('updates an existing project instead of creating one', async () => {
    const { component } = await createDialog(project);

    component.form.controls.name.setValue('Updated project');

    await component.submit();

    expect(api.updateProject).toHaveBeenCalledWith(
      project.id,
      {
        name: 'Updated project',
        description: project.description
      }
    );

    expect(api.createProject).not.toHaveBeenCalled();
    expect(dialogRef.close).toHaveBeenCalledWith(project);
  });

  it('cancels without saving', async () => {
    const { component } = await createDialog();

    component.cancel();

    expect(dialogRef.close).toHaveBeenCalled();
    expect(api.createProject).not.toHaveBeenCalled();
    expect(api.updateProject).not.toHaveBeenCalled();
  });

  it('rejects creation without store permission', async () => {
    const { component } = await createDialog();

    canCreate.set(false);
    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(api.createProject).not.toHaveBeenCalled();
  });

  it('rejects creation after workspace change', async () => {
    const { component } = await createDialog();

    activeWorkspace.set('other-workspace');
    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(api.createProject).not.toHaveBeenCalled();
  });

  it.each(['MEMBER', 'VIEWER'] as const)(
    'rejects creation for %s',
    async role => {
      members.getMember.mockReturnValue(
        of(membership(role))
      );

      const { component } = await createDialog();

      component.form.controls.name.setValue('New project');

      await component.submit();

      expect(api.createProject).not.toHaveBeenCalled();
      expect(component.error()).not.toBe('');
    }
  );

  it.each(['MEMBER', 'VIEWER'] as const)(
    'rejects editing for %s',
    async role => {
      members.getMember.mockReturnValue(
        of(membership(role))
      );

      const { component } = await createDialog(project);

      await component.submit();

      expect(api.updateProject).not.toHaveBeenCalled();
      expect(component.error()).not.toBe('');
    }
  );

  it('allows ADMIN to create projects', async () => {
    members.getMember.mockReturnValue(
      of(membership('ADMIN'))
    );

    const { component } = await createDialog();

    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(api.createProject).toHaveBeenCalledTimes(1);
  });

  it('rejects mismatched membership', async () => {
    members.getMember.mockReturnValue(
      of({
        ...membership(),
        workspaceId: 'other-workspace'
      })
    );

    const { component } = await createDialog();

    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(api.createProject).not.toHaveBeenCalled();
  });

  it('rejects submission after logout', async () => {
    const { component } = await createDialog();

    userId.set(null);

    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(api.createProject).not.toHaveBeenCalled();
  });

  it('rejects submission after account change', async () => {
    const { component } = await createDialog();

    userId.set('another-user');

    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(api.createProject).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions while saving', async () => {
    const response = new Subject<Project>();

    api.createProject.mockReturnValue(response);

    const { component } = await createDialog();

    component.form.controls.name.setValue('New project');

    const pending = component.submit();

    expect(component.saving()).toBe(true);
    expect(dialogRef.disableClose).toBe(true);

    await component.submit();

    component.cancel();

    expect(dialogRef.close).not.toHaveBeenCalled();

    await Promise.resolve();

    expect(api.createProject).toHaveBeenCalledTimes(1);

    response.next(project);
    response.complete();

    await pending;

    expect(component.saving()).toBe(false);
    expect(dialogRef.disableClose).toBe(false);
  });

  it.each([
    [0, 'Unable to connect to the server.'],
    [400, 'Please check your project details.'],
    [401, 'Your session has expired. Please sign in again.'],
    [403, 'Only workspace owners and admins can save projects.'],
    [404, 'The workspace could not be found.'],
    [409, 'The project conflicts with existing data.'],
    [500, 'Unable to save the project. Please try again.']
  ] as const)(
    'handles API error %s',
    async (status, message) => {
      api.createProject.mockReturnValue(
        throwError(() => new HttpErrorResponse({
          status
        }))
      );

      const { component } = await createDialog();

      component.form.controls.name.setValue('New project');

      await component.submit();

      expect(component.error()).toBe(message);
      expect(component.saving()).toBe(false);
      expect(dialogRef.disableClose).toBe(false);
      expect(dialogRef.close).not.toHaveBeenCalled();
    }
  );

  it('allows retry after an API failure', async () => {
    api.createProject.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({
        status: 500
      }))
    );

    const { component } = await createDialog();

    component.form.controls.name.setValue('New project');

    await component.submit();

    expect(component.error()).not.toBe('');

    await component.submit();

    expect(component.error()).toBe('');
    expect(dialogRef.close).toHaveBeenCalledWith(project);
  });

  it('does not return saved project after account change', async () => {
    const response = new Subject<Project>();

    api.createProject.mockReturnValue(response);

    const { component } = await createDialog();

    component.form.controls.name.setValue('New project');

    const pending = component.submit();

    await Promise.resolve();

    userId.set('another-user');

    response.next(project);
    response.complete();

    await pending;

    expect(dialogRef.close).toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalledWith(project);
  });

  it('blocks a dialog opened in an earlier session', async () => {
    const { component } = await createDialog();
    component.form.controls.name.setValue('New Project');
    identityVersion.update(v => v + 1);
    await component.submit();
    expect(members.getMember).not.toHaveBeenCalled();
    expect(api.createProject).not.toHaveBeenCalled();
  });
  it('blocks a write if membership changes while checking permissions', async () => {
    const { component } = await createDialog();
    component.form.controls.name.setValue('New Project');
    members.getMember.mockReturnValue(of(membership('VIEWER')));
    await component.submit();
    expect(api.createProject).not.toHaveBeenCalled();
    expect(component.error()).not.toBe('');
  });
});
