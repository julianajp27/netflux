const catalog = 'https://v3-cinemeta.strem.io';
const form = document.querySelector('form');
const input = document.querySelector('#movieInput');
const result = document.querySelector('#result');
const statusMessage = document.querySelector('#status');
let activeSearch;
let activeDetails;

async function readJson(url, signal) {
  const response = await fetch(url, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error('Catálogo indisponível');
  return response.json();
}

async function searchCatalog(type, query, signal) {
  const url = catalog + '/catalog/' + type + '/top/search=' + encodeURIComponent(query) + '.json';
  const { metas } = await readJson(url, signal);
  return metas.filter(item => item.type === type && /^tt\d+$/.test(item.id) && item.name).slice(0, 8);
}

function label(item) {
  return [item.name, item.type === 'series' ? 'Série' : 'Filme', item.releaseInfo].filter(Boolean).join(' · ');
}

// Use o identificador IMDb para vincular o resumo em português à obra correta.
async function portugueseSummary(id, signal) {
  const lookup = new URL('https://query.wikidata.org/sparql');
  lookup.searchParams.set('format', 'json');
  lookup.searchParams.set('query', 'SELECT ?article WHERE { ?work wdt:P345 "' + id +
    '" . ?article schema:about ?work ; schema:isPartOf <https://pt.wikipedia.org/> . } LIMIT 1');
  const data = await readJson(lookup, signal);
  const article = data.results.bindings[0]?.article.value;
  if (!article) return;
  const source = new URL(article);
  if (source.origin !== 'https://pt.wikipedia.org' || !source.pathname.startsWith('/wiki/')) return;
  const api = new URL('/w/api.php', source.origin);
  api.search = new URLSearchParams({ origin: '*', action: 'query', format: 'json', prop: 'extracts',
    exintro: '1', explaintext: '1', exsentences: '3', redirects: '1',
    titles: decodeURIComponent(source.pathname.slice(6)).replaceAll('_', ' ') });
  const pages = await readJson(api, signal);
  const summary = Object.values(pages.query.pages)[0]?.extract;
  if (summary) return { summary, source: source.href };
}

function showCard(item) {
  const card = document.createElement('article');
  const heading = document.createElement('h2');
  heading.textContent = label(item);
  const poster = document.createElement('img');
  poster.src = 'https://images.metahub.space/poster/small/' + item.id + '/img';
  poster.alt = 'Capa de ' + item.name;
  poster.addEventListener('error', () => poster.remove(), { once: true });
  const rating = document.createElement('p');
  const plot = document.createElement('p');
  plot.textContent = 'Carregando sinopse…';
  const where = new URL('https://www.google.com/search');
  where.searchParams.set('q', 'onde assistir ' + label(item) + ' no Brasil');
  const link = document.createElement('a');
  link.href = where.href;
  link.textContent = 'Pesquisar onde assistir no Google';
  card.append(heading, poster, rating, plot, link);
  if (navigator.share) {
    const share = document.createElement('button');
    share.textContent = 'Compartilhar';
    share.addEventListener('click', async () => {
      try {
        await navigator.share({ title: item.name, text: 'Encontrei ' + item.name + ' no BuscaMovie.', url: location.href });
      } catch (error) {
        if (error.name !== 'AbortError') statusMessage.textContent = 'Compartilhamento indisponível.';
      }
    });
    card.append(share);
  }
  return { card, rating, plot };
}

function showDetails(item, container) {
  activeDetails?.abort();
  activeDetails = new AbortController();
  const signal = AbortSignal.any([activeDetails.signal, AbortSignal.timeout(20000)]);
  const { card, rating, plot } = showCard(item);
  container.replaceChildren(card);
  let translated = false;
  readJson(catalog + '/meta/' + item.type + '/' + item.id + '.json', signal).then(({ meta }) => {
    rating.textContent = meta.imdbRating ? 'Nota IMDb: ' + meta.imdbRating + '/10' : 'Ainda sem avaliação.';
    if (!translated) plot.textContent = meta.description || 'Sinopse indisponível.';
  }).catch(() => {
    if (!translated) plot.textContent = 'Não foi possível carregar a sinopse.';
  });
  portugueseSummary(item.id, signal).then(summary => {
    if (!summary) return;
    translated = true;
    plot.textContent = summary.summary + ' ';
    const source = document.createElement('a');
    source.href = summary.source;
    source.textContent = 'Wikipédia (autoria e licença)';
    plot.append(source);
  }).catch(() => { /* A ficha do catálogo continua disponível. */ });
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  activeSearch?.abort();
  activeDetails?.abort();
  const query = input.value.trim();
  result.replaceChildren();
  if (!query) {
    statusMessage.textContent = 'Digite o nome de um filme ou série.';
    input.focus();
    return;
  }
  const request = new AbortController();
  activeSearch = request;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18000)]);
  statusMessage.textContent = 'Buscando filmes e séries…';
  const responses = await Promise.allSettled(['movie', 'series'].map(type => searchCatalog(type, query, signal)));
  if (request.signal.aborted) return;
  const lists = responses.map(response => response.status === 'fulfilled' ? response.value : []);
  // Preserve a relevância do catálogo, inclusive para títulos traduzidos.
  const firstIsExact = list => list[0]?.name.localeCompare(query, "pt-BR", { sensitivity: "base" }) === 0;
  lists.sort((a, b) => Number(firstIsExact(b)) - Number(firstIsExact(a)));
  const items = [];
  for (let i = 0; i < Math.max(...lists.map(list => list.length)); i++) {
    for (const list of lists) if (list[i]) items.push(list[i]);
  }
  const incomplete = responses.some(response => response.status === 'rejected');
  if (!items.length) {
    statusMessage.textContent = incomplete ? 'O catálogo está indisponível. Tente novamente.' : 'Nenhum filme ou série encontrado.';
    return;
  }
  statusMessage.textContent = incomplete ? 'Uma parte do catálogo está indisponível.' : '';
  const details = document.createElement('div');
  if (items.length > 1) {
    const select = document.createElement('select');
    select.id = 'matches';
    const caption = document.createElement('label');
    caption.htmlFor = select.id;
    caption.textContent = 'Resultados encontrados';
    for (const item of items) select.add(new Option(label(item), item.id));
    select.addEventListener('change', () => showDetails(items[select.selectedIndex], details));
    result.append(caption, select);
  }
  result.append(details);
  showDetails(items[0], details);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.info('Modo offline indisponível.'));
}
