import { safeFetch, UnsafeUrlError } from "../_shared/safeFetch.ts";
import { isSafePublicUrl } from "../_shared/auth.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { enforceRateLimit } from "../_shared/rateLimit.ts";
import { MENU_PROMPT, parseMenuDishes, saveMenuDishes } from "../_shared/menuImport.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const rl = await enforceRateLimit(req, {
      functionName: "parse-menu-image",
      user: { max: 20, window: 86400 },
      anon: { max: 3, window: 3600 },
      isAi: true,
    });
    if (!rl.allowed && rl.response) return rl.response;

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY is not configured');
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Get authorization header to verify admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with user's token
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Verify user is admin
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check admin role
    const { data: roleData, error: roleError } = await supabase.rpc('has_role', {
      _user_id: user.id,
      _role: 'admin'
    });

    if (roleError || !roleData) {
      console.error('Not admin:', roleError);
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const { restaurantId, imageUrl, imageBase64 } = await req.json();
    
    if (!restaurantId) {
      return new Response(
        JSON.stringify({ error: 'restaurantId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!imageUrl && !imageBase64) {
      return new Response(
        JSON.stringify({ error: 'Either imageUrl or imageBase64 is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing menu image for restaurant: ${restaurantId}`);

    // Validate image URL if provided (helps return better errors than the AI gateway)
    if (imageUrl) {
      const url = String(imageUrl).trim();
      const lower = url.toLowerCase();
      if (!isSafePublicUrl(url)) {
        return new Response(
          JSON.stringify({ error: 'Ongeldige afbeeldings-URL', code: 'INVALID_URL' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      // Reject PDFs explicitly
      if (lower.includes('.pdf') || lower.endsWith('/pdf')) {
        return new Response(
          JSON.stringify({
            error: 'PDF bestanden worden niet ondersteund. Upload alstublieft een afbeelding (JPG, PNG, WebP of GIF) of gebruik de PDF parser.',
            code: 'UNSUPPORTED_FORMAT',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      // Try to detect the content-type of the URL (many “menu” URLs are HTML pages)
      try {
        let contentType = '';

        const headResp = await safeFetch(url, { method: 'HEAD' }, { maxBytes: 1_000_000, maxRedirects: 4 });
        contentType = headResp.headers.get('content-type') ?? '';

        if ((!headResp.ok || !contentType) && headResp.status !== 405) {
          // Fallback: some servers don’t support HEAD or don’t include content-type
          const getResp = await safeFetch(url, {
            method: 'GET',
            headers: { Range: 'bytes=0-2047' },
          }, { maxBytes: 1_000_000, maxRedirects: 4 });
          try { await getResp.body?.cancel(); } catch { /* ignore */ }
          contentType = getResp.headers.get('content-type') ?? '';
        }

        const normalized = contentType.split(';')[0].trim();

        if (normalized && !normalized.startsWith('image/')) {
          return new Response(
            JSON.stringify({
              error: `Dit is geen afbeelding-URL (content-type: ${normalized}). Plak een directe link naar een afbeelding (jpg/png/webp/gif) of upload een foto.`,
              code: 'INVALID_IMAGE_URL',
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }

        if (normalized) {
          const supported = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
          if (!supported.has(normalized)) {
            return new Response(
              JSON.stringify({
                error: `Afbeeldingsformaat niet ondersteund (${normalized}). Ondersteund: PNG, JPEG, WebP, GIF. Upload de afbeelding als bestand als de server AVIF/HEIC/SVG levert.`,
                code: 'UNSUPPORTED_FORMAT',
              }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
            );
          }
        }
      } catch (e) {
        if (e instanceof UnsafeUrlError) {
          return new Response(
            JSON.stringify({ error: 'Ongeldige afbeeldings-URL', code: 'INVALID_URL' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
        // If we can't validate (network / blocked), let the AI gateway attempt it.
        console.warn('Could not validate imageUrl content-type, continuing:', e);
      }
    }

    // Build the image content for Gemini
    let imageContent: { type: string; image_url?: { url: string }; text?: string };
    
    if (imageBase64) {
      // Base64 image - ensure proper format
      const base64Data = imageBase64.startsWith('data:') 
        ? imageBase64 
        : `data:image/jpeg;base64,${imageBase64}`;
      imageContent = {
        type: "image_url",
        image_url: { url: base64Data }
      };
    } else {
      // Direct URL
      imageContent = {
        type: "image_url",
        image_url: { url: imageUrl }
      };
    }

    // Call Gemini to extract dishes from the image
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: MENU_PROMPT
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Analyseer deze menukaart en extraheer alle gerechten als JSON array.'
              },
              imageContent
            ]
          }
        ],
        max_tokens: 8192,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits exhausted. Please add more credits.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Parse error for better feedback
      try {
        const errorData = JSON.parse(errorText);
        if (errorData.error?.message?.includes('Unsupported image format')) {
          return new Response(
            JSON.stringify({ 
              error: 'Afbeeldingsformaat niet ondersteund. Ondersteunde formaten: PNG, JPEG, WebP, GIF. Zorg dat de URL een directe link is naar een afbeelding.',
              code: 'UNSUPPORTED_FORMAT'
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      } catch (_) {
        // Ignore parse errors
      }
      
      throw new Error(`AI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const aiContent = aiData.choices?.[0]?.message?.content;
    
    if (!aiContent) {
      console.error('No content from AI:', aiData);
      throw new Error('No response from AI');
    }

    console.log('AI response:', aiContent);

    const dishes = parseMenuDishes(aiContent);
    console.log(`Found ${dishes.length} dishes in image`);

    // Create service role client for database operations
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const results = await saveMenuDishes(supabaseAdmin, restaurantId, dishes, 'menu_image');

    console.log('Processing complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${dishes.length} dishes from menu image`,
        added: results.added,
        existing: results.existing,
        errors: results.errors,
        totalProcessed: dishes.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in parse-menu-image:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
