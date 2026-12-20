import { supabase } from '@/integrations/supabase/client';
import { approveClaimRequest, rejectClaimRequest } from '@/lib/claimApproval';

/**
 * One list for the three kinds of open claim, keyed on source plus request ID:
 * - proof: an owner uploaded a document; the verify-claim function approves or rejects it.
 * - verification: e-mail or phone verified; the admin confirms the owner.
 * - legacy: an old claim_requests row; the only kind that may be handled in bulk.
 * Every action reuses the existing, tested steps of the screen it came from.
 */
export type ClaimSource = 'proof' | 'verification' | 'legacy';

export interface OpenClaim {
  key: string;
  source: ClaimSource;
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantCity: string | null;
  restaurantPic: string | null;
  claimStatus: string | null;
  createdAt: string;
  status: string;
  applicant: string;
  email: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  proof?: any;
  files: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
const OPEN = ['pending', 'email_verified', 'phone_verified'];
const RESTAURANT = 'id, name, images, claim_status, cities:city_id (name)';

export async function fetchOpenClaims(): Promise<OpenClaim[]> {
  const [claims, legacy] = await Promise.all([
    db.from('restaurant_claims')
      .select(`id, user_id, restaurant_id, status, verification_method, verification_proof, created_at, restaurant:restaurants!restaurant_claims_restaurant_id_fkey (${RESTAURANT})`)
      .in('status', OPEN).order('created_at', { ascending: true }),
    db.from('claim_requests')
      .select(`id, user_id, restaurant_id, created_at, status, restaurant:restaurants (${RESTAURANT})`)
      .eq('status', 'pending').order('created_at', { ascending: true }),
  ]);
  if (claims.error) throw claims.error;
  if (legacy.error) throw legacy.error;
  const userIds = [...new Set([...(claims.data ?? []), ...(legacy.data ?? [])].map((c: { user_id: string }) => c.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase.from('profiles').select('id, name, email').in('id', userIds)
    : { data: [] };
  const who = new Map((profiles ?? []).map((p) => [p.id, p]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const base = (c: any, source: ClaimSource): OpenClaim => ({
    key: source + ':' + c.id,
    source,
    id: c.id,
    userId: c.user_id,
    restaurantId: c.restaurant_id,
    restaurantName: c.restaurant?.name ?? 'Onbekend restaurant',
    restaurantCity: c.restaurant?.cities?.name ?? null,
    restaurantPic: c.restaurant?.images?.[0] ?? null,
    claimStatus: c.restaurant?.claim_status ?? null,
    createdAt: c.created_at,
    status: c.status,
    applicant: c.verification_proof?.full_name || who.get(c.user_id)?.name || who.get(c.user_id)?.email || 'Onbekende aanvrager',
    email: who.get(c.user_id)?.email ?? null,
    proof: c.verification_proof ?? null,
    files: c.verification_proof?.files ?? [],
  });
  return [
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...(claims.data ?? []).map((c: any) => base(c, c.verification_method === 'manual_proof' && c.status === 'pending' ? 'proof' : 'verification')),
    // submit_manual also writes a claim_requests row; that claim is handled through its restaurant_claims row.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...(legacy.data ?? []).filter((c: any) => !(claims.data ?? []).some((o: any) => o.restaurant_id === c.restaurant_id && o.user_id === c.user_id))
      .map((c: unknown) => base(c, 'legacy')),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export const CLAIM_KIND: Record<ClaimSource, string> = { proof: 'Bewijsstuk', verification: 'Verificatie', legacy: 'Claimverzoek' };

async function log(actorId: string, type: string, category: string, c: OpenClaim, before: unknown, after: unknown) {
  const { error } = await supabase.from('claim_activity_logs').insert({
    actor_id: actorId, actor_role: 'admin', action_type: type, action_category: category,
    claim_id: c.id, restaurant_id: c.restaurantId, before_data: before as never, after_data: after as never,
  });
  if (error) console.error('claim log', error);
}

const check = ({ error }: { error: { message: string } | null }) => { if (error) throw new Error(error.message); };

export async function approveClaim(c: OpenClaim, actorId: string) {
  if (c.source === 'proof') {
    const { data, error } = await supabase.functions.invoke('verify-claim', { body: { action: 'admin_approve', claimId: c.id } });
    if (error) throw error;
    if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
    return;
  }
  if (c.source === 'legacy') return approveClaimRequest({ id: c.id, user_id: c.userId, restaurant_id: c.restaurantId });
  // Same steps as Claims > Verificatie: claim verified, owner linked, manager row, owner role.
  const now = new Date().toISOString();
  check(await supabase.from('restaurant_claims').update({ status: 'verified', verification_completed_at: now, reviewed_at: now, reviewed_by: actorId }).eq('id', c.id));
  check(await supabase.from('restaurants').update({ claim_status: 'verified_owner', claimed_by_owner_id: c.userId }).eq('id', c.restaurantId));
  check(await supabase.from('restaurant_managers').upsert({ restaurant_id: c.restaurantId, user_id: c.userId, role: 'primary_owner', accepted_at: now }, { onConflict: 'restaurant_id,user_id' }));
  const { data: role } = await supabase.from('user_roles').select('id').eq('user_id', c.userId).eq('role', 'owner').maybeSingle();
  if (!role) check(await supabase.from('user_roles').insert({ user_id: c.userId, role: 'owner' }));
  await log(actorId, 'VERIFY_CLAIM', 'verification', c, { status: c.status, claim_status: c.claimStatus }, { status: 'verified', claim_status: 'verified_owner' });
}

export async function rejectClaim(c: OpenClaim, reason: string, actorId: string) {
  if (!reason.trim()) throw new Error('Geef een reden op');
  if (c.source === 'proof') {
    const { data, error } = await supabase.functions.invoke('verify-claim', { body: { action: 'admin_reject', claimId: c.id, reason } });
    if (error) throw error;
    if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
    return;
  }
  if (c.source === 'legacy') return rejectClaimRequest(c.id, reason);
  const now = new Date().toISOString();
  check(await supabase.from('restaurant_claims').update({ status: 'rejected', reviewed_at: now, reviewed_by: actorId, admin_notes: reason }).eq('id', c.id));
  check(await supabase.from('restaurants').update({ claim_status: 'unclaimed' }).eq('id', c.restaurantId));
  await log(actorId, 'REJECT_CLAIM', 'verification', c, { status: c.status }, { status: 'rejected', admin_notes: reason });
}

/** Lock, unlock or dispute the restaurant behind a verification claim (Meer acties). */
export async function moderateClaim(c: OpenClaim, action: 'lock' | 'unlock' | 'dispute', actorId: string) {
  const claimStatus = action === 'lock' ? 'locked' : action === 'unlock' ? 'unclaimed' : 'disputed';
  // The dispute lives on the restaurant: restaurant_claims.status has no 'disputed' value (check constraint),
  // and the queue shows the claim as Betwist from the restaurant's claim_status.
  check(await supabase.from('restaurants').update({ claim_status: claimStatus }).eq('id', c.restaurantId));
  const type = { lock: 'LOCK_RESTAURANT', unlock: 'UNLOCK_RESTAURANT', dispute: 'MARK_DISPUTED' }[action];
  // 'admin' is the allowed claim_activity_logs category for moderation (the check constraint rejects others).
  await log(actorId, type, 'admin', c, { claim_status: c.claimStatus }, { claim_status: claimStatus });
}

/** Proof files open from a blob, because a new tab to storage is often blocked by extensions. */
export async function downloadProof(path: string) {
  const { data, error } = await supabase.storage.from('claim-proofs').download(path);
  if (error || !data) throw new Error(error?.message ?? 'Bewijsstuk niet gevonden');
  return { url: URL.createObjectURL(data), type: data.type, filename: path.split('/').pop() || 'bewijsstuk' };
}
