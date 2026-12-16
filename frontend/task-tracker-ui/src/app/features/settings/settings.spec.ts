import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { Settings } from './settings';
import { ThemeService, Theme } from '../../core/services/theme.service';

describe('Settings', () => {
  function setup() {
    const theme = signal<Theme>('dark');
    const setTheme = vi.fn((value: Theme) => theme.set(value));
    TestBed.configureTestingModule({ imports: [Settings], providers: [provideRouter([]), { provide: ThemeService, useValue: { theme, setTheme } }] });
    const fixture = TestBed.createComponent(Settings);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    return { fixture, buttons, setTheme };
  }
  it('reflects the active theme', () => {
    const { buttons } = setup();
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
  });
  it('switches to light and back to dark', () => {
    const { fixture, buttons, setTheme } = setup();
    buttons[0].click(); fixture.detectChanges();
    expect(setTheme).toHaveBeenCalledWith('light');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    buttons[1].click(); fixture.detectChanges();
    expect(setTheme).toHaveBeenCalledWith('dark');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
  });
  it('links to the profile page', () => {
    const { fixture } = setup();
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/profile');
  });
});
