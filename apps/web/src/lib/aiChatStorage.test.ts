import { describe, expect, it, beforeEach, vi } from 'vitest';
import { loadChatHistory, saveChatHistory, clearChatHistory, AI_CHAT_HISTORY_STORAGE_KEY } from './aiChatStorage';
import type { ChatMessage } from '@/components/shared/OrblingChatPanel';

function makeMessage(id: string, role: ChatMessage['role'] = 'user'): ChatMessage {
  return { id, role, content: `message ${id}`, timestamp: '10:00 AM' };
}

describe('aiChatStorage', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
      length: store.size,
      key: () => null,
    };
    vi.stubGlobal('window', {});
    vi.stubGlobal('sessionStorage', mockStorage);
  });

  it('returns an empty array when nothing is stored', () => {
    expect(loadChatHistory()).toEqual([]);
  });

  it('round-trips a saved conversation', () => {
    const messages = [makeMessage('1'), makeMessage('2', 'assistant')];
    saveChatHistory(messages);
    expect(loadChatHistory()).toEqual(messages);
  });

  it('caps persisted history at the last 40 messages', () => {
    const messages = Array.from({ length: 50 }, (_, i) => makeMessage(String(i)));
    saveChatHistory(messages);
    const restored = loadChatHistory();
    expect(restored).toHaveLength(40);
    expect(restored[0]!.id).toBe('10');
    expect(restored.at(-1)!.id).toBe('49');
  });

  it('ignores malformed stored JSON instead of throwing', () => {
    store.set(AI_CHAT_HISTORY_STORAGE_KEY, '{not json');
    expect(loadChatHistory()).toEqual([]);
  });

  it('filters out entries missing required fields', () => {
    store.set(AI_CHAT_HISTORY_STORAGE_KEY, JSON.stringify([{ id: '1' }, makeMessage('2')]));
    expect(loadChatHistory()).toEqual([makeMessage('2')]);
  });

  it('clears persisted history', () => {
    saveChatHistory([makeMessage('1')]);
    clearChatHistory();
    expect(loadChatHistory()).toEqual([]);
  });

  it('degrades gracefully when sessionStorage throws', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    });
    expect(() => saveChatHistory([makeMessage('1')])).not.toThrow();
    expect(loadChatHistory()).toEqual([]);
  });
});
