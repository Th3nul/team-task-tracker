import {
  ChangeDetectionStrategy,
  Component,
  inject
} from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { ThemeService } from '../../core/services/theme.service';
import { Icon } from '../../shared/components/icon/icon';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet, Icon],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuthLayout {
  readonly theme = inject(ThemeService);
}
