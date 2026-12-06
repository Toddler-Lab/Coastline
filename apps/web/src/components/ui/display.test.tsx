import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Money, PriceUnit, Rating } from './display';

describe('Money and PriceUnit', () => {
  it('keeps the English format by default', () => {
    const { container } = render(<PriceUnit from minor={350000} unit="night" />);
    expect(container.textContent).toBe('from Tk 3,500 / night');
  });

  it('writes Bangla money, the unit and "from" in Bangla', () => {
    const { container } = render(<PriceUnit from minor={350000} unit="night" lang="bn" />);
    expect(container.textContent).toBe('৳৩,৫০০ থেকে / রাত');
    const money = render(<Money minor={12345600} lang="bn" />);
    expect(money.container.textContent).toBe('৳১,২৩,৪৫৬');
  });
});

describe('Rating', () => {
  it('shows the average and count from real reviews', () => {
    const { container } = render(<Rating value={4.5} count={2} />);
    expect(container.textContent).toBe('4.5(2)out of 5');
  });

  it('says "New" instead of 0.0 when there are no ratings yet', () => {
    const { container } = render(<Rating value={0} count={0} />);
    expect(container.textContent).toBe('New, no ratings yet');
  });
});
