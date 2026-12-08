import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EmergencyFacilities } from './emergency-facilities';
vi.mock('@/lib/api', () => ({ clientApi: vi.fn().mockResolvedValue([]) }));
describe('emergency Nearby display', () => {
  it('keeps call guidance available when Nearby fails', () => {
    render(<EmergencyFacilities initialItems={[]} offline lang="en" />);
    expect(screen.getByRole('alert').textContent).toContain('call the numbers above');
  });
  it('requests location only after a visitor chooses it and handles permission denial', async () => {
    const locate = vi.fn((_success, error) => error());
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: locate },
    });
    render(<EmergencyFacilities initialItems={[]} offline={false} lang="bn" />);
    expect(locate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'আমার অবস্থান ব্যবহার করুন' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(locate).toHaveBeenCalledOnce();
  });
});
