import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';

import { App } from './app';
import { AuthService } from './core/auth/auth.service';

describe('App', () => {
  const loading = signal(false);
  const initializationError = signal(false);

  beforeEach(async () => {
    loading.set(false);
    initializationError.set(false);

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { loading, initializationError }
        }
      ]
    }).compileComponents();
  });

  it('creates the application', () => {
    const fixture = TestBed.createComponent(App);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the router outlet', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).toBeTruthy();
  });

  it('mounts the global toast container', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('app-toast-container')
    ).toBeTruthy();
  });

  it('shows the session loader during initialization', () => {
    loading.set(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('app-session-loader')
    ).toBeTruthy();
  });

  it('hides the session loader after initialization', () => {
    loading.set(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    loading.set(false);
    initializationError.set(false);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('app-session-loader')
    ).toBeNull();
  });

  it('shows recovery UI when initialization fails', () => {
    initializationError.set(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent)
      .toContain('Unable to restore your session');

    expect(fixture.nativeElement.textContent)
      .toContain('Reload application');

    expect(
      fixture.nativeElement.querySelector('router-outlet')
    ).toBeNull();
  });
});
