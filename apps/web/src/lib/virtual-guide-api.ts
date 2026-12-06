import type {
  VirtualGuideChatRequest,
  VirtualGuideChatResponse,
  VirtualGuideStatusResponse,
} from '@coastline/api-contracts';
import { clientApi } from './api';

export async function getVirtualGuideStatus(): Promise<VirtualGuideStatusResponse> {
  return clientApi<VirtualGuideStatusResponse>('/virtual-guide/status');
}

export async function sendVirtualGuideMessage(
  body: VirtualGuideChatRequest,
): Promise<VirtualGuideChatResponse> {
  return clientApi<VirtualGuideChatResponse>('/virtual-guide/chat', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
