import {
  ChangeDetectionStrategy,
  Component
} from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { DialogModule } from '@angular/cdk/dialog';

import {
  ToastContainer
} from './shared/components/toast-container/toast-container';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, DialogModule, ToastContainer],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {}
