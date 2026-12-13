import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storageKey = 'task-tracker-theme';

  private readonly currentTheme = signal<Theme>('dark');

  readonly theme = this.currentTheme.asReadonly();
  readonly isDark = computed(() => this.theme() === 'dark');

  constructor() {
    this.setTheme(this.readTheme());
  }

  setTheme(theme: Theme): void {
    this.currentTheme.set(theme);

    this.document.documentElement.setAttribute(
      'data-theme',
      theme
    );

    try {
      this.document.defaultView?.localStorage.setItem(
        this.storageKey,
        theme
      );
    } catch {
      // Theme switching still works when storage is unavailable.
    }
  }

  toggleTheme(): void {
    this.setTheme(this.isDark() ? 'light' : 'dark');
  }

  private readTheme(): Theme {
    try {
      const saved = this.document.defaultView?.localStorage
        .getItem(this.storageKey);

      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  }
}
