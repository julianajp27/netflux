// Depois de publicar o Worker, informe a URL HTTPS completa da rota /search.
const searchEndpoint = '';
const form = document.querySelector('form');
const input = document.querySelector('#movieInput');
const result = document.querySelector('#result');
const statusMessage = document.querySelector('#status');
let activeRequest;

function searchLink(base, key, query, label) {
  const url = new URL(base);
  url.searchParams.set(key, query);
  const link = document.createElement('a');
  link.href = url.href;
  link.textContent = label;
  return link;
}

function showMovie(item) {
  const title = item.title || item.name;
  const card = document.createElement('article');
  if (/^\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(item.poster_path)) {
    const poster = document.createElement('img');
    poster.src = 'https://image.tmdb.org/t/p/w500' + item.poster_path;
    poster.alt = 'Capa de ' + title;
    card.append(poster);
  }
  const heading = document.createElement('h2');
  const year = (item.release_date || item.first_air_date || '').slice(0, 4);
  heading.textContent = year ? title + ' (' + year + ')' : title;
  const plot = document.createElement('p');
  plot.textContent = item.overview || 'Sinopse indisponível.';
  const rating = document.createElement('p');
  rating.textContent = Number.isFinite(item.vote_average) && item.vote_count > 0
    ? 'Nota no TMDB: ' + item.vote_average.toFixed(1) + '/10' : 'Ainda sem avaliação.';
  card.append(heading, rating, plot, searchLink('https://www.google.com/search', 'q',
    'onde assistir ' + title, 'Pesquisar onde assistir no Google'));
  if (navigator.share) {
    const share = document.createElement('button');
    share.textContent = 'Compartilhar';
    share.addEventListener('click', async () => {
      try {
        await navigator.share({ title, text: 'Encontrei ' + title + ' no BuscaMovie.', url: location.href });
      } catch (error) {
        if (error.name !== 'AbortError') statusMessage.textContent = 'Compartilhamento indisponível.';
      }
    });
    card.append(share);
  }
  result.replaceChildren(card);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  activeRequest?.abort();
  const query = input.value.trim();
  result.replaceChildren();
  statusMessage.textContent = '';
  if (!query) { input.focus(); return; }
  const catalogLink = searchLink('https://www.themoviedb.org/search', 'query', query, 'Ver resultados no TMDB');
  if (!searchEndpoint) {
    statusMessage.textContent = 'Consulte este título no catálogo oficial.';
    result.append(catalogLink);
    return;
  }
  const controller = new AbortController();
  activeRequest = controller;
  statusMessage.textContent = 'Buscando…';
  try {
    const url = new URL(searchEndpoint);
    url.searchParams.set('q', query);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('Busca indisponível');
    const { results } = await response.json();
    if (controller.signal.aborted) return;
    const item = results.find(movie => ['movie', 'tv'].includes(movie.media_type) && (movie.title || movie.name));
    statusMessage.textContent = item ? '' : 'Nenhum filme ou série encontrado.';
    if (item) showMovie(item);
  } catch (error) {
    if (controller.signal.aborted) return;
    statusMessage.textContent = 'A consulta está indisponível no momento.';
    result.append(catalogLink);
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    console.info('Modo offline indisponível.');
  });
}
