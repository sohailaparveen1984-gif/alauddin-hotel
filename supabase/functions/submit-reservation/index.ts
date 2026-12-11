// Supabase Edge Function: submit-reservation
// Deploy with: supabase functions deploy submit-reservation

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ORIGIN = Deno.env.get('APP_URL') || '';

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') || '';
  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    ...(ALLOWED_ORIGIN && origin === ALLOWED_ORIGIN ? { 'Access-Control-Allow-Origin': origin } : {}),
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    if (body.website) {
      return new Response(JSON.stringify({ error: 'Rejected' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const name = String(body.customer_name || '').trim();
    const phone = String(body.phone || '').trim();
    const date = String(body.reservation_date || '').trim();
    const time = String(body.reservation_time || '').trim();
    const guests = Number(body.guest_count);

    if (name.length < 2 || !/^\+?[0-9\s\-()]{7,20}$/.test(phone) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || guests < 1 || guests > 20) {
      return new Response(JSON.stringify({ error: 'Invalid reservation fields.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const code = `NM-${Math.floor(1000 + Math.random() * 9000)}`;
    const { data, error } = await supabase
      .from('reservations')
      .insert({
        confirmation_code: code,
        customer_name: name,
        phone,
        email: body.email ? String(body.email).trim() : null,
        reservation_date: date,
        reservation_time: time,
        guest_count: guests,
        special_requests: body.special_requests ? String(body.special_requests).trim().slice(0, 400) : null,
        status: 'pending',
      })
      .select('id, confirmation_code, status, reservation_date, reservation_time, guest_count')
      .single();

    if (error) throw error;

    return new Response(JSON.stringify({ reservation: data }), {
      status: 201,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Unable to submit reservation.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
