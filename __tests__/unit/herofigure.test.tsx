import React from 'react';
import { render } from '@testing-library/react';
import HeroFigure from '../../app/components/ui/HeroFigure';

describe('HeroFigure', () => {
  it('renders a decorative video placeholder with aria-hidden and accepts className', () => {
    const { container } = render(<HeroFigure className="test-hero" />);
    // Outermost element is the wrapper div
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toBeTruthy();
    // aria-hidden must be present on the wrapper
    expect(wrapper).toHaveAttribute('aria-hidden');
    // className is applied to the wrapper
    expect(wrapper).toHaveClass('test-hero');
    // A <video> element should exist inside
    const video = container.querySelector('video');
    expect(video).toBeTruthy();
  });
});
