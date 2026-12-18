# AnimeRank

AnimeRank é uma votação comunitária para escolher o melhor anime da temporada.

## Funcionalidades
- Catálogo da temporada atual pela API pública Jikan (compatível com MyAnimeList), com capas, sinopse curta/metadados e links para detalhes.
- Voto por usuário anônimo Firebase, persistido no Cloud Firestore.
- Um voto por usuário e temporada: o ID do documento é `{ano-estação}_{uid}` e a gravação usa precondição atômica `exists: false`.
- Ranking calculado a partir dos votos persistidos.
- Layout responsivo para desktop e celular.

## Configuração do Firebase
O projeto usa o Firebase existente `animerank-a7bed`. No Console Firebase:
1. Authentication → Sign-in method → habilite **Anonymous**.
2. Firestore Database → Rules → publique as regras de `firestore.rules` (ou execute `firebase deploy --only firestore:rules` com Firebase CLI autenticado).
3. Confirme que o banco Firestore padrão está criado.

As regras permitem leitura pública do placar, criação autenticada de um único documento por UID e temporada, e bloqueiam atualização/exclusão de votos. O aplicativo exibe erro explícito se o Firebase negar leitura ou gravação; não simula votos.

## Desenvolvimento
`npm ci`, `npm start`, `npm test -- --watchAll=false`, `npm run build`.

O workflow GitHub Actions executa testes, build e um smoke E2E no domínio de produção. O E2E registra um voto real de conta anônima de teste e confirma que o segundo voto é bloqueado.
