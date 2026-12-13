import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';

import { ButtonDirective } from './button.directive';

@Component({
  standalone: true,
  imports: [ButtonDirective],
  template: `
    <button appButton type="button">Default</button>

    <button
      appButton
      variant="danger"
      size="lg"
      type="button"
    >
      Delete
    </button>

    <button appButton disabled type="button">
      Disabled
    </button>
  `
})
class TestHost {}

describe('ButtonDirective', () => {
  let buttons: NodeListOf<HTMLButtonElement>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHost]
    }).compileComponents();

    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();

    buttons = fixture.nativeElement.querySelectorAll('button');
  });

  it('applies the base button class', () => {
    expect(buttons[0].classList.contains('ui-button')).toBe(true);
  });

  it('defaults to the primary variant', () => {
    expect(
      buttons[0].classList.contains('ui-button-primary')
    ).toBe(true);
  });

  it('supports the danger variant', () => {
    expect(
      buttons[1].classList.contains('ui-button-danger')
    ).toBe(true);
  });

  it('supports large buttons', () => {
    expect(
      buttons[1].classList.contains('ui-button-lg')
    ).toBe(true);
  });

  it('preserves native disabled behavior', () => {
    expect(buttons[2].disabled).toBe(true);
  });
});
