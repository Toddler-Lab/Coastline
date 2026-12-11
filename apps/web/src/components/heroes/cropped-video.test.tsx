import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { CroppedVideo, WATERMARK_CROP } from './cropped-video';

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches,
      media: '',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

const play = vi.fn<() => Promise<void>>();
const pause = vi.fn();

beforeEach(() => {
  mockMatchMedia(false);
  play.mockReset().mockResolvedValue(undefined);
  pause.mockReset();
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause });
  Object.defineProperty(HTMLMediaElement.prototype, 'load', { configurable: true, value: vi.fn() });
});

afterEach(() => {
  document.documentElement.classList.remove('lite');
});

const CLIP = { src: '/media/video/sylhet.mp4', poster: '/media/places/sylhet_poster.webp' };

describe('CroppedVideo', () => {
  it('renders poster and video cropped from the top so the bottom strip is out of frame', () => {
    const { container } = render(<CroppedVideo {...CLIP} lang="en" />);
    const frame = container.querySelector('[data-cropped-video]')!;
    expect(frame.className).toContain('overflow-hidden');

    const expected = `${100 / (1 - WATERMARK_CROP)}%`;
    const img = frame.querySelector('img')!;
    const video = frame.querySelector('video')!;
    for (const media of [img, video]) {
      expect(media.style.height).toBe(expected);
      expect(media.className).toContain('top-0');
      expect(media.className).toContain('object-top');
      expect(media.className).toContain('object-cover');
    }
    expect(img.getAttribute('src')).toBe(CLIP.poster);
    expect(video.getAttribute('src')).toBe(CLIP.src);
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.hasAttribute('controls')).toBe(false);
  });

  it('pauses and resumes from its button', () => {
    render(<CroppedVideo {...CLIP} lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause video' }));
    expect(pause).toHaveBeenCalled();
    play.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Play video' }));
    expect(play).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause video' })).toBeTruthy();
  });

  it('shows the poster only under reduced motion', () => {
    mockMatchMedia(true);
    const { container } = render(<CroppedVideo {...CLIP} lang="en" />);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the poster only in lite mode', () => {
    document.documentElement.classList.add('lite');
    const { container } = render(<CroppedVideo {...CLIP} lang="en" />);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();
  });

  it('plays a clip the visitor asked for even under reduced motion or lite', () => {
    mockMatchMedia(true);
    document.documentElement.classList.add('lite');
    const { container } = render(<CroppedVideo {...CLIP} lang="en" requested />);
    expect(container.querySelector('video')?.getAttribute('src')).toBe(CLIP.src);
    expect(screen.getByRole('button', { name: 'Pause video' })).toBeTruthy();
  });

  it('offers Play when the browser blocks autoplay', async () => {
    play.mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));
    render(<CroppedVideo {...CLIP} lang="en" />);
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Play video' })).toBeTruthy();
  });

  it('draws an optional shade over the clip but under the Pause button', () => {
    const { container } = render(<CroppedVideo {...CLIP} lang="en" shade="test-shade" />);
    const frame = container.querySelector('[data-cropped-video]')!;
    const shade = frame.querySelector('.test-shade')!;
    const video = frame.querySelector('video')!;
    const button = screen.getByRole('button', { name: 'Pause video' });
    expect(shade.getAttribute('aria-hidden')).toBe('true');
    expect(video.compareDocumentPosition(shade) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(shade.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('sends only the poster in server HTML, so Save-Data and reduced-motion visitors never fetch the clip', () => {
    const html = renderToString(<CroppedVideo {...CLIP} lang="en" />);
    expect(html).toContain(CLIP.poster);
    expect(html).not.toContain('<video');
    expect(html).not.toContain(CLIP.src);
    expect(html).not.toContain('Pause video');
  });

  it('shows a clip whose first frame was already decoded when it mounted', () => {
    const readyState = vi
      .spyOn(HTMLMediaElement.prototype, 'readyState', 'get')
      .mockReturnValue(HTMLMediaElement.HAVE_ENOUGH_DATA);
    const { container } = render(<CroppedVideo {...CLIP} lang="en" />);
    expect(container.querySelector('video')!.className).toContain('opacity-100');
    readyState.mockRestore();
  });

  it('keeps the button in step when the browser pauses or resumes the clip', () => {
    const { container } = render(<CroppedVideo {...CLIP} lang="en" />);
    const video = container.querySelector('video')!;
    fireEvent.pause(video);
    expect(screen.getByRole('button', { name: 'Play video' })).toBeTruthy();
    fireEvent.play(video);
    expect(screen.getByRole('button', { name: 'Pause video' })).toBeTruthy();
  });

  it('passes poster renditions through as srcset and sizes', () => {
    const { container } = render(
      <CroppedVideo {...CLIP} lang="en" posterSrcSet="/a-1280.webp 1280w" posterSizes="100vw" />,
    );
    const img = container.querySelector('img')!;
    expect(img.getAttribute('srcset')).toBe('/a-1280.webp 1280w');
    expect(img.getAttribute('sizes')).toBe('100vw');
  });

  it('names the button in Bangla', () => {
    render(<CroppedVideo {...CLIP} lang="bn" />);
    expect(screen.getByRole('button', { name: 'ভিডিও থামান' })).toBeTruthy();
  });
});
