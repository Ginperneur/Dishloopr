import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { nativePlatform } from '@/lib/native';
import type { ProBillingInterval } from '@/lib/proPricing';

/**
 * Must match the subscriptions in App Store Connect and Google Play Console (same ids in
 * both), and PRO_PRODUCTS in supabase/functions/_shared/applePro.ts and googlePro.ts.
 */
export const PRO_PRODUCTS: Record<ProBillingInterval, string> = {
  monthly: 'com.dishloopr.app.pro.monthly',
  yearly: 'com.dishloopr.app.pro.yearly',
};

type Status = 'purchased' | 'pending' | 'cancelled';
/** iOS proves a purchase with Apple's signed JWS, Android with a Play purchase token. */
type Proof = { jws?: string; token?: string };
type Proofs = { jws?: string[]; tokens?: string[] };
interface ProStorePlugin {
  products(o: { ids: string[] }): Promise<{ products: { id: string; displayPrice: string }[] }>;
  purchase(o: { productId: string; appAccountToken: string }): Promise<{ status: Status } & Proof>;
  currentEntitlements(): Promise<Proofs>;
  restore(): Promise<Proofs>;
  manageSubscriptions(): Promise<void>;
  addListener(event: 'transaction', cb: (d: Proof) => void): Promise<PluginListenerHandle>;
}

/**
 * Native plugin with the same name on both platforms: StoreKit 2 in
 * ios/App/App/ProStorePlugin.swift, Play Billing in android/.../ProStorePlugin.java.
 */
const ProStore = registerPlugin<ProStorePlugin>('ProStore');

/** Store rules: in the apps Owner Pro is sold through the platform's store; on the web through Stripe. */
export const proStore = (): 'apple' | 'google' | null => {
  const platform = nativePlatform();
  return platform === 'ios' ? 'apple' : platform === 'android' ? 'google' : null;
};
export const sellsProInApp = (): boolean => proStore() !== null;

/** Hands the store's purchase proofs to the server, which checks them at the store and grants Pro. */
async function verify(proofs: Proofs): Promise<{ active: boolean; pending?: boolean }> {
  const google = proStore() === 'google';
  const list = (google ? proofs.tokens : proofs.jws) ?? [];
  if (!list.length) return { active: false };
  const { data, error } = await supabase.functions.invoke(
    google ? 'google-pro-verify' : 'apple-pro-verify',
    { body: google ? { tokens: list } : { transactions: list } },
  );
  if (error) throw error;
  return data as { active: boolean; pending?: boolean };
}
const one = (p: Proof): Proofs => ({ jws: p.jws ? [p.jws] : [], tokens: p.token ? [p.token] : [] });

/** The purchase is tied to the signed-in user (appAccountToken / obfuscatedAccountId), so only they get Pro. */
export async function buyPro(interval: ProBillingInterval, userId: string): Promise<'active' | Status> {
  const result = await ProStore.purchase({ productId: PRO_PRODUCTS[interval], appAccountToken: userId });
  if (result.status !== 'purchased' || !(result.jws || result.token)) return result.status;
  const { active } = await verify(one(result));
  return active ? 'active' : 'pending';
}

export const restorePro = async () => verify(await ProStore.restore());
export const syncPro = async () => verify(await ProStore.currentEntitlements());
export const manageStoreSubscription = () => ProStore.manageSubscriptions();

/** Renewals, refunds and late approvals (Ask to Buy, pending payments) while the app runs. */
export const onProTransaction = (cb: () => void) =>
  ProStore.addListener('transaction', (p) => { verify(one(p)).then(cb).catch(() => {}); });

/** Localised store prices (VAT included), e.g. "€ 34,99". */
export async function storeProPrices(): Promise<Partial<Record<ProBillingInterval, string>>> {
  const { products } = await ProStore.products({ ids: Object.values(PRO_PRODUCTS) });
  const out: Partial<Record<ProBillingInterval, string>> = {};
  for (const [interval, id] of Object.entries(PRO_PRODUCTS) as [ProBillingInterval, string][]) {
    const p = products.find((x) => x.id === id);
    if (p) out[interval] = p.displayPrice;
  }
  return out;
}
