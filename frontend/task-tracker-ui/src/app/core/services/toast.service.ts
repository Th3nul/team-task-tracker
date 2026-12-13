import { Injectable, signal } from '@angular/core';

export type ToastType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info';

export interface ToastMessage {
  id: number;
  type: ToastType;
  title: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;

  private readonly items = signal<ToastMessage[]>([]);
  private readonly timers = new Map<
    number,
    ReturnType<typeof setTimeout>
  >();

  readonly toasts = this.items.asReadonly();

  show(
    type: ToastType,
    title: string,
    message = '',
    duration = 5000
  ): number {
    const id = ++this.nextId;

    this.items.update(items => [
      ...items,
      { id, type, title, message }
    ]);

    if (duration > 0) {
      this.timers.set(
        id,
        setTimeout(() => this.dismiss(id), duration)
      );
    }

    return id;
  }

  success(title: string, message = ''): number {
    return this.show('success', title, message);
  }

  error(title: string, message = ''): number {
    return this.show('error', title, message, 0);
  }

  warning(title: string, message = ''): number {
    return this.show('warning', title, message);
  }

  info(title: string, message = ''): number {
    return this.show('info', title, message);
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);

    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.items.update(items =>
      items.filter(item => item.id !== id)
    );
  }

  clear(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers.clear();
    this.items.set([]);
  }
}
