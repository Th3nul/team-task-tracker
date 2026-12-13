import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { Login } from './login';
import { AuthService } from '../../../core/auth/auth.service';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let component: Login;

  const auth = {
    login: vi.fn()
  };

  const validData = {
    email: 'test@example.com',
    password: 'TestPassword123'
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    auth.login.mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: auth
        }
      ]
    }).compileComponents();

    vi.spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('creates the login component', () => {
    expect(component).toBeTruthy();
  });

  it('starts with an invalid form', () => {
    expect(component.form.invalid).toBe(true);
  });

  it('rejects an invalid email address', () => {
    component.form.setValue({
      ...validData,
      email: 'invalid-email'
    });

    expect(component.form.controls.email.invalid).toBe(true);
  });

  it('requires a password', () => {
    component.form.setValue({
      ...validData,
      password: ''
    });

    expect(component.form.controls.password.invalid).toBe(true);
  });

  it('accepts valid credentials', () => {
    component.form.setValue(validData);

    expect(component.form.valid).toBe(true);
  });

  it('rejects invalid submissions', async () => {
    await component.submit();

    expect(auth.login).not.toHaveBeenCalled();
    expect(component.form.controls.email.touched).toBe(true);
  });

  it('submits valid credentials', async () => {
    component.form.setValue(validData);

    await component.submit();

    expect(auth.login).toHaveBeenCalledWith(validData);
  });

  it('redirects to dashboard after login', async () => {
    component.form.setValue(validData);

    await component.submit();

    expect(
      TestBed.inject(Router).navigateByUrl
    ).toHaveBeenCalledWith('/dashboard', {
      replaceUrl: true
    });
  });

  it('clears the password after successful login', async () => {
    component.form.setValue(validData);

    await component.submit();

    expect(component.form.controls.password.value).toBe('');
  });

  it('displays invalid credentials errors', async () => {
    auth.login.mockRejectedValue({
      code: 'invalid_credentials'
    });

    component.form.setValue(validData);

    await component.submit();

    expect(component.errorMessage()).toBe(
      'Incorrect email address or password.'
    );

    expect(component.loading()).toBe(false);
  });

  it('does not redirect after failed login', async () => {
    auth.login.mockRejectedValue(new Error('Failed'));

    component.form.setValue(validData);

    await component.submit();

    expect(
      TestBed.inject(Router).navigateByUrl
    ).not.toHaveBeenCalled();
  });

  it('shows loading and prevents duplicate submissions', async () => {
    let finish!: () => void;

    auth.login.mockReturnValue(
      new Promise<void>(resolve => {
        finish = resolve;
      })
    );

    component.form.setValue(validData);

    const pending = component.submit();

    expect(component.loading()).toBe(true);

    await component.submit();

    expect(auth.login).toHaveBeenCalledOnce();

    finish();

    await pending;

    expect(component.loading()).toBe(false);
  });

  it('toggles password visibility', () => {
    const password: HTMLInputElement =
      fixture.nativeElement.querySelector('#login-password');

    expect(password.type).toBe('password');

    component.togglePassword();
    fixture.detectChanges();

    expect(password.type).toBe('text');

    component.togglePassword();
    fixture.detectChanges();

    expect(password.type).toBe('password');
  });
});
