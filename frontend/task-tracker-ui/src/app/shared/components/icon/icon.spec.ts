import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { Icon } from './icon';
import { ICON_PATHS } from './icon-paths';

describe('Icon', () => {
  it('renders the requested SVG path', async () => {
    await TestBed.configureTestingModule({
      imports: [Icon]
    }).compileComponents();

    const fixture = TestBed.createComponent(Icon);

    fixture.componentRef.setInput('name', 'dashboard');
    fixture.detectChanges();

    const path = fixture.nativeElement.querySelector('path');

    expect(path.getAttribute('d')).toBe(ICON_PATHS.dashboard);
  });

  it('supports custom icon sizes', async () => {
    await TestBed.configureTestingModule({
      imports: [Icon]
    }).compileComponents();

    const fixture = TestBed.createComponent(Icon);

    fixture.componentRef.setInput('name', 'plus');
    fixture.componentRef.setInput('size', 32);
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg');

    expect(svg.getAttribute('width')).toBe('32');
    expect(svg.getAttribute('height')).toBe('32');
  });

  it('hides decorative icons from assistive technology', async () => {
    await TestBed.configureTestingModule({
      imports: [Icon]
    }).compileComponents();

    const fixture = TestBed.createComponent(Icon);

    fixture.componentRef.setInput('name', 'check');
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg');

    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });
});
