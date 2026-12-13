import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const key = 'task-tracker-theme';

  beforeEach(() => {
    localStorage.removeItem(key);
    document.documentElement.removeAttribute('data-theme');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem(key);
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to dark mode', () => {
    const service = TestBed.inject(ThemeService);

    expect(service.theme()).toBe('dark');
    expect(service.isDark()).toBe(true);
  });

  it('switches to light mode', () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme('light');

    expect(service.theme()).toBe('light');
    expect(service.isDark()).toBe(false);
    expect(document.documentElement.getAttribute('data-theme'))
      .toBe('light');
  });

  it('toggles between themes', () => {
    const service = TestBed.inject(ThemeService);

    service.toggleTheme();
    expect(service.theme()).toBe('light');

    service.toggleTheme();
    expect(service.theme()).toBe('dark');
  });

  it('persists the selected theme', () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme('light');

    expect(localStorage.getItem(key)).toBe('light');
  });

  it('restores a previously saved theme', () => {
    localStorage.setItem(key, 'light');

    const service = TestBed.inject(ThemeService);

    expect(service.theme()).toBe('light');
  });

  it('handles invalid saved preferences', () => {
    localStorage.setItem(key, 'invalid');

    const service = TestBed.inject(ThemeService);

    expect(service.theme()).toBe('dark');
  });
});
