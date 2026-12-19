import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Users, UserPlus, Trash2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { OwnerEmptyState } from '@/components/owner/OwnerEmptyState';

import { openConfirm } from '@/components/ui/confirm-dialog';
interface Member {
  id: string; invited_email: string; role: string; status: string; invited_at: string; accepted_at: string | null;
}

export function TeamMembersManager({ restaurantId }: { restaurantId: string }) {
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await (supabase as any).from('restaurant_team_members')
      .select('*').eq('restaurant_id', restaurantId).order('invited_at', { ascending: false });
    setMembers(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [restaurantId]);

  // The invite mail goes out through send-team-invite; the row is the invitation itself.
  const sendMail = async (id: string, to: string) => {
    const { data } = await supabase.functions.invoke('send-team-invite', { body: { member_id: id } });
    if (data?.sent) toast.success(`Uitnodiging verstuurd naar ${to}`);
    else toast.error('De uitnodiging staat klaar, maar de mail kon niet worden verstuurd. Probeer het later opnieuw.');
  };

  const invite = async () => {
    const to = email.toLowerCase().trim();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(to)) { toast.error('Vul een geldig e-mailadres in'); return; }
    const { data, error } = await (supabase as any).from('restaurant_team_members').insert({
      restaurant_id: restaurantId,
      invited_email: to,
      role: 'manager',
      invited_by: user!.id,
    }).select('id').single();
    if (error) {
      if (error.code === '23505') toast.error('Deze persoon is al uitgenodigd');
      else if (error.message?.includes('team_requires_pro')) toast.error('Teamtoegang hoort bij Owner Pro');
      else if (error.message?.includes('team_invite_limit')) toast.error('Je hebt vandaag al 10 uitnodigingen verstuurd. Probeer het morgen opnieuw.');
      else toast.error('Uitnodigen mislukt');
      return;
    }
    setEmail('');
    load();
    await sendMail(data.id, to);
  };

  const remove = async (id: string) => {
    if (!(await openConfirm('Lid verwijderen?'))) return;
    await (supabase as any).from('restaurant_team_members').delete().eq('id', id);
    toast.success('Verwijderd');
    load();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-5 w-5 text-primary" /> Team-leden
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input type="email" placeholder="naam@restaurant.nl" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1" />
          <Button onClick={invite}><UserPlus className="h-4 w-4 mr-1" />Uitnodigen</Button>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Laden…</p>
         ) : members.length === 0 ? (
          <OwnerEmptyState
            compact
            icon={UserPlus}
            title="Nog geen team-leden"
            description="Nodig collega's uit om samen je pagina en reviews te beheren."
          />
        ) : (
          <ul className="divide-y border rounded-md">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between p-3">
                <div>
                  <div className="font-medium text-sm">{m.invited_email}</div>
                  <div className="flex gap-2 mt-1">
                    <Badge variant="outline" className="text-xs">{m.role === 'owner' ? 'Eigenaar' : 'Teamlid'}</Badge>
                    <Badge variant={m.status === 'accepted' ? 'default' : 'secondary'} className="text-xs">
                      {m.status === 'accepted' ? 'Actief' : 'Uitnodiging open'}
                    </Badge>
                  </div>
                </div>
                {m.role !== 'owner' && (
                  <div className="flex">
                    {m.status === 'pending' && (
                      <Button size="icon" variant="ghost" aria-label={`Mail opnieuw sturen naar ${m.invited_email}`} onClick={() => sendMail(m.id, m.invited_email)}>
                        <Mail className="h-4 w-4" />
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" aria-label={`${m.invited_email} verwijderen`} onClick={() => remove(m.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">
          Een teamlid logt in met het uitgenodigde e-mailadres en beheert dan je menu, foto's, profiel en reviews en ziet je resultaten. Betalingen, Owner Pro en het team blijven bij jou. Stopt Owner Pro, dan stopt ook de toegang van je team.
        </p>
      </CardContent>
    </Card>
  );
}