import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './button';

afterEach(cleanup);

describe('Button pending state (design.md §3.7)', () => {
  it('is aria-busy, ignores presses and keeps its label in the DOM while pending', () => {
    const onClick = vi.fn();
    render(
      <Button pending onClick={onClick}>
        Pay now
      </Button>,
    );
    const button = screen.getByRole('button', { name: /Pay now/ });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('inert')).toBe(true);
    // The label stays (faded) so the width does not change; a spinner overlays it.
    expect(screen.getByText('Pay now')).toBeTruthy();
    expect(button.querySelector('[data-spinner]')).not.toBeNull();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('treats the legacy loading prop as pending', () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole('button', { name: /Save/ }).getAttribute('aria-busy')).toBe('true');
  });

  it('shows no spinner and is not busy at rest', () => {
    render(<Button>Book</Button>);
    const button = screen.getByRole('button', { name: 'Book' });
    expect(button.getAttribute('aria-busy')).toBeNull();
    expect(button.querySelector('[data-spinner]')).toBeNull();
  });
});

describe('Button disabled state', () => {
  it('is disabled, not busy, and ignores presses', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Book
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Book' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBeNull();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Button sizes and press feedback', () => {
  it('has a 64 px large size and a 48 px default (DESIGN.md button-primary)', () => {
    render(
      <>
        <Button size="lg">Large</Button>
        <Button>Default</Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Large' }).className).toContain('h-16');
    expect(screen.getByRole('button', { name: 'Default' }).className).toContain('h-12');
  });

  it('draws a ripple on primary buttons when pressed', () => {
    render(<Button>Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    fireEvent.pointerDown(button, { clientX: 5, clientY: 5 });
    expect(button.querySelector('[data-ripple]')).not.toBeNull();
  });

  it('does not ripple secondary buttons', () => {
    render(<Button variant="secondary">Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    fireEvent.pointerDown(button, { clientX: 5, clientY: 5 });
    expect(button.querySelector('[data-ripple]')).toBeNull();
  });
});
