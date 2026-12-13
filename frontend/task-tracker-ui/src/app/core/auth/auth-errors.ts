export function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';

  switch (code) {
    case 'invalid_credentials':
      return 'Incorrect email address or password.';

    case 'email_not_confirmed':
      return 'Please confirm your email address before signing in.';

    case 'user_already_exists':
    case 'email_exists':
      return 'Unable to create an account with these details.';

    case 'weak_password':
      return 'Please choose a stronger password.';

    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please try again later.';

    case 'signup_disabled':
      return 'Registration is currently unavailable.';

    default:
      return 'Authentication failed. Please try again.';
  }
}
