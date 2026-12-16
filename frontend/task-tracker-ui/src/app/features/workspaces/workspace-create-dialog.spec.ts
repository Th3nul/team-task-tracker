import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';

import {
  describe,
  it,
  expect,
  vi,
  afterEach
} from 'vitest';

import { WorkspaceCreateDialog } from './workspace-create-dialog';
import { WorkspaceService } from '../../core/services/workspace.service';
import { AuthService } from '../../core/auth/auth.service';
import type { Workspace } from '../../core/models';

describe('WorkspaceCreateDialog', () => {
  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering Team',
    description: 'Software development',
    createdBy: 'user-1',
    createdAt: '2026-12-14T00:00:00Z',
    updatedAt: '2026-12-14T00:00:00Z'
  };

  function setup(existing: Workspace | null = null) {
    const userId = signal<string | null>('user-1');
    const identityVersion = signal(0);

    const api = {
      createWorkspace: vi.fn().mockReturnValue(of(workspace)),
      updateWorkspace: vi.fn().mockReturnValue(of(workspace))
    };

    const dialogRef = {
      close: vi.fn(),
      disableClose: false
    };

    TestBed.configureTestingModule({
      imports: [WorkspaceCreateDialog],
      providers: [
        { provide: AuthService, useValue: { userId, identityVersion } },
        { provide: WorkspaceService, useValue: api },
        { provide: DialogRef, useValue: dialogRef },
        { provide: DIALOG_DATA, useValue: existing }
      ]
    });

    const fixture = TestBed.createComponent(
      WorkspaceCreateDialog
    );

    fixture.detectChanges();

    return {
      fixture,
      component: fixture.componentInstance,
      api,
      dialogRef,
      userId, identityVersion
    };
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('starts in creation mode', () => {
    const { component } = setup();

    expect(component.editing).toBe(false);
    expect(component.form.controls.name.value).toBe('');
    expect(component.form.controls.description.value).toBe('');
    expect(component.saving()).toBe(false);
  });

  it('starts in editing mode with existing values', () => {
    const { component } = setup(workspace);

    expect(component.editing).toBe(true);

    expect(component.form.getRawValue()).toEqual({
      name: workspace.name,
      description: workspace.description
    });
  });

  it('renders the creation heading', () => {
    const { fixture } = setup();

    expect(
      fixture.nativeElement.querySelector('h2').textContent
    ).toContain('Create workspace');
  });

  it('renders the editing heading', () => {
    const { fixture } = setup(workspace);

    expect(
      fixture.nativeElement.querySelector('h2').textContent
    ).toContain('Edit workspace');
  });

  it('handles an existing null description', () => {
    const { component } = setup({
      ...workspace,
      description: null
    });

    expect(component.form.controls.description.value)
      .toBe('');
  });

  it('rejects an empty name', async () => {
    const { component, api } = setup();

    await component.submit();

    expect(component.form.invalid).toBe(true);
    expect(component.form.controls.name.touched).toBe(true);
    expect(api.createWorkspace).not.toHaveBeenCalled();
  });

  it('rejects whitespace-only names', async () => {
    const { component, api } = setup();

    component.form.controls.name.setValue('   ');

    await component.submit();

    expect(component.form.invalid).toBe(true);
    expect(api.createWorkspace).not.toHaveBeenCalled();
  });

  it('rejects names longer than 100 characters', () => {
    const { component } = setup();

    component.form.controls.name.setValue('a'.repeat(101));

    expect(component.form.controls.name.invalid).toBe(true);
  });

  it('accepts a 100-character name', () => {
    const { component } = setup();

    component.form.controls.name.setValue('a'.repeat(100));

    expect(component.form.controls.name.valid).toBe(true);
  });

  it('rejects descriptions longer than 1000 characters', () => {
    const { component } = setup();

    component.form.controls.description.setValue(
      'a'.repeat(1001)
    );

    expect(component.form.controls.description.invalid)
      .toBe(true);
  });

  it('accepts a 1000-character description', () => {
    const { component } = setup();

    component.form.controls.description.setValue(
      'a'.repeat(1000)
    );

    expect(component.form.controls.description.valid)
      .toBe(true);
  });

  it('creates a workspace with trimmed values', async () => {
    const { component, api, dialogRef } = setup();

    component.form.setValue({
      name: '  Engineering Team  ',
      description: '  Software development  '
    });

    await component.submit();

    expect(api.createWorkspace).toHaveBeenCalledWith({
      name: 'Engineering Team',
      description: 'Software development'
    });

    expect(api.updateWorkspace).not.toHaveBeenCalled();
    expect(dialogRef.close).toHaveBeenCalledWith(workspace);
    expect(component.saving()).toBe(false);
  });

  it('converts an empty description to null', async () => {
    const { component, api } = setup();

    component.form.setValue({
      name: 'Engineering Team',
      description: '   '
    });

    await component.submit();

    expect(api.createWorkspace).toHaveBeenCalledWith({
      name: 'Engineering Team',
      description: null
    });
  });

  it('updates an existing workspace', async () => {
    const { component, api, dialogRef } = setup(workspace);

    const updated = {
      ...workspace,
      name: 'Updated Team'
    };

    api.updateWorkspace.mockReturnValue(of(updated));

    component.form.controls.name.setValue('Updated Team');

    await component.submit();

    expect(api.updateWorkspace).toHaveBeenCalledWith(
      workspace.id,
      {
        name: 'Updated Team',
        description: workspace.description
      }
    );

    expect(api.createWorkspace).not.toHaveBeenCalled();
    expect(dialogRef.close).toHaveBeenCalledWith(updated);
  });

  it('cancels without creating a workspace', () => {
    const { component, api, dialogRef } = setup();

    component.cancel();

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(api.createWorkspace).not.toHaveBeenCalled();
  });

  it('cancels editing without updating a workspace', () => {
    const { component, api, dialogRef } = setup(workspace);

    component.form.controls.name.setValue('Changed name');
    component.cancel();

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(api.updateWorkspace).not.toHaveBeenCalled();
  });

  it('requires authentication before submission', async () => {
    const { component, api, userId } = setup();

    userId.set(null);
    component.form.controls.name.setValue('Test Team');

    await component.submit();

    expect(api.createWorkspace).not.toHaveBeenCalled();
    expect(component.error()).toBe('Please sign in again.');
  });

  it('prevents duplicate submissions', async () => {
    const { component, api } = setup();
    const response = new Subject<Workspace>();

    api.createWorkspace.mockReturnValue(response);

    component.form.controls.name.setValue('Test Team');

    const pending = component.submit();

    await component.submit();

    expect(api.createWorkspace).toHaveBeenCalledOnce();

    response.next(workspace);
    response.complete();

    await pending;
  });

  it('prevents closing while saving', async () => {
    const { component, api, dialogRef } = setup();
    const response = new Subject<Workspace>();

    api.createWorkspace.mockReturnValue(response);

    component.form.controls.name.setValue('Test Team');

    const pending = component.submit();

    expect(component.saving()).toBe(true);
    expect(dialogRef.disableClose).toBe(true);

    component.cancel();

    expect(dialogRef.close).not.toHaveBeenCalled();

    response.next(workspace);
    response.complete();

    await pending;

    expect(component.saving()).toBe(false);
    expect(dialogRef.disableClose).toBe(false);
  });

  const errors = [
    {
      status: 0,
      message: 'Unable to connect to the server.'
    },
    {
      status: 401,
      message: 'Your session has expired. Please sign in again.'
    },
    {
      status: 403,
      message: 'You do not have permission to save this workspace.'
    },
    {
      status: 500,
      message: 'Unable to save workspace. Please try again.'
    }
  ];

  for (const entry of errors) {
    it(`handles HTTP ${entry.status} errors`, async () => {
      const { component, api, dialogRef } = setup();

      component.form.controls.name.setValue('Test Team');

      api.createWorkspace.mockReturnValue(
        throwError(() => new HttpErrorResponse({
          status: entry.status
        }))
      );

      await component.submit();

      expect(component.error()).toBe(entry.message);
      expect(component.saving()).toBe(false);
      expect(dialogRef.disableClose).toBe(false);
      expect(dialogRef.close).not.toHaveBeenCalled();
    });
  }

  it('handles unexpected errors', async () => {
    const { component, api } = setup();

    component.form.controls.name.setValue('Test Team');

    api.createWorkspace.mockReturnValue(
      throwError(() => new Error('Unexpected failure'))
    );

    await component.submit();

    expect(component.error()).toBe(
      'Unable to save workspace. Please try again.'
    );
  });

  it('allows retrying after a failed submission', async () => {
    const { component, api, dialogRef } = setup();

    component.form.controls.name.setValue('Test Team');

    api.createWorkspace.mockReturnValueOnce(
      throwError(() => new Error('Request failed'))
    );

    await component.submit();

    expect(component.error()).not.toBe('');

    await component.submit();

    expect(component.error()).toBe('');
    expect(dialogRef.close).toHaveBeenCalledWith(workspace);
  });

  it('does not return workspace data after account changes', async () => {
    const { component, api, dialogRef, userId } = setup();
    const response = new Subject<Workspace>();

    api.createWorkspace.mockReturnValue(response);

    component.form.controls.name.setValue('Test Team');

    const pending = component.submit();

    userId.set('another-user');

    response.next(workspace);
    response.complete();

    await pending;

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(dialogRef.close).toHaveBeenCalledWith();
    expect(dialogRef.close).not.toHaveBeenCalledWith(workspace);
  });

  it('blocks a dialog opened in an earlier session', async () => {
    const { component, api, identityVersion } = setup();
    component.form.controls.name.setValue('New Workspace');
    identityVersion.update(v => v + 1);
    await component.submit();
    expect(api.createWorkspace).not.toHaveBeenCalled();
  });
});
