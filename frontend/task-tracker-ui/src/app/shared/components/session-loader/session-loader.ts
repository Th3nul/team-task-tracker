import {
  ChangeDetectionStrategy,
  Component,
  input
} from '@angular/core';

@Component({
  selector: 'app-session-loader',
  standalone: true,
  template: `
    <div class="session-loader">
      @if (failed()) {
        <div class="session-message" role="alert">
          <h1>Unable to restore your session</h1>

          <p>
            Check your internet connection and try again.
          </p>
        </div>

        <button
          class="ui-button ui-button-primary"
          type="button"
          (click)="reload()"
        >
          Reload application
        </button>
      } @else {
        <div class="session-message" role="status">
          <span
            class="loader-spinner"
            aria-hidden="true"
          ></span>

          <h1>Task Tracker</h1>
          <p>Restoring your session...</p>
        </div>
      }
    </div>
  `,
  styles: [`
    .session-loader {
      position: fixed;
      inset: 0;
      z-index: 500;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 20px;
      padding: 24px;
      background: var(--color-bg);
      color: var(--color-text);
      text-align: center;
    }

    .session-message {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }

    h1 {
      font-size: 20px;
      font-weight: 600;
    }

    p {
      color: var(--color-text-secondary);
      font-size: 13px;
    }

    .loader-spinner {
      width: 32px;
      height: 32px;
      border: 3px solid var(--color-border);
      border-top-color: var(--color-primary);
      border-radius: 50%;
      animation: session-spin 0.8s linear infinite;
    }

    @keyframes session-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .loader-spinner {
        animation: none;
      }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionLoader {
  readonly failed = input(false);

  reload(): void {
    window.location.reload();
  }
}
