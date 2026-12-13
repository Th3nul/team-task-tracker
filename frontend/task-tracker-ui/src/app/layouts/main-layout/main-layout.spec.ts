import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { MainLayout } from './main-layout';
import { AuthService } from '../../core/auth/auth.service';
import { CurrentProfileService } from '../../core/services/current-profile.service';
import { ToastService } from '../../core/services/toast.service';

describe('MainLayout', () => {
  let fixture: ComponentFixture<MainLayout>;
  let component: MainLayout;

  const auth = {
    userId: signal<string | null>('test-user-id'),
    email: signal('test@example.com'),
    logout: vi.fn()
  };

  const profile = {
    fullName: signal('Test User'),
    initials: signal('TU'),
    load: vi.fn(),
    clear: vi.fn()
  };

  const toast = {
    success: vi.fn(),
    error: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    auth.userId.set('test-user-id');
    auth.logout.mockResolvedValue(undefined);
    profile.load.mockResolvedValue(undefined);

    localStorage.removeItem('task-tracker-theme');

    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: auth
        },
        {
          provide: CurrentProfileService,
          useValue: profile
        },
        {
          provide: ToastService,
          useValue: toast
        }
      ]
    }).compileComponents();

    vi.spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);

    fixture = TestBed.createComponent(MainLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('task-tracker-theme');
    document.documentElement.removeAttribute('data-theme');
  });

  it('creates the main layout', () => {
    expect(component).toBeTruthy();
  });

  it('renders the sidebar', () => {
    expect(
      fixture.nativeElement.querySelector('.sidebar')
    ).toBeTruthy();
  });

  it('renders the top navigation header', () => {
    expect(
      fixture.nativeElement.querySelector('.topbar')
    ).toBeTruthy();
  });

  it('starts with an expanded sidebar', () => {
    expect(component.collapsed()).toBe(false);
  });

  it('collapses and expands the sidebar', () => {
    component.toggleSidebar();
    fixture.detectChanges();

    expect(component.collapsed()).toBe(true);

    expect(
      fixture.nativeElement.querySelector('.sidebar-collapsed')
    ).toBeTruthy();

    component.toggleSidebar();

    expect(component.collapsed()).toBe(false);
  });

  it('opens the mobile navigation', () => {
    component.toggleMobileMenu();
    fixture.detectChanges();

    expect(component.mobileOpen()).toBe(true);

    expect(
      fixture.nativeElement.querySelector('.mobile-backdrop')
    ).toBeTruthy();
  });

  it('closes the mobile navigation', () => {
    component.toggleMobileMenu();
    component.closeMobileMenu();

    expect(component.mobileOpen()).toBe(false);
  });

  it('switches between light and dark themes', () => {
    expect(component.theme.isDark()).toBe(true);

    component.theme.toggleTheme();

    expect(component.theme.isDark()).toBe(false);
  });

  it('loads the authenticated profile', () => {
    expect(profile.load).toHaveBeenCalled();
  });

  it('displays the authenticated user name', () => {
    expect(
      fixture.nativeElement.querySelector('.account-details')
        .textContent
    ).toContain('Test User');
  });

  it('displays the authenticated email', () => {
    expect(
      fixture.nativeElement.querySelector('.account-details')
        .textContent
    ).toContain('test@example.com');
  });

  it('displays avatar initials', () => {
    expect(
      fixture.nativeElement.querySelector('.avatar')
        .textContent
    ).toContain('TU');
  });

  it('logs out the current user', async () => {
    await component.logout();

    expect(auth.logout).toHaveBeenCalledOnce();
    expect(profile.clear).toHaveBeenCalled();

    expect(
      TestBed.inject(Router).navigateByUrl
    ).toHaveBeenCalledWith('/login', {
      replaceUrl: true
    });

    expect(toast.success).toHaveBeenCalled();
  });

  it('handles logout failures', async () => {
    auth.logout.mockRejectedValue(new Error('Failed'));

    await component.logout();

    expect(toast.error).toHaveBeenCalled();
    expect(component.signingOut()).toBe(false);

    expect(
      TestBed.inject(Router).navigateByUrl
    ).not.toHaveBeenCalled();
  });
});
