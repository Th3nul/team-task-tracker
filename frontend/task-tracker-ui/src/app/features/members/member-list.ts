import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  untracked,
  inject,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  distinctUntilChanged,
  firstValueFrom,
  map
} from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../core/auth/auth.service';
import { MembershipStore } from '../../core/services/membership.store';
import { WorkspaceMemberService } from '../../core/services/workspace-member.service';
import { DialogService } from '../../core/services/dialog.service';
import { ToastService } from '../../core/services/toast.service';

import type {
  WorkspaceMember,
  WorkspaceRole
} from '../../core/models';

@Component({
  selector: 'app-member-list',
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule
  ],
  templateUrl: './member-list.html',
  styleUrl: './member-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MemberList {
  readonly store = inject(MembershipStore);
  readonly auth = inject(AuthService);

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(WorkspaceMemberService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly workspaceId = signal<string | null>(null);
  readonly query = signal('');
  readonly roleFilter = signal('ALL');
  readonly adding = signal(false);
  readonly busy = signal(false);
  readonly actionError = signal('');

  private contextVersion = 0;

  private activeUserId = this.auth.userId();

  private activeIdentityVersion =
    this.auth.identityVersion?.() ?? 0;

  private resetPageContext(): void {
    this.contextVersion++;
    this.query.set('');
    this.roleFilter.set('ALL');
    this.adding.set(false);
    this.busy.set(false);
    this.actionError.set('');
    this.form.reset();
  }

  readonly form = this.fb.group({
    email: ['', [
      Validators.required,
      Validators.email,
      Validators.maxLength(254)
    ]],
    role: ['MEMBER' as WorkspaceRole, Validators.required]
  });

  readonly filteredMembers = computed(() =>
    this.store.search(this.query()).filter(member =>
      this.roleFilter() === 'ALL' ||
      member.role === this.roleFilter()
    )
  );

  constructor() {
    this.route.paramMap.pipe(
      map(params => params.get('workspaceId')),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(workspaceId => {
      this.contextVersion++;
      this.workspaceId.set(workspaceId);
      this.query.set('');
      this.roleFilter.set('ALL');
      this.adding.set(false);
      this.busy.set(false);
      this.actionError.set('');
      this.form.reset();

      if (workspaceId) {
        void this.store.load(workspaceId);
      } else {
        this.store.clear();
      }
    });

    effect(() => {
      const userId = this.auth.userId();
      const identityVersion =
        this.auth.identityVersion?.() ?? 0;

      untracked(() => {
        if (
          this.activeUserId === userId &&
          this.activeIdentityVersion === identityVersion
        ) {
          return;
        }

        this.activeUserId = userId;
        this.activeIdentityVersion = identityVersion;

        this.resetPageContext();
        this.store.clear();

        const workspaceId = this.workspaceId();

        if (userId && workspaceId) {
          void this.store.load(workspaceId);
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.contextVersion++;
      this.store.clear();
    });
  }

  search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  filter(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement).value);
  }

  clearFilters(): void {
    this.query.set('');
    this.roleFilter.set('ALL');
  }

  retry(): void {
    const workspaceId = this.workspaceId();

    if (workspaceId && !this.busy()) {
      void this.store.load(workspaceId);
    }
  }

  name(member: WorkspaceMember): string {
    return member.fullName?.trim() ||
      `User ${member.userId.slice(0, 8)}`;
  }

  initials(member: WorkspaceMember): string {
    return this.name(member)
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('') || 'U';
  }

  openAdd(): void {
    if (!this.store.canManage() || this.busy()) {
      return;
    }

    this.form.reset();
    this.actionError.set('');
    this.adding.set(true);
  }

  cancelAdd(): void {
    if (!this.busy()) {
      this.adding.set(false);
      this.actionError.set('');
      this.form.reset();
    }
  }

  async addMember(): Promise<void> {
    this.form.markAllAsTouched();

    const workspaceId = this.workspaceId();
    const userId = this.auth.userId();
    const version = this.contextVersion;

    if (
      this.form.invalid ||
      !this.adding() ||
      this.busy() ||
      !workspaceId ||
      !userId ||
      this.store.workspaceId() !== workspaceId ||
      !this.store.canManage()
    ) {
      return;
    }

    const request = this.form.getRawValue();

    if (!this.store.assignableRoles().includes(request.role)) {
      this.actionError.set('You cannot assign this role.');
      return;
    }

    this.busy.set(true);
    this.actionError.set('');

    try {
      await firstValueFrom(
        this.api.addMemberByEmail(workspaceId, {
          email: request.email.trim(),
          role: request.role
        })
      );

      if (this.isCurrent(version, workspaceId, userId)) {
        this.adding.set(false);
        this.form.reset();
        this.toast.success('Member added');
        await this.store.load(workspaceId);
      }
    } catch (error) {
      if (this.isCurrent(version, workspaceId, userId)) {
        this.actionError.set(this.store.errorMessage(error));

        await this.store.load(workspaceId);
      }
    } finally {
      if (this.isCurrent(version, workspaceId, userId)) {
        this.busy.set(false);
      }
    }
  }

  async changeRole(
    member: WorkspaceMember,
    event: Event
  ): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const role = select.value as WorkspaceRole;

    select.value = member.role;

    const workspaceId = this.workspaceId();
    const userId = this.auth.userId();
    const version = this.contextVersion;

    if (
      !workspaceId ||
      !userId ||
      this.busy() ||
      role === member.role ||
      !this.store.canManageMember(member) ||
      !this.store.assignableRoles().includes(role)
    ) {
      return;
    }

    this.busy.set(true);
    this.actionError.set('');

    try {
      const confirmed = await firstValueFrom(
        this.dialogs.confirm({
          title: 'Change member role?',
          message: `Change ${this.name(member)} from ${member.role} to ${role}?`,
          confirmLabel: 'Change role',
          cancelLabel: 'Cancel',
          destructive: false
        })
      );

      if (
        !confirmed ||
        !this.isCurrent(version, workspaceId, userId) ||
        !this.store.canManageMember(member) ||
        !this.store.assignableRoles().includes(role)
      ) {
        return;
      }

      await firstValueFrom(
        this.api.updateRole(
          workspaceId,
          member.userId,
          { role }
        )
      );

      if (this.isCurrent(version, workspaceId, userId)) {
        this.toast.success('Member role updated');
        await this.store.load(workspaceId);
      }
    } catch (error) {
      if (this.isCurrent(version, workspaceId, userId)) {
        this.toast.error(
          'Unable to change role',
          this.store.errorMessage(error)
        );

        await this.store.load(workspaceId);
      }
    } finally {
      if (this.isCurrent(version, workspaceId, userId)) {
        this.busy.set(false);
      }
    }
  }

  async removeMember(member: WorkspaceMember): Promise<void> {
    const workspaceId = this.workspaceId();
    const userId = this.auth.userId();
    const version = this.contextVersion;

    if (
      !workspaceId ||
      !userId ||
      this.busy() ||
      !this.store.canManageMember(member)
    ) {
      return;
    }

    this.busy.set(true);
    this.actionError.set('');

    try {
      const confirmed = await firstValueFrom(
        this.dialogs.confirm({
          title: 'Remove workspace member?',
          message: `${this.name(member)} will lose access to this workspace and its projects.`,
          confirmLabel: 'Remove member',
          cancelLabel: 'Cancel',
          destructive: true
        })
      );

      if (
        !confirmed ||
        !this.isCurrent(version, workspaceId, userId) ||
        !this.store.canManageMember(member)
      ) {
        return;
      }

      await firstValueFrom(
        this.api.removeMember(workspaceId, member.userId)
      );

      if (this.isCurrent(version, workspaceId, userId)) {
        this.toast.success('Member removed');
        await this.store.load(workspaceId);
      }
    } catch (error) {
      if (this.isCurrent(version, workspaceId, userId)) {
        this.toast.error(
          'Unable to remove member',
          this.store.errorMessage(error)
        );

        await this.store.load(workspaceId);
      }
    } finally {
      if (this.isCurrent(version, workspaceId, userId)) {
        this.busy.set(false);
      }
    }
  }

  private isCurrent(
    version: number,
    workspaceId: string,
    userId: string
  ): boolean {
    return !this.destroyRef.destroyed &&
      version === this.contextVersion &&
      this.activeUserId === userId &&
      this.activeIdentityVersion ===
        (this.auth.identityVersion?.() ?? 0) &&
      this.workspaceId() === workspaceId &&
      this.auth.userId() === userId;
  }
}
