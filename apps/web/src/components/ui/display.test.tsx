import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Money, PriceUnit } from './display';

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
