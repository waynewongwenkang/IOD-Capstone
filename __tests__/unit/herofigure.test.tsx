import React from 'react';
import { render } from '@testing-library/react';
import HeroFigure from '../../app/components/ui/HeroFigure';

describe('HeroFigure', () => {
  it('renders a decorative svg with aria-hidden and accepts className', () => {
    render(<HeroFigure className="test-hero" />);
    const svg = document.querySelector('svg');
    expect(svg).toBeTruthy();
    // aria-hidden attribute should be present
    const svgEl = document.querySelector('svg');
    expect(svgEl).toHaveAttribute('aria-hidden');
    // className applied
    expect(svgEl).toHaveClass('test-hero');
  });
});
