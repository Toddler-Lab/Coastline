import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiChatProvider } from './gemini-chat.provider';

function makeConfig(overrides: Record<string, unknown> = {}): ConfigService {
  const values: Record<string, unknown> = {
    NODE_ENV: 'development',
    GEMINI_API_KEY: 'test-secret-gemini-key-12345',
    VIRTUAL_GUIDE_MODEL: 'gemini-2.5-flash',
    VIRTUAL_GUIDE_TIMEOUT_MS: 5000,
    VIRTUAL_GUIDE_MAX_OUTPUT_TOKENS: 512,
    ...overrides,
  };
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe('GeminiChatProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('disables external calls when NODE_ENV=test or GEMINI_API_KEY is unset', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const testEnvProvider = new GeminiChatProvider(makeConfig({ NODE_ENV: 'test' }));
    expect(testEnvProvider.isConfigured()).toBe(false);
    const res1 = await testEnvProvider.generateReply({
      message: 'Hello',
      history: [],
      catalogContext: 'Coxs Bazar',
      locale: 'en',
    });
    expect(res1).toEqual({ ok: false, reason: 'DISABLED' });

    const noKeyProvider = new GeminiChatProvider(makeConfig({ GEMINI_API_KEY: '' }));
    expect(noKeyProvider.isConfigured()).toBe(false);
    const res2 = await noKeyProvider.generateReply({
      message: 'Hello',
      history: [],
      catalogContext: 'Coxs Bazar',
      locale: 'en',
    });
    expect(res2).toEqual({ ok: false, reason: 'DISABLED' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('passes API key via x-goog-api-key header (never URL) and maps history roles', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Visit Laboni Beach at sunset.' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const provider = new GeminiChatProvider(makeConfig());
    const result = await provider.generateReply({
      message: 'Where should I watch sunset?',
      history: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello!' },
      ],
      catalogContext: "Active Destinations (1): Cox's Bazar (/d/coxs-bazar)",
      locale: 'en',
      destinationSlug: 'coxs-bazar',
    });

    expect(result).toEqual({
      ok: true,
      text: 'Visit Laboni Beach at sunset.',
      model: 'gemini-2.5-flash',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(String(url)).not.toContain('test-secret-gemini-key-12345');
    expect(String(url)).toContain('/models/gemini-2.5-flash:generateContent');
    const headers = init?.headers as Record<string, string>;
    expect(headers['x-goog-api-key']).toBe('test-secret-gemini-key-12345');

    const body = JSON.parse(String(init?.body)) as {
      contents: Array<{ role: string; parts: Array<{ text: string }> }>;
    };
    expect(body.contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
  });

  it('returns QUOTA on HTTP 429 and never logs API key or prompt text', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Quota exceeded', { status: 429 }),
    );
    const warnSpy = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});

    const provider = new GeminiChatProvider(makeConfig());
    const result = await provider.generateReply({
      message: 'TOP_SECRET_USER_PROMPT',
      history: [],
      catalogContext: 'Catalog',
      locale: 'en',
    });

    expect(result).toEqual({ ok: false, reason: 'QUOTA' });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = String(warnSpy.mock.calls[0]?.[0] ?? '');
    expect(logged).not.toContain('test-secret-gemini-key-12345');
    expect(logged).not.toContain('TOP_SECRET_USER_PROMPT');
  });

  it('returns UNAVAILABLE on network timeout or malformed response', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('Aborted', 'TimeoutError'));
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});

    const provider = new GeminiChatProvider(makeConfig());
    const result = await provider.generateReply({
      message: 'Hello',
      history: [],
      catalogContext: 'Catalog',
      locale: 'en',
    });

    expect(result).toEqual({ ok: false, reason: 'UNAVAILABLE' });
  });
});
