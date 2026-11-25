import { validStudy } from './validation.js';
const origins = new Set(['https://semantic-map-mvp.vercel.app', 'https://semantic-map-mvp-bokgbs-projects.vercel.app']);
Deno.serve(async (request: Request) => {
    const origin = request.headers.get('origin') || '';
    const local = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(origin);
    const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, content-type', 'Vary': 'Origin',
        'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
    if (!local && !origins.has(origin)) return reply(403, { error: 'origin' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
    if (!/^[a-f0-9]{64}$/.test(token)) return reply(401, { error: 'study_key' });
    if (Number(request.headers.get('content-length') || 0) > 20000) return reply(413, { error: 'size' });
    try {
        const text = await request.text();
        if (text.length > 20000) return reply(413, { error: 'size' });
        const body = JSON.parse(text);
        if (!body || Object.keys(body).length !== 2 || !['start', 'save'].includes(body.op) || !validStudy(body.record, body.op)) return reply(400, { error: 'payload' });
        const p = body.record;
        p.is_test = local || p.is_test;
        const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))), n => n.toString(16).padStart(2, '0')).join('');
        const api = Deno.env.get('SUPABASE_URL');
        const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        if (!api || !secret) return reply(503, { error: 'configuration' });
        const rpc = body.op === 'start' ? 'start_study_session' : 'save_study_session';
        const result = await fetch(api + '/rest/v1/rpc/' + rpc, {
            method: 'POST', headers: { apikey: secret, Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
            body: JSON.stringify({ p, h: hash }), signal: AbortSignal.timeout(10000)
        });
        if (!result.ok) return reply(503, { error: 'storage' });
        const saved = await result.json();
        return saved?.ok ? reply(200, saved) : reply(409, { error: 'study_key_or_state' });
    } catch { return reply(400, { error: 'request' }); }
});
