import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let component: Login;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([])]
    }).compileComponents();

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
      email: 'invalid-email',
      password: 'TestPassword123'
    });

    expect(component.form.controls.email.invalid).toBe(true);
  });

  it('requires a password', () => {
    component.form.setValue({
      email: 'test@example.com',
      password: ''
    });

    expect(component.form.controls.password.invalid).toBe(true);
  });

  it('accepts valid credentials for form validation', () => {
    component.form.setValue({
      email: 'test@example.com',
      password: 'TestPassword123'
    });

    expect(component.form.valid).toBe(true);
  });

  it('rejects an invalid submission', () => {
    component.submit();

    expect(component.submitted()).toBe(false);
    expect(component.form.controls.email.touched).toBe(true);
  });

  it('accepts a valid form submission', () => {
    component.form.setValue({
      email: 'test@example.com',
      password: 'TestPassword123'
    });

    component.submit();

    expect(component.submitted()).toBe(true);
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
