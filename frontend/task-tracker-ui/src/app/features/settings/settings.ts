import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  imports: [RouterLink],
  selector: 'app-settings',
  styleUrl: './settings.scss',
  templateUrl: './settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Settings {
  readonly theme = inject(ThemeService);
}
