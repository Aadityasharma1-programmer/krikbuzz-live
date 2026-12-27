'use client';

import { useEffect, useRef } from 'react';
import type {
  BallEvent,
  ChatMessageDTO,
  InningsSummaryHighlight,
  LeaderboardEntry,
  MatchSummary,
  WsServerMessage,
} from '@krikbuzz/shared';
import { apiRequest } from '@/lib/api';
import { WS_BASE_URL } from '@/lib/utils';
import { useMatchStore } from '@/store/useMatchStore';

export function useMatchSocket(matchId = 'demo') {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disposedRef = useRef(false);

  useEffect(() => {
    disposedRef.current = false;
    const store = useMatchStore.getState();

    async function bootstrapAndConnect() {
      try {
        store.setConnection('connecting');
        const [matchRes, chatRes, boardRes] = await Promise.all([
          apiRequest<{ match: MatchSummary; summaries: InningsSummaryHighlight[] }>(
            `/api/matches/${matchId}`
          ),
          apiRequest<{ messages: ChatMessageDTO[] }>(`/api/matches/${matchId}/chat`),
          apiRequest<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${matchId}/leaderboard`),
        ]);

        const m = matchRes.match;
        const seedSince = Math.max(0, m.lastSeq - 40);
        const ballsRes = await apiRequest<{ balls: BallEvent[] }>(
          `/api/matches/${matchId}/balls?since=${seedSince}`
        );

        if (disposedRef.current) return;

        useMatchStore.getState().hydrateMatch({
          matchId: m.id,
          lastSeq: m.lastSeq,
          score: m.score,
          balls: ballsRes.balls,
          chat: chatRes.messages,
          leaderboard: boardRes.leaderboard,
          summaries: matchRes.summaries,
          simulatorRunning: m.simulatorRunning,
          intervalMs: m.intervalMs,
        });

        connectWs();
      } catch {
        if (disposedRef.current) return;
        useMatchStore.getState().setConnection('offline');
        reconnectTimerRef.current = setTimeout(bootstrapAndConnect, 2000);
      }
    }

    let fallbackPollTimer: ReturnType<typeof setInterval> | null = null;

    function startFallbackPolling() {
      if (fallbackPollTimer || disposedRef.current) return;
      fallbackPollTimer = setInterval(async () => {
        if (disposedRef.current) return;
        try {
          const currentLastSeq = useMatchStore.getState().lastSeq;
          const [ballsRes, chatRes, boardRes] = await Promise.all([
            apiRequest<{ balls: BallEvent[] }>(
              `/api/matches/${matchId}/balls?since=${currentLastSeq}`
            ),
            apiRequest<{ messages: ChatMessageDTO[] }>(`/api/matches/${matchId}/chat`),
            apiRequest<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${matchId}/leaderboard`),
          ]);
          const st = useMatchStore.getState();
          for (const b of ballsRes.balls) st.applyBall(b);
          for (const m of chatRes.messages) st.appendChat(m);
          st.setLeaderboard(boardRes.leaderboard);
        } catch {
          // ignore transient poll errors
        }
      }, 2500);
    }

    function stopFallbackPolling() {
      if (fallbackPollTimer) {
        clearInterval(fallbackPollTimer);
        fallbackPollTimer = null;
      }
    }

    function connectWs() {
      if (disposedRef.current) return;
      const currentLastSeq = useMatchStore.getState().lastSeq;
      let wsBase = WS_BASE_URL;
      if (typeof window !== 'undefined' && window.location.protocol === 'https:' && wsBase.startsWith('ws://')) {
        wsBase = wsBase.replace(/^ws:\/\//i, 'wss://');
      }
      const wsUrl = `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${currentLastSeq}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposedRef.current) return;
        stopFallbackPolling();
        useMatchStore.getState().setConnection('live');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as WsServerMessage;
          const st = useMatchStore.getState();
          switch (msg.type) {
            case 'ball':
              st.applyBall(msg);
              break;
            case 'commentary':
              st.applyCommentary(msg.ballSeq, msg.text, msg.status);
              break;
            case 'chat':
              st.appendChat(msg.message);
              break;
            case 'leaderboard':
              st.setLeaderboard(msg.leaderboard);
              break;
            case 'innings_summary':
              st.addSummary(msg.summary);
              break;
            case 'simulator_status':
              st.setSimulatorStatus(msg.running, msg.intervalMs, msg.status);
              break;
            case 'replay_complete':
              if (msg.replayedCount > 0) {
                st.setReplayedCount(msg.replayedCount);
              }
              break;
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = (event) => {
        if (disposedRef.current) return;
        console.warn('[Krikbuzz WS] Closed:', event.code, event.reason || '(no reason)', wsUrl);
        useMatchStore.getState().setConnection('reconnecting');
        startFallbackPolling();
        reconnectTimerRef.current = setTimeout(connectWs, 1500);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    void bootstrapAndConnect();

    return () => {
      disposedRef.current = true;
      stopFallbackPolling();
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [matchId]);
}
