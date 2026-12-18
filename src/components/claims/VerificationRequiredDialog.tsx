import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, 
  CreditCard, 
  Loader2,
  ArrowRight,
  Lock,
  Building2,
  Mail
} from 'lucide-react';
import { GoogleBusinessVerification } from './GoogleBusinessVerification';
import { DomainEmailVerification } from './DomainEmailVerification';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useClaimVerification } from '@/hooks/useClaimVerification';
import { VerificationMethod, VerificationTriggerAction } from '@/types/claims';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { openCheckout, sellsWebPackages } from '@/lib/native';

interface VerificationRequiredDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  claimId?: string;
  restaurantId: string;
  restaurantName: string;
  restaurantWebsite?: string | null;
  triggerAction?: VerificationTriggerAction;
  onVerified?: () => void;
  onVerificationComplete?: () => void;
}

const actionLabels: Record<VerificationTriggerAction, string> = {
  publish_profile_changes: 'profielwijzigingen publiceren',
  reply_to_review: 'reageren op reviews',
  purchase_visibility: 'promoties kopen',
  invite_manager: 'managers uitnodigen',
  access_detailed_analytics: 'gedetailleerde analytics bekijken',
};

export function VerificationRequiredDialog({
  open,
  onOpenChange,
  claimId,
  restaurantId,
  restaurantName,
  restaurantWebsite,
  triggerAction = 'access_detailed_analytics',
  onVerified,
  onVerificationComplete,
}: VerificationRequiredDialogProps) {
  const handleVerified = () => {
    onVerified?.();
    onVerificationComplete?.();
  };
  const {
    state,
    startVerification,
    reset,
  } = useClaimVerification();

  const [selectedMethod, setSelectedMethod] = useState<VerificationMethod | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const handleSelectMethod = async (method: VerificationMethod) => {
    setSelectedMethod(method);
    if (claimId) {
      await startVerification(claimId, method);
    }
  };

  const handleClose = () => {
    reset();
    setSelectedMethod(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Verificatie vereist</DialogTitle>
              <DialogDescription>
                Om {actionLabels[triggerAction]} moet je eigenaarschap verifiëren
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Trust message */}
          <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
            <p className="flex items-start gap-2">
              <Lock className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>
                Verificatie beschermt restaurants en gasten tegen misbruik. 
                Na verificatie krijg je volledige toegang tot alle eigenaarsfuncties.
              </span>
            </p>
          </div>

          <AnimatePresence mode="wait">
            {!selectedMethod ? (
              <motion.div
                key="select"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                <h3 className="font-semibold">Kies een verificatiemethode</h3>

                <div className="grid gap-3">
                  {/* Domain Email */}
                  {restaurantWebsite && (
                    <button
                      onClick={() => handleSelectMethod('domain_email')}
                      className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors text-left"
                    >
                      <div className="h-10 w-10 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                        <Mail className="h-5 w-5 text-orange-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">E-mail vanuit domein</span>
                          <Badge variant="secondary" className="text-xs">Aanbevolen</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Ontvang een code op je zakelijke e-mail (bijv. info@jouwrestaurant.nl).
                        </p>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    </button>
                  )}

                  {/* Google Business */}
                  <button
                    onClick={() => handleSelectMethod('google_business')}
                    className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors text-left"
                  >
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Building2 className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <span className="font-medium">Google Business Profile</span>
                      <p className="text-sm text-muted-foreground mt-1">
                        Bewijs eigenaarschap via je Google Business profiel.
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground" />
                  </button>

                  {/* Micro-payment (web only: App Store rules, see sellsWebPackages) */}
                  {sellsWebPackages() && (
                  <button
                    onClick={() => handleSelectMethod('micro_payment')}
                    className="flex items-start gap-4 p-4 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors text-left"
                  >
                    <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
                      <CreditCard className="h-5 w-5 text-green-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Micro-betaling</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Betaal €1 via Stripe. Daarna controleren wij je aanvraag.
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground" />
                  </button>
                  )}

                </div>
              </motion.div>
            ) : selectedMethod === 'micro_payment' ? (
              <motion.div
                key="payment"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                <h3 className="font-semibold">Micro-betaling Verificatie</h3>

                <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-10 w-10 text-green-600 flex-shrink-0" />
                    <div>
                      <p className="font-medium">€1,00 verificatiebetaling</p>
                      <p className="text-sm text-muted-foreground">
                        Na betaling controleren wij je aanvraag.
                      </p>
                    </div>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-13">
                    <li>✓ Veilig betalen via Stripe</li>
                    <li>✓ Verificatie bij naamovereenkomst met het restaurant</li>
                  </ul>
                </div>

                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setSelectedMethod(null)}>
                    Terug
                  </Button>
                  <Button
                    onClick={async () => {
                      setPaymentLoading(true);
                      try {
                        const { data, error } = await supabase.functions.invoke('create-verification-checkout', {
                          body: { claimId, restaurantId, restaurantName },
                        });
                        if (error) throw error;
                        if (data?.url) {
                          await openCheckout(data.url, true);
                        } else {
                          throw new Error('Geen checkout URL ontvangen');
                        }
                      } catch (err: any) {
                        console.error('Checkout error:', err);
                        toast.error('Kon betaling niet starten. Probeer het opnieuw.');
                      } finally {
                        setPaymentLoading(false);
                      }
                    }}
                    disabled={paymentLoading}
                    className="flex-1"
                  >
                    {paymentLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Bezig...
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4 mr-2" />
                        Betaal €1,00 en verifieer
                      </>
                    )}
                  </Button>
                </div>
              </motion.div>
            ) : selectedMethod === 'google_business' && claimId ? (
              <GoogleBusinessVerification
                claimId={claimId}
                restaurantId={restaurantId}
                restaurantName={restaurantName}
                onBack={() => setSelectedMethod(null)}
                onVerified={() => {
                  handleVerified();
                  onOpenChange(false);
                }}
              />
            ) : selectedMethod === 'domain_email' && claimId ? (
              <DomainEmailVerification
                claimId={claimId}
                restaurantId={restaurantId}
                restaurantName={restaurantName}
                restaurantWebsite={restaurantWebsite}
                onBack={() => setSelectedMethod(null)}
                onVerified={() => {
                  handleVerified();
                  onOpenChange(false);
                }}
              />
            ) : null}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
