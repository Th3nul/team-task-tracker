import { TestBed } from '@angular/core/testing';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  const close = vi.fn();

  beforeEach(async () => {
    close.mockClear();

    await TestBed.configureTestingModule({
      imports: [ConfirmDialog],
      providers: [
        {
          provide: DIALOG_DATA,
          useValue: {
            title: 'Delete project?',
            message: 'This action cannot be undone.',
            destructive: true
          }
        },
        {
          provide: DialogRef,
          useValue: { close }
        }
      ]
    }).compileComponents();
  });

  it('renders the supplied title', () => {
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('h2').textContent
    ).toContain('Delete project?');
  });

  it('returns false when cancelled', () => {
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button');
    buttons[0].click();

    expect(close).toHaveBeenCalledWith(false);
  });

  it('returns true when confirmed', () => {
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button');
    buttons[1].click();

    expect(close).toHaveBeenCalledWith(true);
  });
});
