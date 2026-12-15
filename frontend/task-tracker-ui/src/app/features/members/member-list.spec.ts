import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter
} from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MemberList } from './member-list';
import { AuthService } from '../../core/auth/auth.service';
import { MembershipStore } from '../../core/services/membership.store';
import { WorkspaceService } from '../../core/services/workspace.service';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import type {
  Workspace,
  WorkspaceMember,
  WorkspaceRole
} from '../../core/models';

describe('MemberList', () => {
  const date = '2026-12-14T00:00:00Z';

  const workspace: Workspace = {
    id: 'workspace-1',
    name: 'Engineering',
    description: null,
    createdBy: 'user-1',
    createdAt: date,
    updatedAt: date
  };

  function member(
    userId: string,
    role: WorkspaceRole,
    fullName: string | null
  ): WorkspaceMember {
    return {
      id: `membership-${userId}`,
      workspaceId: workspace.id,
      userId,
      role,
      fullName,
      joinedAt: date
    };
  }

  const owner = member('user-1', 'OWNER', 'Test Owner');
  const admin = member('user-2', 'ADMIN', 'Alex Admin');
  const contributor = member('user-3', 'MEMBER', 'Sam Developer');
  const viewer = member('user-4', 'VIEWER', 'Test Viewer');

  const roster = [owner, admin, contributor, viewer];

  const userId = signal<string | null>(owner.userId);
  const identityVersion = signal(0);

  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  const api = {
    getMembers: vi.fn(),
    addMemberByEmail: vi.fn(),
    updateRole: vi.fn(),
    removeMember: vi.fn()
  };

  const workspaces = {
    getWorkspace: vi.fn()
  };

  const dialogs = {
    confirm: vi.fn()
  };

  const toast = {
    success: vi.fn(),
    error: vi.fn()
  };

  beforeEach(() => {
    vi.resetAllMocks();
    identityVersion.set(0);

    userId.set(owner.userId);

    params = new BehaviorSubject(
      convertToParamMap({ workspaceId: workspace.id })
    );

    api.getMembers.mockReturnValue(of(roster));
    api.addMemberByEmail.mockReturnValue(of(contributor));
    api.updateRole.mockReturnValue(of(viewer));
    api.removeMember.mockReturnValue(of(undefined));

    workspaces.getWorkspace.mockReturnValue(of(workspace));

    dialogs.confirm.mockReturnValue(of(true));
  });

  async function createPage(actor = owner) {
    userId.set(actor.userId);

    await TestBed.configureTestingModule({
      imports: [MemberList],
      providers: [
        provideRouter([]),
        MembershipStore,
        { provide: AuthService, useValue: { userId, identityVersion } },
        { provide: WorkspaceService, useValue: workspaces },
        { provide: WorkspaceMemberService, useValue: api },
        { provide: DialogService, useValue: dialogs },
        { provide: ToastService, useValue: toast },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: params.asObservable(),
            snapshot: {
              paramMap: params.value
            }
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(MemberList);

    fixture.detectChanges();

    await fixture.whenStable();

    fixture.detectChanges();

    return {
      fixture,
      component: fixture.componentInstance,
      element: fixture.nativeElement as HTMLElement
    };
  }

  function roleEvent(role: WorkspaceRole): Event {
    const select = document.createElement('select');

    for (const value of ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']) {
      const option = document.createElement('option');
      option.value = value;
      select.appendChild(option);
    }

    select.value = role;

    return { target: select } as unknown as Event;
  }

  function fillForm(
    component: MemberList,
    email = 'new@example.com',
    role: WorkspaceRole = 'MEMBER'
  ) {
    component.openAdd();
    component.form.setValue({ email, role });
  }

  it('loads membership data from the route', async () => {
    const { component } = await createPage();

    expect(component.workspaceId()).toBe(workspace.id);
    expect(component.store.loaded()).toBe(true);
    expect(component.store.members()).toEqual(roster);

    expect(api.getMembers).toHaveBeenCalledWith(workspace.id);
  });

  it('renders the membership heading', async () => {
    const { element } = await createPage();

    expect(element.querySelector('h1')?.textContent)
      .toContain('Members');
  });

  it('renders the workspace name', async () => {
    const { element } = await createPage();

    expect(element.textContent).toContain('Engineering');
  });

  it('renders all four member rows', async () => {
    const { element } = await createPage();

    expect(element.querySelectorAll('.member-row'))
      .toHaveLength(4);
  });

  it('renders membership statistics', async () => {
    const { element } = await createPage();

    const values = Array.from(
      element.querySelectorAll('.stat strong')
    ).map(item => item.textContent?.trim());

    expect(values).toEqual(['4', '1', '1', '1']);
  });

  it('identifies the current user', async () => {
    const { element } = await createPage();

    expect(element.querySelectorAll('.you')).toHaveLength(1);
    expect(element.querySelector('.you')?.textContent)
      .toContain('(You)');
  });

  it('renders member names', async () => {
    const { element } = await createPage();

    expect(element.textContent).toContain('Sam Developer');
    expect(element.textContent).toContain('Alex Admin');
  });

  it('generates initials from profile names', async () => {
    const { component } = await createPage();

    expect(component.initials(contributor)).toBe('SD');
  });

  it('provides fallback names for missing profiles', async () => {
    const { component } = await createPage();

    expect(component.name({
      ...viewer,
      fullName: null
    })).toBe('User user-4');
  });

  it('trims profile names', async () => {
    const { component } = await createPage();

    expect(component.name({
      ...viewer,
      fullName: '  Test Viewer  '
    })).toBe('Test Viewer');
  });

  it.each([
    [owner, true, 3],
    [admin, true, 2],
    [contributor, false, 0],
    [viewer, false, 0]
  ] as const)(
    'renders correct controls for each workspace role',
    async (actor, allowed, manageable) => {
      const { element, component } = await createPage(actor);

      const addButton = Array.from(
        element.querySelectorAll('button')
      ).find(button =>
        button.textContent?.includes('+ Add member')
      );

      expect(Boolean(addButton)).toBe(allowed);

      expect(element.querySelectorAll('.member-actions select'))
        .toHaveLength(manageable);

      expect(element.querySelectorAll('.member-actions button'))
        .toHaveLength(manageable);

      expect(component.store.canManage()).toBe(allowed);
    }
  );

  it.each([contributor, viewer])(
    'renders read-only permission information',
    async actor => {
      const { element } = await createPage(actor);

      expect(element.textContent)
        .toContain('Read-only membership access.');
    }
  );

  it('searches members using the input event', async () => {
    const { element, fixture } = await createPage();

    const input = element.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;

    input.value = 'sam';

    input.dispatchEvent(new Event('input'));

    fixture.detectChanges();

    expect(element.querySelectorAll('.member-row'))
      .toHaveLength(1);

    expect(element.querySelector('.member-row')?.textContent)
      .toContain('Sam Developer');
  });

  it('filters members by role', async () => {
    const { element, fixture } = await createPage();

    const select = element.querySelector(
      '[aria-label="Filter by role"]'
    ) as HTMLSelectElement;

    select.value = 'ADMIN';

    select.dispatchEvent(new Event('change'));

    fixture.detectChanges();

    expect(element.querySelectorAll('.member-row'))
      .toHaveLength(1);

    expect(element.querySelector('.member-row')?.textContent)
      .toContain('Alex Admin');
  });

  it('combines search and role filtering', async () => {
    const { component } = await createPage();

    component.query.set('sam');
    component.roleFilter.set('VIEWER');

    expect(component.filteredMembers()).toEqual([]);
  });

  it('renders the empty search state', async () => {
    const { component, fixture, element } = await createPage();

    component.query.set('not-found');

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('No matching members');
  });

  it('clears search and role filters', async () => {
    const { component } = await createPage();

    component.query.set('sam');
    component.roleFilter.set('MEMBER');

    component.clearFilters();

    expect(component.query()).toBe('');
    expect(component.roleFilter()).toBe('ALL');
    expect(component.filteredMembers()).toEqual(roster);
  });

  it('opens the add member form', async () => {
    const { component, fixture, element } = await createPage();

    component.openAdd();

    fixture.detectChanges();

    expect(component.adding()).toBe(true);
    expect(element.querySelector('#member-email')).not.toBeNull();
  });

  it('renders owner assignable roles', async () => {
    const { component, fixture, element } = await createPage();

    component.openAdd();

    fixture.detectChanges();

    const roles = Array.from(
      element.querySelectorAll('#member-role option')
    ).map(option => (option as HTMLOptionElement).value);

    expect(roles).toEqual(['ADMIN', 'MEMBER', 'VIEWER']);
  });

  it('renders restricted admin assignable roles', async () => {
    const { component, fixture, element } = await createPage(admin);

    component.openAdd();

    fixture.detectChanges();

    const roles = Array.from(
      element.querySelectorAll('#member-role option')
    ).map(option => (option as HTMLOptionElement).value);

    expect(roles).toEqual(['MEMBER', 'VIEWER']);
  });

  it('cancels and resets the add form', async () => {
    const { component } = await createPage();

    fillForm(component);

    component.cancelAdd();

    expect(component.adding()).toBe(false);
    expect(component.form.controls.email.value).toBe('');
    expect(component.form.controls.role.value).toBe('MEMBER');
  });

  it.each([
    '',
    'invalid-email',
    'user@',
    'a'.repeat(255) + '@example.com'
  ])(
    'rejects invalid email input',
    async email => {
      const { component } = await createPage();

      fillForm(component, email);

      await component.addMember();

      expect(component.form.invalid).toBe(true);
      expect(api.addMemberByEmail).not.toHaveBeenCalled();
    }
  );

  it('renders email validation feedback', async () => {
    const { component, fixture, element } = await createPage();

    fillForm(component, 'invalid-email');

    await component.addMember();

    fixture.detectChanges();

    expect(element.textContent)
      .toContain('Enter a valid email address.');
  });

  it('adds a member using the email endpoint', async () => {
    const { component } = await createPage();

    fillForm(component);

    await component.addMember();

    expect(api.addMemberByEmail).toHaveBeenCalledWith(
      workspace.id,
      {
        email: 'new@example.com',
        role: 'MEMBER'
      }
    );

    expect(component.adding()).toBe(false);
    expect(component.busy()).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('Member added');
    expect(api.getMembers).toHaveBeenCalledTimes(2);
  });

  it('allows OWNER to add an administrator', async () => {
    const { component } = await createPage();

    fillForm(component, 'admin@example.com', 'ADMIN');

    await component.addMember();

    expect(api.addMemberByEmail).toHaveBeenCalledWith(
      workspace.id,
      { email: 'admin@example.com', role: 'ADMIN' }
    );
  });

  it('allows ADMIN to add a viewer', async () => {
    const { component } = await createPage(admin);

    fillForm(component, 'viewer@example.com', 'VIEWER');

    await component.addMember();

    expect(api.addMemberByEmail).toHaveBeenCalledWith(
      workspace.id,
      { email: 'viewer@example.com', role: 'VIEWER' }
    );
  });

  it('rejects ADMIN assigning ADMIN', async () => {
    const { component } = await createPage(admin);

    fillForm(component, 'admin@example.com', 'ADMIN');

    await component.addMember();

    expect(api.addMemberByEmail).not.toHaveBeenCalled();
    expect(component.actionError()).toContain('cannot assign');
  });

  it('rejects OWNER assignment', async () => {
    const { component } = await createPage();

    fillForm(component, 'owner@example.com', 'OWNER');

    await component.addMember();

    expect(api.addMemberByEmail).not.toHaveBeenCalled();
  });

  it.each([contributor, viewer])(
    'rejects add actions from read-only users',
    async actor => {
      const { component } = await createPage(actor);

      fillForm(component);

      await component.addMember();

      expect(component.adding()).toBe(false);
      expect(api.addMemberByEmail).not.toHaveBeenCalled();
    }
  );

  it('prevents duplicate add submissions', async () => {
    const response = new Subject<WorkspaceMember>();

    api.addMemberByEmail.mockReturnValue(response);

    const { component } = await createPage();

    fillForm(component);

    const pending = component.addMember();

    expect(component.busy()).toBe(true);

    await component.addMember();

    component.cancelAdd();

    expect(component.adding()).toBe(true);
    expect(api.addMemberByEmail).toHaveBeenCalledTimes(1);

    response.next(contributor);
    response.complete();

    await pending;

    expect(component.busy()).toBe(false);
  });

  it.each([
    [400, 'Please check'],
    [401, 'session has expired'],
    [403, 'do not have permission'],
    [404, 'could not be found'],
    [409, 'already a member'],
    [500, 'Unable to complete']
  ] as const)(
    'handles add member HTTP error %s',
    async (status, message) => {
      api.addMemberByEmail.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status }))
      );

      const { component } = await createPage();

      fillForm(component);

      await component.addMember();

      expect(component.actionError()).toContain(message);
      expect(component.busy()).toBe(false);
      expect(component.adding()).toBe(true);
      expect(toast.success).not.toHaveBeenCalled();
    }
  );

  it('allows retry after an add member failure', async () => {
    api.addMemberByEmail.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    const { component } = await createPage();

    fillForm(component);

    await component.addMember();

    expect(component.actionError()).not.toBe('');

    await component.addMember();

    expect(component.actionError()).toBe('');
    expect(component.adding()).toBe(false);
    expect(api.addMemberByEmail).toHaveBeenCalledTimes(2);
  });

  it('changes a member role after confirmation', async () => {
    const { component } = await createPage();

    await component.changeRole(
      contributor,
      roleEvent('VIEWER')
    );

    expect(dialogs.confirm).toHaveBeenCalled();

    expect(api.updateRole).toHaveBeenCalledWith(
      workspace.id,
      contributor.userId,
      { role: 'VIEWER' }
    );

    expect(toast.success)
      .toHaveBeenCalledWith('Member role updated');

    expect(api.getMembers).toHaveBeenCalledTimes(2);
  });

  it('does not change roles after cancellation', async () => {
    dialogs.confirm.mockReturnValue(of(false));

    const { component } = await createPage();

    await component.changeRole(
      contributor,
      roleEvent('VIEWER')
    );

    expect(api.updateRole).not.toHaveBeenCalled();
    expect(component.busy()).toBe(false);
  });

  it('ignores unchanged roles', async () => {
    const { component } = await createPage();

    await component.changeRole(
      contributor,
      roleEvent('MEMBER')
    );

    expect(dialogs.confirm).not.toHaveBeenCalled();
    expect(api.updateRole).not.toHaveBeenCalled();
  });

  it('protects OWNER from role changes', async () => {
    const { component } = await createPage(admin);

    await component.changeRole(owner, roleEvent('VIEWER'));

    expect(dialogs.confirm).not.toHaveBeenCalled();
    expect(api.updateRole).not.toHaveBeenCalled();
  });

  it('prevents ADMIN promoting members to ADMIN', async () => {
    const { component } = await createPage(admin);

    await component.changeRole(
      contributor,
      roleEvent('ADMIN')
    );

    expect(api.updateRole).not.toHaveBeenCalled();
  });

  it('prevents self role modification', async () => {
    const { component } = await createPage(admin);

    await component.changeRole(admin, roleEvent('MEMBER'));

    expect(api.updateRole).not.toHaveBeenCalled();
  });

  it('handles role change API failures', async () => {
    api.updateRole.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    const { component } = await createPage();

    await component.changeRole(
      contributor,
      roleEvent('VIEWER')
    );

    expect(toast.error).toHaveBeenCalled();
    expect(component.busy()).toBe(false);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('removes members after confirmation', async () => {
    const { component } = await createPage();

    await component.removeMember(contributor);

    expect(dialogs.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ destructive: true })
    );

    expect(api.removeMember).toHaveBeenCalledWith(
      workspace.id,
      contributor.userId
    );

    expect(toast.success)
      .toHaveBeenCalledWith('Member removed');

    expect(api.getMembers).toHaveBeenCalledTimes(2);
  });

  it('does not remove members after cancellation', async () => {
    dialogs.confirm.mockReturnValue(of(false));

    const { component } = await createPage();

    await component.removeMember(contributor);

    expect(api.removeMember).not.toHaveBeenCalled();
    expect(component.busy()).toBe(false);
  });

  it('prevents removal of OWNER', async () => {
    const { component } = await createPage(admin);

    await component.removeMember(owner);

    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it('prevents self removal', async () => {
    const { component } = await createPage(admin);

    await component.removeMember(admin);

    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it.each([contributor, viewer])(
    'blocks unauthorized role changes and removals',
    async actor => {
      const { component } = await createPage(actor);

      await component.changeRole(
        admin,
        roleEvent('VIEWER')
      );

      await component.removeMember(admin);

      expect(dialogs.confirm).not.toHaveBeenCalled();
      expect(api.updateRole).not.toHaveBeenCalled();
      expect(api.removeMember).not.toHaveBeenCalled();
    }
  );

  it('handles member removal failure', async () => {
    api.removeMember.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    const { component } = await createPage();

    await component.removeMember(contributor);

    expect(toast.error).toHaveBeenCalled();
    expect(component.busy()).toBe(false);
  });

  it('rejects stale member objects', async () => {
    const { component } = await createPage();

    await component.removeMember({
      ...contributor,
      id: 'forged-id'
    });

    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it('rejects members from another workspace', async () => {
    const { component } = await createPage();

    await component.removeMember({
      ...contributor,
      workspaceId: 'other-workspace'
    });

    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it('blocks actions after logout', async () => {
    const { component } = await createPage();

    fillForm(component);

    userId.set(null);

    await component.addMember();
    await component.removeMember(contributor);

    expect(api.addMemberByEmail).not.toHaveBeenCalled();
    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it('blocks removal after account switch during confirmation', async () => {
    const confirmation = new Subject<boolean>();

    dialogs.confirm.mockReturnValue(confirmation);

    const { component } = await createPage();

    const pending = component.removeMember(contributor);

    userId.set(viewer.userId);

    confirmation.next(true);
    confirmation.complete();

    await pending;

    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it('blocks role changes after account switch during confirmation', async () => {
    const confirmation = new Subject<boolean>();

    dialogs.confirm.mockReturnValue(confirmation);

    const { component } = await createPage();

    const pending = component.changeRole(
      contributor,
      roleEvent('VIEWER')
    );

    userId.set(viewer.userId);

    confirmation.next(true);
    confirmation.complete();

    await pending;

    expect(api.updateRole).not.toHaveBeenCalled();
  });

  it('ignores add completion after account change', async () => {
    const response = new Subject<WorkspaceMember>();

    api.addMemberByEmail.mockReturnValue(response);

    const { component } = await createPage();

    fillForm(component);

    const pending = component.addMember();

    userId.set(viewer.userId);

    response.next(contributor);
    response.complete();

    await pending;

    expect(toast.success).not.toHaveBeenCalled();
    expect(api.getMembers).toHaveBeenCalledTimes(1);
  });

  it('resets filters and form on workspace route change', async () => {
    const { component, fixture } = await createPage();

    fillForm(component);

    component.query.set('sam');
    component.roleFilter.set('MEMBER');

    const nextId = 'workspace-2';

    workspaces.getWorkspace.mockReturnValue(
      of({ ...workspace, id: nextId })
    );

    api.getMembers.mockReturnValue(
      of([{ ...owner, workspaceId: nextId }])
    );

    params.next(
      convertToParamMap({ workspaceId: nextId })
    );

    await fixture.whenStable();

    expect(component.workspaceId()).toBe(nextId);
    expect(component.query()).toBe('');
    expect(component.roleFilter()).toBe('ALL');
    expect(component.adding()).toBe(false);
    expect(component.form.controls.email.value).toBe('');
  });

  it('renders membership loading errors', async () => {
    api.getMembers.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 }))
    );

    const { element } = await createPage();

    expect(element.textContent)
      .toContain('Unable to load members');

    expect(element.querySelectorAll('.member-row'))
      .toHaveLength(0);
  });

  it('refreshes membership data', async () => {
    const { component, fixture } = await createPage();

    component.retry();

    await fixture.whenStable();

    expect(api.getMembers).toHaveBeenCalledTimes(2);
  });

  it('clears membership data on destruction', async () => {
    const { component, fixture } = await createPage();

    const store = component.store;

    fixture.destroy();

    expect(store.members()).toEqual([]);
    expect(store.canManage()).toBe(false);
  });

  it('clears sensitive form data after account switching', async () => {
    const { component, fixture } = await createPage();

    fillForm(component, 'private@example.com');

    component.query.set('sam');
    component.roleFilter.set('MEMBER');

    userId.set(viewer.userId);
    identityVersion.update(value => value + 1);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.form.controls.email.value).toBe('');
    expect(component.adding()).toBe(false);
    expect(component.query()).toBe('');
    expect(component.roleFilter()).toBe('ALL');
    expect(component.busy()).toBe(false);
    expect(component.store.canManage()).toBe(false);
  });

  it('clears the add form after rapid same-account relogin', async () => {
    const { component, fixture } = await createPage();

    fillForm(component, 'private@example.com');

    userId.set(null);
    identityVersion.update(value => value + 1);

    userId.set(owner.userId);
    identityVersion.update(value => value + 1);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.adding()).toBe(false);
    expect(component.form.controls.email.value).toBe('');
    expect(component.actionError()).toBe('');
  });

  it('prevents submissions when the add form is closed', async () => {
    const { component } = await createPage();

    component.form.setValue({
      email: 'new@example.com',
      role: 'MEMBER'
    });

    await component.addMember();

    expect(api.addMemberByEmail).not.toHaveBeenCalled();
  });

  it('blocks add submissions against stale workspace context', async () => {
    const { component } = await createPage();

    fillForm(component);

    component.workspaceId.set('other-workspace');

    await component.addMember();

    expect(api.addMemberByEmail).not.toHaveBeenCalled();
  });

  it('renders the actual assigned member roles in dropdowns', async () => {
    const { element } = await createPage();

    const selects = Array.from(
      element.querySelectorAll<HTMLSelectElement>(
        '.member-actions select'
      )
    );

    expect(selects).toHaveLength(3);

    expect(selects.map(select => select.value).sort())
      .toEqual(['ADMIN', 'MEMBER', 'VIEWER']);
  });

  it('renders correct role selections for administrators', async () => {
    const { element } = await createPage(admin);

    const selects = Array.from(
      element.querySelectorAll<HTMLSelectElement>(
        '.member-actions select'
      )
    );

    expect(selects).toHaveLength(2);

    expect(selects.map(select => select.value).sort())
      .toEqual(['MEMBER', 'VIEWER']);
  });

  it('defaults the add member role to MEMBER', async () => {
    const { component, fixture, element } = await createPage();

    component.openAdd();

    fixture.detectChanges();

    const select = element.querySelector<HTMLSelectElement>(
      '#member-role'
    );

    expect(select?.value).toBe('MEMBER');
    expect(component.form.controls.role.value).toBe('MEMBER');
  });

  it('blocks stale confirmations after rapid same-account relogin', async () => {
    const confirmation = new Subject<boolean>();

    dialogs.confirm.mockReturnValue(confirmation);

    const { component } = await createPage();

    const pending = component.removeMember(contributor);

    userId.set(null);
    identityVersion.update(value => value + 1);

    userId.set(owner.userId);
    identityVersion.update(value => value + 1);

    confirmation.next(true);
    confirmation.complete();

    await pending;

    expect(api.removeMember).not.toHaveBeenCalled();
  });

  it('ignores stale add completion after rapid same-account relogin', async () => {
    const response = new Subject<WorkspaceMember>();

    api.addMemberByEmail.mockReturnValue(response);

    const { component } = await createPage();

    fillForm(component);

    const pending = component.addMember();

    userId.set(null);
    identityVersion.update(value => value + 1);

    userId.set(owner.userId);
    identityVersion.update(value => value + 1);

    response.next(contributor);
    response.complete();

    await pending;

    expect(toast.success).not.toHaveBeenCalled();
  });

  it('resets busy state after an authentication transition', async () => {
    const response = new Subject<WorkspaceMember>();

    api.addMemberByEmail.mockReturnValue(response);

    const { component, fixture } = await createPage();

    fillForm(component);

    const pending = component.addMember();

    expect(component.busy()).toBe(true);

    userId.set(viewer.userId);
    identityVersion.update(value => value + 1);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.busy()).toBe(false);
    expect(component.adding()).toBe(false);

    response.next(contributor);
    response.complete();

    await pending;

    expect(toast.success).not.toHaveBeenCalled();
  });
});
