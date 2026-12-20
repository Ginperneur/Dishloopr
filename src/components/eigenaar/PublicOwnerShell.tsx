// Public header, menu and footer of the owner pages, as in the approved mockup (publicHeader() and footer).
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Menu } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useTheme } from '@/components/theme/ThemeProvider';
import { useAuth } from '@/contexts/AuthContext';
import { B, Icon, Row } from './ui';
import './eigenaar.css';
import './eigenaar-app.css';
import { sellsWebPackages } from '@/lib/native';
import logoLight from '@/assets/dishloopr-logo-wordmark.png';
import logoDark from '@/assets/dishloopr-logo-wordmark-dark.png';

// Plekken en bieden sells places outside the app store: web only.
const LINKS: [string, string][] = [
  ['/voor-restaurants', 'Voor restaurants'],
  ['/voor-restaurants/pakketten', 'Pakketten'],
  ...(sellsWebPackages() ? [['/voor-restaurants/plekken-en-bieden', 'Plekken en bieden'] as [string, string]] : []),
  ['/contact', 'Contact'],
];

export function PublicOwnerShell({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const logo = (
    <Link className="logo" to="/voor-restaurants">
      <img src={resolvedTheme === 'dark' ? logoDark : logoLight} alt="Dishloopr" />
    </Link>
  );
  return (
    <div className="eig">
      <a href="#inhoud" className="skip-link">Direct naar inhoud</a>
      <header className="publichead">
        <div className="publicbar">
          {logo}
          <nav className="desktop" aria-label="Voor restaurants">
            {LINKS.map(([to, l]) => <Link key={to} className="link" to={to}>{l}<ArrowRight size={15} /></Link>)}
          </nav>
          <div className="actions">
            <B kind="outline desktop" onClick={() => navigate(user ? '/eigenaar/vandaag' : '/login?redirect=/eigenaar/vandaag')}>
              {user ? 'Naar je dashboard' : 'Inloggen'}
            </B>
            <Icon title="Menu" i={Menu} onClick={() => setMenu(true)} />
          </div>
        </div>
      </header>
      <main id="inhoud" tabIndex={-1} className="public">{children}</main>
      <footer>
        <div>{logo}</div>
        <div>
          <Link className="link" to="/voor-restaurants/pakketten">Prijzen<ArrowRight size={15} /></Link>
          <Link className="link" to="/betaalde-plekken">Over betaalde plekken<ArrowRight size={15} /></Link>
          <Link className="link" to="/contact">Contact<ArrowRight size={15} /></Link>
        </div>
      </footer>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent aria-describedby={undefined} className="eig panel sheet public">
          <SheetTitle className="ptitle">Voor restaurants</SheetTitle>
          <div className="stack">
            {LINKS.map(([to, l]) => <Row key={to} label={l} action={() => { setMenu(false); navigate(to); }} />)}
            <Row label="Restaurant claimen" action={() => { setMenu(false); navigate('/claim'); }} />
            <Row label="Restaurant aanmelden" action={() => { setMenu(false); navigate('/add-restaurant'); }} />
            <Row label={user ? 'Naar je dashboard' : 'Inloggen'} action={() => { setMenu(false); navigate(user ? '/eigenaar/vandaag' : '/login?redirect=/eigenaar/vandaag'); }} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

