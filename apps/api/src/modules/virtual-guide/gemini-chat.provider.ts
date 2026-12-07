import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { VirtualGuideHistoryTurn } from '@coastline/api-contracts';

export type GeminiChatResult =
  | { ok: true; text: string; model: string }
  | { ok: false; reason: 'DISABLED' | 'QUOTA' | 'UNAVAILABLE' };

interface GeminiResponseBody {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

@Injectable()
export class GeminiChatProvider {
  private readonly logger = new Logger(GeminiChatProvider.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const nodeEnv = this.config.get<string>('NODE_ENV');
    const apiKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    return Boolean(apiKey) && nodeEnv !== 'test';
  }

  getModelName(): string {
    return this.config.get<string>('VIRTUAL_GUIDE_MODEL')?.trim() || 'gemini-flash-lite-latest';
  }

  async generateReply(params: {
    message: string;
    history: VirtualGuideHistoryTurn[];
    catalogContext: string;
    locale: 'en' | 'bn';
    destinationSlug?: string | null;
  }): Promise<GeminiChatResult> {
    const apiKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey || this.config.get<string>('NODE_ENV') === 'test') {
      return { ok: false, reason: 'DISABLED' };
    }

    const model = this.getModelName();
    const timeoutMs = this.config.get<number>('VIRTUAL_GUIDE_TIMEOUT_MS') ?? 12000;
    const maxOutputTokens = this.config.get<number>('VIRTUAL_GUIDE_MAX_OUTPUT_TOKENS') ?? 600;

    const systemText = [
      'You are Nautix (নটিক্স), Coastline’s intelligent virtual travel guide for Bangladesh destinations.',
      'Rules:',
      '- Always identify yourself as Nautix, Coastline’s travel guide. Never mention Google, Gemini, or any underlying AI model or provider.',
      '- Coastline is an independent booking platform. Never imply government endorsement, official tariffs, police verification, or emergency dispatch.',
      '- For emergencies, advise calling 999 and checking /help/emergency.',
      '- Never ask for or accept passwords, card numbers, CVVs, wallet PINs, or one-time codes.',
      '- Ground recommendations in the supplied Coastline catalog below. Do not invent fake booking URLs or claim unverified opening hours/prices.',
      '- Suggest opening /planner when the user wants to map stops or share a route with a hired ride.',
      `- Reply concisely in ${params.locale === 'bn' ? 'Bangla (বাংলা)' : 'English'} using plain text or short bullet points.`,
      params.destinationSlug ? `Current destination focus: ${params.destinationSlug}` : '',
      '',
      'Coastline Live Catalog:',
      params.catalogContext,
    ]
      .filter(Boolean)
      .join('\n');

    const contents = [
      ...params.history.slice(-8).map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
      })),
      {
        role: 'user',
        parts: [{ text: params.message }],
      },
    ];

    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens,
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.status === 429) {
        this.logger.warn('GeminiChatProvider fallback: HTTP 429 quota exceeded');
        return { ok: false, reason: 'QUOTA' };
      }

      if (!res.ok) {
        this.logger.warn(`GeminiChatProvider fallback: HTTP ${res.status}`);
        return { ok: false, reason: 'UNAVAILABLE' };
      }

      const data = (await res.json()) as GeminiResponseBody;
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() ?? '';

      if (!text) {
        this.logger.warn('GeminiChatProvider fallback: empty candidate text');
        return { ok: false, reason: 'UNAVAILABLE' };
      }

      return { ok: true, text, model };
    } catch (err) {
      const safeName = err instanceof Error ? err.name : 'Error';
      this.logger.warn(`GeminiChatProvider fallback: ${safeName}`);
      return { ok: false, reason: 'UNAVAILABLE' };
    }
  }
}
