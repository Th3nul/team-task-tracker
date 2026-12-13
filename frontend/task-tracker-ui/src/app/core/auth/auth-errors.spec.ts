import { describe, expect, it } from 'vitest';
import { getAuthErrorMessage } from './auth-errors';

describe('Authentication error messages', () => {
  it.each([
    [
      'invalid_credentials',
      'Incorrect email address or password.'
    ],
    [
      'email_not_confirmed',
      'Please confirm your email address before signing in.'
    ],
    [
      'user_already_exists',
      'Unable to create an account with these details.'
    ],
    [
      'email_exists',
      'Unable to create an account with these details.'
    ],
    [
      'weak_password',
      'Please choose a stronger password.'
    ],
    [
      'over_email_send_rate_limit',
      'Too many attempts. Please try again later.'
    ],
    [
      'over_request_rate_limit',
      'Too many attempts. Please try again later.'
    ],
    [
      'signup_disabled',
      'Registration is currently unavailable.'
    ]
  ])('maps %s to a safe message', (code, message) => {
    expect(getAuthErrorMessage({ code })).toBe(message);
  });

  it('handles unknown error codes', () => {
    expect(
      getAuthErrorMessage({ code: 'unknown_error' })
    ).toBe('Authentication failed. Please try again.');
  });

  it('does not expose raw server error details', () => {
    expect(
      getAuthErrorMessage(
        new Error('Sensitive internal server information')
      )
    ).toBe('Authentication failed. Please try again.');
  });

  it('handles null errors', () => {
    expect(getAuthErrorMessage(null))
      .toBe('Authentication failed. Please try again.');
  });

  it('handles string errors', () => {
    expect(getAuthErrorMessage('Unexpected failure'))
      .toBe('Authentication failed. Please try again.');
  });
});
