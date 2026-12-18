# AnimeRank

AnimeRank é uma votação comunitária independente para escolher o melhor anime da temporada.

## Funcionalidades
- Catálogo da temporada atual via Tenrai, compatível com o esquema Jikan v4/MyAnimeList, com capas e links para detalhes.
- Votação anônima com persistência compartilhada no Vercel Blob, conectado diretamente ao projeto Vercel do AnimeRank.
- Um voto por navegador e temporada: a API emite um cookie HttpOnly e grava cada voto em um caminho determinístico, usando a criação sem sobrescrita do Blob como trava contra duplicidade.
- Ranking público calculado a partir dos votos persistidos no armazenamento.
- Layout responsivo para desktop e celular.

## Persistência e privacidade
O projeto não usa Firebase nem exige conta externa. O armazenamento é provisionado no próprio Vercel. O identificador aleatório do navegador é mantido em cookie HttpOnly; apenas o hash SHA-256 desse identificador aparece no caminho do objeto. O conteúdo do voto contém temporada, ID e título do anime, capa e data, sem dados pessoais. Limpar os cookies permite criar uma nova identidade anônima; portanto, o controle é por navegador, não uma verificação de identidade civil.

## Desenvolvimento
`npm install`, `npm start`, `npm test -- --watchAll=false`, `npm run build`.

O workflow executa testes e build a cada push em `master`. O smoke E2E de produção é disparado manualmente depois que o deploy da Vercel terminar, e confirma catálogo, gravação, atualização do ranking e rejeição de um segundo POST usando o mesmo cookie.
