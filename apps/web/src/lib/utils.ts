import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').trim().replace(/\/+$/, '');

const rawWsBase = (process.env.NEXT_PUBLIC_WS_URL || '').trim() || API_BASE_URL;

export const WS_BASE_URL = rawWsBase
  .replace(/^https:\/\//i, 'wss://')
  .replace(/^http:\/\//i, 'ws://')
  .replace(/\/ws\/?$/i, '')
  .replace(/\/+$/, '');

export function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ballToneClass(badge: string): string {
  if (badge === 'W') return 'bg-red-500/20 text-red-300 border-red-500/50';
  if (badge === '6') return 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60';
  if (badge === '4') return 'bg-amber-400/25 text-amber-200 border-amber-400/60';
  if (badge.includes('wd') || badge.includes('nb')) return 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40';
  if (badge === '0') return 'bg-white/5 text-slate-400 border-white/10';
  return 'bg-slate-700/40 text-slate-100 border-slate-500/30';
}
