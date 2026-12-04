import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { nativePlatform } from '@/lib/native';
import type { ProBillingInterval } from '@/lib/proPricing';

/** Must match the auto-renewable subscriptions in App Store Connect and PRO_PRODUCTS on the server. */
export const APPLE_PRO_PRODUCTS: Record<ProBillingInterval, string> = {
  monthly: 'com.dishloopr.app.pro.monthly',
  yearly: 'com.dishloopr.app.pro.yearly',
};

type Status = 'purchased' | 'pending' | 'cancelled';
interface ProStorePlugin {
  products(o: { ids: string[] }): Promise<{ products: { id: string; displayPrice: string }[] }>;
  purchase(o: { productId: string; appAccountToken: string }): Promise<{ status: Status; jws?: string }>;
  currentEntitlements(): Promise<{ jws: string[] }>;
  restore(): Promise<{ jws: string[] }>;
  manageSubscriptions(): Promise<void>;
  addListener(event: 'transaction', cb: (d: { jws: string }) => void): Promise<PluginListenerHandle>;
}

/** Native StoreKit 2 plugin in ios/App/App/ProStorePlugin.swift. */
const ProStore = registerPlugin<ProStorePlugin>('ProStore');

/** App Store rules: in the iOS app Owner Pro is sold through Apple; elsewhere through Stripe. */
export const sellsProThroughApple = (): boolean => nativePlatform() === 'ios';

/** Hands Apple's signed transactions to the server, which checks them and grants Pro. */
async function verify(transactions: string[]): Promise<{ active: boolean }> {
  if (!transactions.length) return { active: false };
  const { data, error } = await supabase.functions.invoke('apple-pro-verify', { body: { transactions } });
  if (error) throw error;
  return data as { active: boolean };
}

/** The purchase is tied to the signed-in user (appAccountToken), so only they get Pro. */
export async function buyPro(interval: ProBillingInterval, userId: string): Promise<'active' | Status> {
  const result = await ProStore.purchase({ productId: APPLE_PRO_PRODUCTS[interval], appAccountToken: userId });
  if (result.status !== 'purchased' || !result.jws) return result.status;
  const { active } = await verify([result.jws]);
  return active ? 'active' : 'pending';
}

export const restorePro = async () => verify((await ProStore.restore()).jws);
export const syncPro = async () => verify((await ProStore.currentEntitlements()).jws);
export const manageAppleSubscription = () => ProStore.manageSubscriptions();

/** Renewals, refunds and late approvals (Ask to Buy) while the app runs. */
export const onProTransaction = (cb: () => void) =>
  ProStore.addListener('transaction', ({ jws }) => { verify([jws]).then(cb).catch(() => {}); });

/** Localised App Store prices (VAT included), e.g. "€ 34,99". */
export async function appleProPrices(): Promise<Partial<Record<ProBillingInterval, string>>> {
  const { products } = await ProStore.products({ ids: Object.values(APPLE_PRO_PRODUCTS) });
  const out: Partial<Record<ProBillingInterval, string>> = {};
  for (const [interval, id] of Object.entries(APPLE_PRO_PRODUCTS) as [ProBillingInterval, string][]) {
    const p = products.find((x) => x.id === id);
    if (p) out[interval] = p.displayPrice;
  }
  return out;
}
