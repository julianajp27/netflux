const siteOrigin = 'https://julianajp27.github.io';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/search') return new Response(null, { status: 404 });
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    const origin = request.headers.get('Origin');
    if (origin && origin !== siteOrigin) return new Response(null, { status: 403 });
    const headers = { 'Access-Control-Allow-Origin': siteOrigin };
    const query = (url.searchParams.get('q') || '').trim();
    if (!query || query.length > 160) return Response.json({}, { status: 400, headers });
    if (!env.TMDB_TOKEN) return Response.json({}, { status: 503, headers });
    const api = new URL('https://api.themoviedb.org/3/search/multi');
    api.search = new URLSearchParams({ query, language: 'pt-BR', include_adult: 'false' });
    try {
      const response = await fetch(api, {
        headers: { Authorization: 'Bearer ' + env.TMDB_TOKEN },
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) throw new Error('Catálogo indisponível');
      const { results } = await response.json();
      return Response.json({ results: results.filter(item => ['movie', 'tv'].includes(item.media_type)) }, { headers });
    } catch {
      return Response.json({}, { status: 502, headers });
    }
  }
};
