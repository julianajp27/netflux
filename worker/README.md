## Ativar as fichas de filmes no BuscaMovie

O GitHub Pages serve a interface estática. Enquanto a integração estiver sem configuração, cada busca oferece um link para os resultados no catálogo oficial do TMDB.

1. No Cloudflare Workers, crie um Worker de módulo e publique o conteúdo de search.mjs.
2. Em Settings → Variables and Secrets, adicione TMDB_TOKEN como Secret. Use o API Read Access Token do TMDB. Guarde o valor somente no painel do servidor.
3. Em script.js, preencha searchEndpoint com a URL HTTPS pública do Worker seguida de /search. Se o domínio da interface mudar, atualize siteOrigin em search.mjs.
4. Teste um filme e uma série no site publicado. Configure um limite de requisições conforme a cota do TMDB. A restrição de origem do navegador, sozinha, não limita chamadas diretas ao serviço público.
5. Substitua ou revogue junto ao TMDB a credencial que estava na versão antiga. Ela continua no histórico do Git.

Para instalar uma nova versão do aplicativo, incremente a versão do cache em sw.js quando atualizar os arquivos locais.
