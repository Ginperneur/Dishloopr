import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { B } from '@/components/eigenaar/ui';

export type ClaimCodeState = { id: string; email: string; sentAt: string | null; attempts: number; expiresAt: string | null };

export async function claimCall(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('verify-claim', { body });
  if (error) {
    let message = error.message;
    try { const detail = await error.context?.json(); if (detail?.error) message = detail.error; } catch { /* transport failure */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

// Code step of the owner mockup (claims(), p === 'code'). `heading` off when the page renders its own title.
export function ClaimCodeForm({ initial, onVerified, heading = true }: { initial: ClaimCodeState; onVerified: () => void; heading?: boolean }) {
  const [state, setState] = useState(initial);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { setState(initial); }, [initial]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const wait = state.sentAt ? Math.max(0, Math.ceil((Date.parse(state.sentAt) + 60000 - now) / 1000)) : 0;
  const blocked = state.attempts >= 5 || (state.expiresAt !== null && Date.parse(state.expiresAt) < now);
  const minutes = state.expiresAt ? Math.max(0, Math.ceil((Date.parse(state.expiresAt) - now) / 60000)) : null;
  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await claimCall({ action: 'verify_domain_code', claimId: state.id, code }); onVerified(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Bevestigen mislukt');
      try { const data = await claimCall({ action: 'code_status', claimId: state.id }); setState(data); } catch { /* keep error */ }
    } finally { setBusy(false); }
  };
  const resend = async () => {
    setBusy(true); setError('');
    try { const data = await claimCall({ action: 'send_domain_code', claimId: state.id, email: state.email });
      setState({ ...state, sentAt: data.sentAt, expiresAt: data.expiresAt, attempts: 0 }); setCode(''); setNow(Date.now());
    } catch (e) { setError(e instanceof Error ? e.message : 'Versturen mislukt'); } finally { setBusy(false); }
  };
  return <div className="stack">
    {heading && <>
      <h2 className="text-lg font-semibold">Vul je code in</h2>
      <p className="text-sm text-muted-foreground">Code verstuurd naar {state.email}. De code is 30 minuten geldig.</p>
    </>}
    <form className="stack" onSubmit={verify}>
      <label className="field">
        Code van 6 cijfers
        <input className="digits" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
          value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      </label>
      <small role="status">
        {blocked ? 'Vraag een nieuwe code aan.' : `${Math.max(0, 5 - state.attempts)} pogingen over` + (minutes !== null ? ` · nog ${minutes} min geldig` : '')}
      </small>
      <B kind="primary" type="submit" disabled={busy || blocked || code.length !== 6}>Bevestigen<ArrowRight /></B>
    </form>
    {error && <p role="alert" className="error">{error}</p>}
    <B kind="plain" type="button" onClick={resend} disabled={busy || wait > 0 || !state.email}>Code opnieuw sturen{wait > 0 ? ` (${wait} s)` : ''}</B>
  </div>;
}
