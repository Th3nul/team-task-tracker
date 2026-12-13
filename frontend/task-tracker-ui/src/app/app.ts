import {
  ChangeDetectionStrategy,
  Component,
  inject
} from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { DialogModule } from '@angular/cdk/dialog';

import { AuthService } from './core/auth/auth.service';
import { ToastContainer } from './shared/components/toast-container/toast-container';
import { SessionLoader } from './shared/components/session-loader/session-loader';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    DialogModule,
    ToastContainer,
    SessionLoader
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  readonly auth = inject(AuthService);
}
