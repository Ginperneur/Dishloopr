// Confirmation after an owner request, as in the approved mockup (handover bron/app.jsx, 'bedankt').
// No promise about going live: that is not certain at this point.
import { Link } from 'react-router-dom';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { Box } from '@/components/eigenaar/ui';
import { PublicOwnerShell } from '@/components/eigenaar/PublicOwnerShell';

export default function ThanksPage() {
  return (
    <PublicOwnerShell>
      <SEOHead title="Bedankt | Dishloopr" description="Bedankt voor je bericht aan Dishloopr." noindex />
      <div className="narrow">
        <Box>
          <div className="pad stack">
            <CircleCheck size={30} />
            <h1>Bedankt voor je bericht</h1>
            <p>We hebben je bericht ontvangen.</p>
            <Link className="link" to="/voor-restaurants">Verder<ArrowRight size={15} /></Link>
          </div>
        </Box>
      </div>
    </PublicOwnerShell>
  );
}
