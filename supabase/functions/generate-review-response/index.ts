import { corsHeaders } from 'npm:@supabase/supabase-js@2.118.0/cors';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

import { enforceRateLimit } from "../_shared/rateLimit.ts";
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const __rl = await enforceRateLimit(req, {
    functionName: "generate-review-response",
    isAi: true,
    user: { max: 15, window: 1800 },
    anon: { max: 0, window: 3600 },
  });
  if (!__rl.allowed && __rl.response) return __rl.response;

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const authClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
    const { data: { user } } = await authClient.auth.getUser(authHeader.replace('Bearer ', ''));
    if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    const { reviewText, rating, restaurantName, restaurantId, tone = 'warm' } = await req.json();

    // AI review replies are an Owner Pro feature: verified owner, team member (or admin) of a Pro restaurant.
    if (typeof restaurantId !== 'string') {
      return new Response(JSON.stringify({ error: 'restaurantId required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const [{ data: restaurant }, { data: verified }, { data: isAdmin }] = await Promise.all([
      admin.from('restaurants').select('owner_tier').eq('id', restaurantId).maybeSingle(),
      admin.rpc('has_owner_access', { _user_id: user.id, _restaurant_id: restaurantId }),
      admin.rpc('has_role', { _user_id: user.id, _role: 'admin' }),
    ]);
    if (isAdmin !== true && (verified !== true || restaurant?.owner_tier !== 'pro')) {
      return new Response(JSON.stringify({ error: 'AI-suggesties zijn onderdeel van Owner Pro' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    if (!reviewText || typeof reviewText !== 'string') {
      return new Response(JSON.stringify({ error: 'reviewText required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: 'AI not configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const toneInstruction: Record<string, string> = {
      warm: 'warm, persoonlijk en uitnodigend',
      professional: 'beleefd en professioneel',
      apologetic: 'oprecht verontschuldigend, empathisch en constructief',
    };
    const tInstr = toneInstruction[tone] || toneInstruction.warm;

    const prompt = `Je bent de eigenaar van restaurant "${restaurantName}". Een gast plaatste een ${rating}-sterren review:

"${reviewText}"

Schrijf een ${tInstr} antwoord in het Nederlands. Maximaal 4 zinnen. Bedank de gast bij naam niet (we hebben die niet), verwijs naar specifieke punten uit de review, en sluit warm af. Geen aanhef zoals "Beste gast", begin direct. Geen emoji. Geef ALLEEN de tekst terug, geen aanhalingstekens.`;

    const aiRes = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!aiRes.ok) {
      const err = await aiRes.text();
      console.error('AI error:', err);
      return new Response(JSON.stringify({ error: 'AI request failed' }), {
        status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const data = await aiRes.json();
    const response = data?.choices?.[0]?.message?.content?.trim() || '';

    return new Response(JSON.stringify({ response }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('generate-review-response error', e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});