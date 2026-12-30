const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type SearchBody = {
  query?: unknown;
  kind?: unknown;
  page?: unknown;
  perPage?: unknown;
};

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: corsHeaders });
  }

  const key = Deno.env.get('PIXABAY_API_KEY');
  if (!key) {
    return Response.json({ error: 'Pixabay is not configured on this project.' }, { status: 503, headers: corsHeaders });
  }

  let body: SearchBody;
  try {
    body = await request.json() as SearchBody;
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400, headers: corsHeaders });
  }

  const query = typeof body.query === 'string' ? body.query.trim().slice(0, 100) : '';
  const kind = body.kind === 'videos' ? 'videos' : body.kind === 'images' ? 'images' : null;
  const page = Number.isInteger(body.page) ? Math.max(1, Math.min(Number(body.page), 25)) : 1;
  const perPage = Number.isInteger(body.perPage) ? Math.max(3, Math.min(Number(body.perPage), 30)) : 18;
  if (!query || !kind) {
    return Response.json({ error: 'A query and valid media kind are required.' }, { status: 400, headers: corsHeaders });
  }

  const endpoint = kind === 'images' ? 'https://pixabay.com/api/' : 'https://pixabay.com/api/videos/';
  const url = new URL(endpoint);
  url.searchParams.set('key', key);
  url.searchParams.set('q', query);
  url.searchParams.set('page', String(page));
  url.searchParams.set('per_page', String(perPage));
  url.searchParams.set('order', 'popular');
  url.searchParams.set('safesearch', 'true');
  if (kind === 'images') url.searchParams.set('image_type', 'photo');

  try {
    const upstream = await fetch(url, { headers: { accept: 'application/json' } });
    if (!upstream.ok) {
      return Response.json({ error: 'Pixabay search failed.' }, { status: 502, headers: corsHeaders });
    }
    const payload = await upstream.json();
    return Response.json(payload, {
      headers: { ...corsHeaders, 'Cache-Control': 'private, max-age=86400' },
    });
  } catch {
    return Response.json({ error: 'Pixabay could not be reached.' }, { status: 502, headers: corsHeaders });
  }
});
