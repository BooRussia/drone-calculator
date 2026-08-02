import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { QuoteSnapshot } from './snapshot'
import { buildSignUrl, encodeSnapshotPayload } from './shareCodec'

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let client: SupabaseClient | null = null

function sb(): SupabaseClient | null {
  if (!URL || !ANON) return null
  if (!client) client = createClient(URL, ANON)
  return client
}

export function shareBackendReady(): boolean {
  return Boolean(URL && ANON)
}

export interface SharedQuoteView {
  status: string
  detail_level: string
  snapshot: QuoteSnapshot
  signer_name: string | null
  signed_at: string | null
  expires_at: string | null
  expired: boolean
}

export async function createSigningLink(
  snapshot: QuoteSnapshot,
  detailLevel: 'summary' | 'itemized' = 'itemized',
): Promise<{ url: string; mode: 'id' | 'payload'; token: string }> {
  const supabase = sb()
  if (supabase) {
    const { data, error } = await supabase.rpc('drone_create_shared_quote', {
      p_snapshot: snapshot,
      p_detail_level: detailLevel,
      p_expires_days: snapshot.validDays || 30,
    })
    if (!error && data) {
      const token = String(data)
      return { url: buildSignUrl(token, 'id'), mode: 'id', token }
    }
    console.warn('[share] Supabase create failed, falling back to payload link', error)
  }

  const payload = encodeSnapshotPayload(snapshot)
  return { url: buildSignUrl(payload, 'payload'), mode: 'payload', token: payload }
}

export async function fetchSharedQuote(token: string): Promise<SharedQuoteView> {
  const supabase = sb()
  if (!supabase) throw new Error('Supabase not configured')

  const { data, error } = await supabase.rpc('drone_get_shared_quote', {
    p_token: token,
  })
  if (error) throw error
  if (!data) throw new Error('not_found')
  return data as SharedQuoteView
}

export async function signSharedQuote(opts: {
  token: string
  signerName: string
  signature: string
  consent: boolean
}): Promise<{ ok: boolean; alreadySigned?: boolean; signed_at?: string; signer_name?: string; error?: string; status?: string }> {
  const supabase = sb()
  if (!supabase) throw new Error('Supabase not configured')

  const { data, error } = await supabase.rpc('drone_sign_shared_quote', {
    p_token: opts.token,
    p_signer_name: opts.signerName,
    p_signature: opts.signature,
    p_consent: opts.consent,
  })
  if (error) throw error
  return data as {
    ok: boolean
    alreadySigned?: boolean
    signed_at?: string
    signer_name?: string
    error?: string
    status?: string
  }
}
