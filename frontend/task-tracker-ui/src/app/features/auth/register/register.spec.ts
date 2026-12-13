import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { Register } from './register';
import { AuthService } from '../../../core/auth/auth.service';

describe('Register', () => {
  let fixture: ComponentFixture<Register>;
  let component: Register;

  const auth = {
    register: vi.fn()
  };

  const validData = {
    fullName: 'Test User',
    email: 'test@example.com',
    password: 'TestPassword123',
    confirmPassword: 'TestPassword123'
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    auth.register.mockResolvedValue({
      requiresEmailConfirmation: false
    });

    await TestBed.configureTestingModule({
      imports: [Register],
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

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('creates the registration component', () => {
    expect(component).toBeTruthy();
  });

  it('starts with an invalid form', () => {
    expect(component.form.invalid).toBe(true);
  });

  it('requires a full name', () => {
    component.form.setValue({
      ...validData,
      fullName: ''
    });

    expect(component.form.controls.fullName.invalid).toBe(true);
  });

  it('rejects whitespace-only names', () => {
    component.form.setValue({
      ...validData,
      fullName: '   '
    });

    expect(component.form.controls.fullName.invalid).toBe(true);
  });

  it('rejects invalid email addresses', () => {
    component.form.setValue({
      ...validData,
      email: 'invalid'
    });

    expect(component.form.controls.email.invalid).toBe(true);
  });

  it('rejects short passwords', () => {
    component.form.setValue({
      ...validData,
      password: 'short',
      confirmPassword: 'short'
    });

    expect(component.form.controls.password.invalid).toBe(true);
  });

  it('rejects mismatched passwords', () => {
    component.form.setValue({
      ...validData,
      confirmPassword: 'DifferentPassword'
    });

    expect(
      component.form.hasError('passwordMismatch')
    ).toBe(true);
  });

  it('accepts valid registration details', () => {
    component.form.setValue(validData);

    expect(component.form.valid).toBe(true);
  });

  it('rejects invalid submissions', async () => {
    await component.submit();

    expect(auth.register).not.toHaveBeenCalled();
  });

  it('submits valid registration details', async () => {
    component.form.setValue(validData);

    await component.submit();

    expect(auth.register).toHaveBeenCalledWith({
      fullName: validData.fullName,
      email: validData.email,
      password: validData.password
    });
  });

  it('redirects when registration returns a session', async () => {
    component.form.setValue(validData);

    await component.submit();

    expect(
      TestBed.inject(Router).navigateByUrl
    ).toHaveBeenCalledWith('/dashboard', {
      replaceUrl: true
    });
  });

  it('displays email confirmation instructions', async () => {
    auth.register.mockResolvedValue({
      requiresEmailConfirmation: true
    });

    component.form.setValue(validData);

    await component.submit();

    expect(component.successMessage()).toContain(
      'confirmation link'
    );

    expect(
      TestBed.inject(Router).navigateByUrl
    ).not.toHaveBeenCalled();
  });

  it('clears passwords after registration', async () => {
    component.form.setValue(validData);

    await component.submit();

    expect(component.form.controls.password.value).toBe('');
    expect(component.form.controls.confirmPassword.value).toBe('');
  });

  it('displays registration errors', async () => {
    auth.register.mockRejectedValue({
      code: 'weak_password'
    });

    component.form.setValue(validData);

    await component.submit();

    expect(component.errorMessage()).toBe(
      'Please choose a stronger password.'
    );

    expect(component.loading()).toBe(false);
  });

  it('prevents duplicate registration requests', async () => {
    let finish!: (value: {
      requiresEmailConfirmation: boolean
    }) => void;

    auth.register.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      })
    );

    component.form.setValue(validData);

    const pending = component.submit();

    expect(component.loading()).toBe(true);

    await component.submit();

    expect(auth.register).toHaveBeenCalledOnce();

    finish({
      requiresEmailConfirmation: false
    });

    await pending;

    expect(component.loading()).toBe(false);
  });

  it('toggles password visibility', () => {
    component.togglePassword();

    expect(component.showPassword()).toBe(true);

    component.togglePassword();

    expect(component.showPassword()).toBe(false);
  });
});
