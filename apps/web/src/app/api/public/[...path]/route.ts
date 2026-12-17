import type { NextRequest } from 'next/server';

import { ENV } from '@/lib/env';

const HTTP_BAD_GATEWAY = 502;

// The public map polls these endpoints from the browser, and API_BASE_URL stays server-side.
// The API serves only session-free data under /api/public, so the whole prefix is forwarded.
export async function GET(request: NextRequest): Promise<Response> {
  const url = new URL(request.url);

  try {
    const upstream = await fetch(`${ENV.API_BASE_URL}${url.pathname}${url.search}`, { cache: 'no-store' });
    const headers = new Headers({ 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' });
    const cacheControl = upstream.headers.get('Cache-Control');
    if (cacheControl) {
      headers.set('Cache-Control', cacheControl);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return Response.json({ error: 'El servicio no responde' }, { status: HTTP_BAD_GATEWAY });
  }
}
