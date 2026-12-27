'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import type { ChatMessageDTO } from '@krikbuzz/shared';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useMatchStore } from '@/store/useMatchStore';
import { formatTime } from '@/lib/utils';

export function FanChat({ matchId }: { matchId: string }) {
  const { token, user, clearSession } = useAuthStore();
  const chat = useMatchStore((s) => s.chat);
  const appendChat = useMatchStore((s) => s.appendChat);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chat.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !token) return;
    setSending(true);
    setError(null);
    try {
      const created = await apiRequest<ChatMessageDTO>(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        token,
        body: { text: trimmed },
      });
      appendChat(created);
      setText('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        setError('Your session expired. Please log in again to chat.');
      } else if (err instanceof ApiError && err.status === 422) {
        setError(`Blocked by moderation (HTTP 422): ${err.message}`);
      } else if (err instanceof ApiError && err.status === 429) {
        setError(`Slow down (HTTP 429): ${err.message}`);
      } else {
        setError((err as Error).message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="glass-panel flex h-[430px] flex-col rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400" />
          <h2 className="font-display text-xl font-bold tracking-wide text-white">Fan Chat</h2>
        </div>
        <span className="text-[11px] text-slate-400">AI moderated · 5/10s</span>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto rounded-xl border border-white/6 bg-black/25 p-3">
        {chat.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">
            No messages yet. Kick off the match conversation!
          </p>
        ) : (
          chat.map((m) => (
            <div key={m.id} className="rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald-300 text-xs">{m.name}</span>
                <span className="text-[10px] text-slate-500 tabular-nums">{formatTime(m.ts)}</span>
              </div>
              <p className="mt-0.5 break-words text-slate-100">{m.text}</p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200"
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {user ? (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="Cheer your team…"
            aria-label="Chat message"
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-500 px-3.5 py-2 text-pitch-950 font-semibold hover:bg-emerald-400 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs text-slate-300">
          <span>Log in to join the chat.</span>
          <Link href="/login" className="font-semibold text-stadium-gold hover:underline">
            Log in →
          </Link>
        </div>
      )}
    </div>
  );
}
