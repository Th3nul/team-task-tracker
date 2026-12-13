import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from 'vitest';

import { MainLayout } from './main-layout';

describe('MainLayout', () => {
  let fixture: ComponentFixture<MainLayout>;
  let component: MainLayout;

  beforeEach(async () => {
    localStorage.removeItem('task-tracker-theme');

    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [provideRouter([])]
    }).compileComponents();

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
});
