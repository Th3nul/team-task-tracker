import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new ToastService();
  });

  afterEach(() => {
    service.clear();
    vi.useRealTimers();
  });

  it('creates a success notification', () => {
    service.success('Created', 'Project created');

    expect(service.toasts()).toHaveLength(1);
    expect(service.toasts()[0].type).toBe('success');
  });

  it('creates an error notification', () => {
    service.error('Failed');

    expect(service.toasts()[0].type).toBe('error');
  });

  it('creates a warning notification', () => {
    service.warning('Unsaved changes');

    expect(service.toasts()[0].type).toBe('warning');
  });

  it('creates an information notification', () => {
    service.info('Updated');

    expect(service.toasts()[0].type).toBe('info');
  });

  it('assigns unique notification IDs', () => {
    const first = service.success('First');
    const second = service.success('Second');

    expect(first).not.toBe(second);
  });

  it('dismisses an individual notification', () => {
    const id = service.success('First');
    service.info('Second');

    service.dismiss(id);

    expect(service.toasts()).toHaveLength(1);
    expect(service.toasts()[0].title).toBe('Second');
  });

  it('automatically dismisses notifications', () => {
    service.success('Created');

    vi.advanceTimersByTime(5000);

    expect(service.toasts()).toHaveLength(0);
  });

  it('keeps error notifications until dismissed', () => {
    service.error('Failed');

    vi.advanceTimersByTime(10000);

    expect(service.toasts()).toHaveLength(1);
  });

  it('clears all notifications', () => {
    service.success('Created');
    service.error('Failed');

    service.clear();

    expect(service.toasts()).toHaveLength(0);
  });
});
