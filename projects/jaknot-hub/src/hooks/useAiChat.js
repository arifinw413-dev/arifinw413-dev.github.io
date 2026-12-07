import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/apiClient';
import { useDataSource } from './useDataSource';

export const MAX_MESSAGE_CHARS = 2000; // mirrors the server limit (AI_MAX_MESSAGE_CHARS)
const RETRYABLE = new Set(['OLLAMA_TIMEOUT', 'OLLAMA_UNAVAILABLE', 'OLLAMA_ERROR', 'OLLAMA_BAD_RESPONSE', 'AI_BUSY', 'TIMEOUT', 'NETWORK']);
let nextId = 1;

/**
 * Chat state for the AI Assistant page. Status check and chat go through the JAKNOT HUB backend only.
 * phase: checking | backend_offline | ollama_unreachable | model_missing | error | ready
 */
export function useAiChat() {
  const ds = useDataSource();
  const [status, setStatus] = useState({ phase: 'checking', message: '', model: null });
  const [stats, setStats] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const last = useRef(null);
  const busy = useRef(false);

  const checkStatus = useCallback(async () => {
    if (ds.mode === 'demo') { setStatus({ phase: 'backend_offline', message: 'Backend JAKNOT HUB belum berjalan.', model: null }); setStats(null); return; }
    if (ds.mode !== 'live') return;
    setStatus((s) => ({ ...s, phase: 'checking' }));
    try {
      const h = await api.aiHealth();
      setStatus({ phase: h.status === 'unreachable' ? 'ollama_unreachable' : h.status, message: h.message, model: h.model });
    } catch (e) {
      setStatus({ phase: 'error', message: e.message, model: null });
    }
    api.productStats().then(setStats).catch(() => setStats(null));
  }, [ds.mode]);

  useEffect(() => { checkStatus(); }, [checkStatus]);

  const ask = useCallback(async (text, { append = true } = {}) => {
    const message = text.trim();
    if (!message || busy.current || message.length > MAX_MESSAGE_CHARS) return;
    busy.current = true;
    setError(null); setLoading(true);
    const history = messages.filter((m) => m.role === 'user' || m.role === 'assistant').slice(-4).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
    last.current = { message, history };
    if (append) setMessages((prev) => [...prev, { id: nextId++, role: 'user', content: message }]);
    try {
      const r = await api.aiChat(message, history);
      setMessages((prev) => [...prev, { id: nextId++, role: 'assistant', content: r.reply, dataStatus: r.dataStatus, elapsedMs: r.elapsedMs }]);
    } catch (e) {
      setError({ message: e.message, code: e.code, retryable: RETRYABLE.has(e.code) });
      if (e.code === 'OLLAMA_UNAVAILABLE' || e.code === 'MODEL_NOT_INSTALLED') checkStatus();
    } finally {
      busy.current = false; setLoading(false);
    }
  }, [messages, checkStatus]);

  const retry = useCallback(() => { if (last.current) ask(last.current.message, { append: false }); }, [ask]);

  return { status, stats, messages, loading, error, ask, retry, checkStatus, dismissError: () => setError(null), ready: status.phase === 'ready' };
}
