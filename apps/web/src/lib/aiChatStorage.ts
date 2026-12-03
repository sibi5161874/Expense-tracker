import type { ChatMessage } from '@/components/shared/OrblingChatPanel';

export const AI_CHAT_HISTORY_STORAGE_KEY = 'kashmap_ai_chat_history';

/** Cap on persisted messages — keeps storage bounded and avoids resending an unbounded
 * transcript as prompt history after a reload. */
const MAX_PERSISTED_MESSAGES = 40;

// sessionStorage (tab-scoped, cleared on tab close) rather than localStorage: chat history can
// contain financial specifics the user may not want lingering indefinitely on a shared machine.
export function loadChatHistory(): ChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(AI_CHAT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((m): m is ChatMessage => {
      if (!m || typeof m !== 'object') return false;
      const candidate = m as ChatMessage;
      return (
        typeof candidate.id === 'string' &&
        typeof candidate.content === 'string' &&
        (candidate.role === 'user' || candidate.role === 'assistant')
      );
    });
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = messages.slice(-MAX_PERSISTED_MESSAGES);
    sessionStorage.setItem(AI_CHAT_HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage disabled/full (private browsing, quota) — chat still works, just won't persist.
  }
}

export function clearChatHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(AI_CHAT_HISTORY_STORAGE_KEY);
  } catch {
    // Non-blocking
  }
}
