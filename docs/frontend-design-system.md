# Frontend Design System

## Overview

The Team Task Tracker frontend uses a Linear-inspired
design system built with Angular, TypeScript, SCSS
and Angular CDK.

## Design Principles

- Minimal and professional SaaS interface.
- Consistent typography, spacing and component styling.
- Dark-first appearance with optional light mode.
- Responsive desktop and mobile layouts.
- Reusable and accessible UI components.
- Separation of presentation and business logic.

## Color Palette

| Token | Dark | Light |
|---|---|---|
| Background | #141519 | #f8f9fc |
| Surface | #1b1c22 | #ffffff |
| Sidebar | #191a20 | #f1f2f6 |
| Primary | #6562d9 | #5653c7 |
| Border | #34353d | #dcdfe7 |
| Text | #eeeef2 | #20212b |
| Success | #4dbb8b | #16734b |
| Warning | #e6b15c | #946000 |
| Danger | #ef6464 | #c53b3b |

## Global Styles

- _tokens.scss: typography, spacing and layout tokens.
- _themes.scss: dark and light color palettes.
- _reset.scss: browser normalization and focus styles.
- _utilities.scss: reusable utility classes.
- _components.scss: buttons, inputs and page styles.
- _overlays.scss: Angular CDK overlay styles.
- _auth.scss: authentication form styles.

## Theme Management

ThemeService uses Angular Signals to manage appearance.
The selected theme is persisted using browser localStorage.
Dark mode is the default.

## Shared UI Components

- SVG icon component.
- Button directive.
- Badge component.
- Card component.
- Spinner component.
- Skeleton loading component.
- Empty state component.
- Toast notification container.
- Confirmation dialog.

## Application Services

- ThemeService: appearance management.
- ToastService: centralized notifications.
- DialogService: confirmation dialogs.

Success, warning and information notifications
automatically dismiss after five seconds.
Error notifications remain until dismissed.

## Main Application Layout

- Expanded sidebar width: 248px.
- Collapsed sidebar width: 64px.
- Header height: 56px.
- Mobile breakpoint: 768px.
- Active route highlighting.
- Theme switching.
- Responsive mobile navigation.
- Lazy-loaded feature routes.

## Authentication Layout

- Responsive login and registration forms.
- Angular Reactive Forms.
- Email validation.
- Required field validation.
- Minimum registration password length of eight characters.
- Password confirmation validation.
- Password visibility controls.

Authentication forms currently validate inputs only.
Supabase authentication is implemented in Phase 4.3.

## Accessibility

Implemented accessibility features include:

- Semantic HTML.
- Keyboard focus indicators.
- Accessible form labels.
- ARIA attributes.
- Reduced motion support.
- Decorative SVG accessibility attributes.
- Skip-to-content navigation.
- Mobile sidebar focus management.
- Background interaction prevention.
- Angular CDK dialog infrastructure.

A comprehensive accessibility audit remains pending.

## Testing

Automated coverage includes:

- REST API service requests.
- Theme management and persistence.
- Toast notification behavior.
- Login form validation.
- Registration form validation.
- Main layout behavior.
- SVG icon rendering.
- Button directive behavior.
- Confirmation dialog actions.
- Root application rendering.

Desktop and mobile layouts have also been manually
checked during development.

## Known Limitations

- Authentication is not connected to Supabase yet.
- Protected route guards are pending.
- JWT interceptor is pending.
- Dashboard content is a placeholder.
- Feature pages are not connected to live backend data.
- Comprehensive browser accessibility testing is pending.
- Inter uses a system font fallback until installed.

## Next Phase

Phase 4.3: Supabase authentication, session management,
route protection and authenticated backend communication.
