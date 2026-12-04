import { API_BASE } from './client'

const tg = (window as any).Telegram?.WebApp

const headers = (): HeadersInit => ({
  'X-Init-Data': tg?.initData || '',
  'Content-Type': 'application/json',
})

export interface TmBox { id: string; email: string; created_at: number; expires_at: number }
export interface TmStatus { enabled: boolean; premium: boolean; domain: string; max: number; ttl_h: number; boxes: TmBox[]; now: number }
export interface TmMsgShort { id: string; from: string; subject: string; received_at: number }
export interface TmMsg extends TmMsgShort { to: string; text: string; html: string }
export type TmErr = { error: string; text?: string }

async function call<T>(method: string, path: string, body?: unknown): Promise<T & Partial<TmErr>> {
  const res = await fetch(API_BASE + path, { method, headers: headers(), body: body !== undefined ? JSON.stringify(body) : undefined })
  return res.json().catch(() => ({ error: `HTTP ${res.status}` }))
}

export const tempmail = {
  status: () => call<TmStatus>('GET', '/api/tempmail'),
  create: (name?: string, ttl?: 1 | 24) => call<{ box: TmBox }>('POST', '/api/tempmail', { name: name || '', ttl: ttl ?? 24 }),
  suggest: () => call<{ name: string }>('GET', '/api/tempmail/suggest'),
  messages: (id: string) => call<{ box: TmBox; messages: TmMsgShort[]; total: number }>('GET', `/api/tempmail/${id}`),
  message: (id: string, mid: string) => call<{ message: TmMsg }>('GET', `/api/tempmail/${id}/${mid}`),
  remove: (id: string) => call<{ ok: boolean }>('DELETE', `/api/tempmail/${id}`),
}
