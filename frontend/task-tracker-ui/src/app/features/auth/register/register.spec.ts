import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { Register } from './register';

describe('Register', () => {
  let fixture: ComponentFixture<Register>;
  let component: Register;

  const validData = {
    fullName: 'Test User',
    email: 'test@example.com',
    password: 'TestPassword123',
    confirmPassword: 'TestPassword123'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([])]
    }).compileComponents();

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

    expect(component.form.hasError('passwordMismatch')).toBe(true);
  });

  it('accepts valid registration details', () => {
    component.form.setValue(validData);

    expect(component.form.valid).toBe(true);
  });

  it('rejects invalid submissions', () => {
    component.submit();

    expect(component.submitted()).toBe(false);
  });

  it('accepts valid form submissions', () => {
    component.form.setValue(validData);
    component.submit();

    expect(component.submitted()).toBe(true);
  });

  it('toggles password visibility', () => {
    component.togglePassword();

    expect(component.showPassword()).toBe(true);

    component.togglePassword();

    expect(component.showPassword()).toBe(false);
  });
});
