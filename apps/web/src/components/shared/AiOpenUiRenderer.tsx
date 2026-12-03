'use client';

import { useEffect, useMemo, useRef } from 'react';
import { createParser, Renderer, type OpenUIError } from '@openuidev/react-lang';
import { kashmapAiLibrary } from '@/lib/ai-ui/library';
import { logWarn } from '@/lib/logger';
import { AiMarkdown } from './AiMarkdown';

interface AiOpenUiRendererProps {
  content: string;
  isStreaming?: boolean;
  model?: string;
  onQuickReply?: (text: string) => void;
}

/**
 * Checks whether a response appears to contain OpenUI Lang statements (`id = Component(...)`)
 * so plain conversational Markdown replies (e.g. "hi") fall back cleanly without logging
 * spurious parse failures.
 */
function looksLikeOpenUiDsl(text: string): boolean {
  return /(?:^|\n)\s*[a-zA-Z_]\w*\s*=\s*[A-Z]\w*\s*\(/m.test(text);
}

export function AiOpenUiRenderer({
  content,
  isStreaming = false,
  model = 'openai/gpt-oss-120b',
  onQuickReply,
}: AiOpenUiRendererProps) {
  const loggedFailureRef = useRef<string | null>(null);

  const parsed = useMemo(() => {
    if (!content.trim()) {
      return { ok: false as const, threw: false, hasRoot: false };
    }
    try {
      const parser = createParser(kashmapAiLibrary.toJSONSchema());
      const result = parser.parse(content);
      const hasRoot = Boolean(result?.root);
      return { ok: hasRoot, threw: false, hasRoot };
    } catch {
      return { ok: false as const, threw: true, hasRoot: false };
    }
  }, [content]);

  useEffect(() => {
    if (isStreaming || !content.trim()) return;
    if (!parsed.ok && (parsed.threw || looksLikeOpenUiDsl(content))) {
      if (loggedFailureRef.current !== content) {
        loggedFailureRef.current = content;
        logWarn('openui_parse_failure', 'OpenUI DSL parse failure — falling back to Markdown', {
          event: 'openui_parse_failure',
          model,
          first_120_chars_of_response: content.slice(0, 120),
        });
      }
    }
  }, [isStreaming, content, parsed.ok, parsed.threw, model]);

  if (!parsed.ok) {
    return <AiMarkdown content={content} />;
  }

  return (
    <Renderer
      response={content}
      library={kashmapAiLibrary}
      isStreaming={isStreaming}
      onAction={(event) => {
        if (event.type === 'quick_reply' && onQuickReply) {
          const text = typeof event.params?.option === 'string' ? event.params.option : '';
          if (text) onQuickReply(text);
        }
      }}
      onError={(errors: OpenUIError[]) => {
        if (!isStreaming && errors.length > 0 && loggedFailureRef.current !== content) {
          loggedFailureRef.current = content;
          logWarn('openui_parse_failure', 'OpenUI renderer reported errors', {
            event: 'openui_parse_failure',
            model,
            first_120_chars_of_response: content.slice(0, 120),
          });
        }
      }}
    />
  );
}
