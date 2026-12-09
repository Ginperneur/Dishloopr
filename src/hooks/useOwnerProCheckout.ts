import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { ProBillingInterval } from '@/lib/proPricing';
import { CHECKOUT_ENABLED, COMING_SOON_TOAST } from '@/lib/checkoutFlags';
import { sendAnalyticsEvent } from '@/lib/cookieConsent';
import { openCheckout, isNativeApp } from '@/lib/native';
import { useAuth } from '@/contexts/AuthContext';
import { buyPro, manageStoreSubscription, proStore, restorePro, sellsProInApp } from '@/lib/storePro';

export function useOwnerProCheckout() {
  const [loading, setLoading] = useState<ProBillingInterval | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const proChanged = () => {
    queryClient.invalidateQueries({ queryKey: ['owner-tier'] });
    queryClient.invalidateQueries({ queryKey: ['owner-pro-subscription'] });
  };

  const startCheckout = async (interval: ProBillingInterval = 'monthly') => {
    sendAnalyticsEvent('click_package', { package: 'owner_pro' });
    if (!CHECKOUT_ENABLED.pro) {
      toast.info(COMING_SOON_TOAST);
      return;
    }
    // Store rules: in the apps Pro is bought through the App Store or Google Play.
    if (sellsProInApp()) {
      const store = proStore() === 'google' ? 'Google Play' : 'de App Store';
      if (!user) { toast.info('Log eerst in met je eigenaarsaccount.'); return; }
      try {
        setLoading(interval);
        const result = await buyPro(interval, user.id);
        if (result === 'active') { toast.success('Owner Pro staat aan'); proChanged(); }
        else if (result === 'pending') toast.info(`Je aankoop wacht op goedkeuring. Pro gaat aan zodra ${store} de betaling bevestigt.`);
      } catch (e: any) {
        const missing = /niet gevonden|not found/i.test(String(e?.message ?? ''));
        toast.error(`Kopen via ${store} lukte niet`, {
          description: missing ? `Owner Pro is op dit moment niet te koop in ${store}. Probeer het later opnieuw.` : e?.message,
        });
      } finally {
        setLoading(null);
      }
      return;
    }
    try {
      setLoading(interval);
      const { data, error } = await supabase.functions.invoke('create-owner-pro-checkout', {
        body: { interval },
      });
      if (error) throw error;
      if (!data?.url) throw new Error('Geen checkout URL ontvangen');
      await openCheckout(data.url, true);
    } catch (e: any) {
      toast.error('Kon checkout niet starten', { description: e?.message });
    } finally {
      setLoading(null);
    }
  };

  const openPortal = async () => {
    if (isNativeApp()) {
      // A store subscription is managed in that store. Any other one cannot be managed in
      // the app (store rules), so say so without pointing elsewhere.
      const store = proStore();
      const { data } = store
        ? await supabase.from('owner_pro_subscriptions')
          .select('provider').eq('status', 'active').eq('provider', store).limit(1)
        : { data: null };
      if (store && data?.length) {
        await manageStoreSubscription().catch((e) => toast.error('Kon abonnementen niet openen', { description: e?.message }));
      } else {
        toast.info(`Dit abonnement is niet via ${store === 'google' ? 'Google Play' : 'de App Store'} afgesloten en is hier niet te beheren.`);
      }
      return;
    }
    try {
      setPortalLoading(true);
      const { data, error } = await supabase.functions.invoke('owner-pro-portal');
      if (error) throw error;
      if (!data?.url) throw new Error('Geen portal URL ontvangen');
      await openCheckout(data.url, true);
    } catch (e: any) {
      toast.error('Kon abonnementsbeheer niet openen', { description: e?.message });
    } finally {
      setPortalLoading(false);
    }
  };

  const refreshStatus = async () => {
    try {
      await supabase.functions.invoke('check-owner-pro-status');
    } catch (e) {
      // silent
    } finally {
      queryClient.invalidateQueries({ queryKey: ['owner-tier'] });
    }
  };

  /** "Aankopen herstellen" (required by Apple for subscriptions). */
  const restore = async () => {
    if (!sellsProInApp()) return;
    try {
      setPortalLoading(true);
      const { active } = await restorePro();
      const account = proStore() === 'google' ? 'je Google-account' : 'je Apple ID';
      toast[active ? 'success' : 'info'](active ? 'Owner Pro is hersteld' : `Geen actief Pro-abonnement gevonden bij ${account}`);
      proChanged();
    } catch (e: any) {
      toast.error('Herstellen lukte niet', { description: e?.message });
    } finally {
      setPortalLoading(false);
    }
  };

  return { startCheckout, openPortal, refreshStatus, restore, loading, portalLoading };
}