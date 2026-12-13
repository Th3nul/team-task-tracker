import { AuthService } from '../../core/auth/auth.service';
import { CurrentProfileService } from '../../core/services/current-profile.service';
import { ToastService } from '../../core/services/toast.service';

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild
} from '@angular/core';

import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';

import { A11yModule } from '@angular/cdk/a11y';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';

import { ThemeService } from '../../core/services/theme.service';
import { Icon } from '../../shared/components/icon/icon';
import { IconName } from '../../shared/components/icon/icon-paths';

interface NavigationItem {
  label: string;
  route: string;
  icon: IconName;
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
  RouterLink,
    RouterLinkActive,
    A11yModule,
    Icon
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MainLayout {
  readonly theme = inject(ThemeService);
  readonly auth = inject(AuthService);
  readonly currentProfile = inject(CurrentProfileService);

  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly signingOut = signal(false);

  private readonly title = inject(Title);
  private readonly destroyRef = inject(DestroyRef);
  private readonly breakpointObserver = inject(BreakpointObserver);

  private readonly mobileMenuButton =
    viewChild<ElementRef<HTMLButtonElement>>('mobileMenuButton');

  readonly collapsed = signal(false);
  readonly mobileOpen = signal(false);

  readonly navigation: NavigationItem[] = [
    {
      label: 'Overview',
      route: '/dashboard',
      icon: 'dashboard'
    },
    {
      label: 'Workspaces',
      route: '/workspaces',
      icon: 'workspace'
    }
  ];

  readonly accountNavigation: NavigationItem[] = [
    {
      label: 'Profile',
      route: '/profile',
      icon: 'user'
    },
    {
      label: 'Settings',
      route: '/settings',
      icon: 'settings'
    }
  ];

  constructor() {
    effect(() => {
      const userId = this.auth.userId();

      if (userId) {
        void this.currentProfile.load();
      } else {
        this.currentProfile.clear();
        void this.router.navigateByUrl('/login', {
          replaceUrl: true
        });
      }
    });

    this.breakpointObserver
      .observe('(max-width: 768px)')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(result => {
        if (!result.matches) {
          this.mobileOpen.set(false);
        }
      });
  }

  get pageTitle(): string {
    return this.title.getTitle().split(' | ')[0] || 'Overview';
  }

  async logout(): Promise<void> {
    if (this.signingOut()) {
      return;
    }

    this.signingOut.set(true);

    try {
      await this.auth.logout();

      this.currentProfile.clear();
      this.mobileOpen.set(false);

      await this.router.navigateByUrl('/login', {
        replaceUrl: true
      });

      this.toast.success('Signed out successfully');
    } catch {
      this.toast.error(
        'Sign out failed',
        'Please try again.'
      );
    } finally {
      this.signingOut.set(false);
    }
  }

  toggleSidebar(): void {
    this.collapsed.update(value => !value);
  }

  toggleMobileMenu(): void {
    if (this.mobileOpen()) {
      this.closeMobileMenu();
    } else {
      this.mobileOpen.set(true);
    }
  }

  closeMobileMenu(): void {
    if (!this.mobileOpen()) {
      return;
    }

    this.mobileOpen.set(false);

    requestAnimationFrame(() => {
      this.mobileMenuButton()?.nativeElement.focus();
    });
  }
}
