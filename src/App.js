import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';

async function responseJson(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
  return payload;
}

async function loadSeasonCatalog() {
  const base = 'https://api.tenrai.org/v1/seasons/now?sfw&limit=25';
  const first = await fetch(base).then(responseJson);
  const lastPage = Math.min(Number(first.pagination?.last_visible_page || 1), 20);
  const data = [...(first.data || [])];
  for (let page = 2; page <= lastPage; page += 1) {
    await new Promise(resolve => setTimeout(resolve, 300));
    const next = await fetch(`${base}&page=${page}`).then(responseJson);
    data.push(...(next.data || []));
  }
  return { ...first, data };
}

async function loadVotes(season) {
  const response = await fetch(`/api/votes?season=${encodeURIComponent(season)}`, { credentials: 'same-origin' });
  const payload = await responseJson(response);
  return payload.votes || [];
}

async function castVote(anime, season) {
  const response = await fetch('/api/votes', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      season,
      animeId: String(anime.mal_id),
      title: anime.title,
      image: anime.images?.webp?.image_url || anime.images?.jpg?.image_url || '',
    }),
  });
  if (response.status === 409) throw new Error('ALREADY_VOTED');
  return responseJson(response);
}

function seasonLabel(season) {
  if (!season) return 'Temporada atual';
  const names = { winter: 'Inverno', spring: 'Primavera', summer: 'Verão', fall: 'Outono' };
  return `${names[season.season] || season.season} ${season.year}`;
}

function App() {
  const [animes, setAnimes] = useState([]);
  const [votes, setVotes] = useState([]);
  const [season, setSeason] = useState('');
  const [seasonTitle, setSeasonTitle] = useState('Temporada atual');
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('animes');
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshVotes = useCallback(async (seasonId) => {
    const data = await loadVotes(seasonId);
    setVotes(data);
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      setLoading(true);
      setError('');
      try {
        const seasonResponse = await loadSeasonCatalog();
        if (!active) return;
        const currentSeason = seasonResponse.data?.[0]?.season
          ? { year: seasonResponse.data[0].year, season: seasonResponse.data[0].season }
          : null;
        const seasonId = currentSeason ? `${currentSeason.year}-${currentSeason.season}` : 'current';
        setSeason(seasonId);
        setSeasonTitle(seasonLabel(currentSeason));
        const list = (seasonResponse.data || []).filter(item => item.mal_id && item.title)
          .sort((a, b) => (b.members || 0) - (a.members || 0));
        setAnimes(list);
        try {
          await refreshVotes(seasonId);
        } catch (voteError) {
          if (active) setError(`Ranking indisponível: ${voteError.message}. Verifique o serviço de votação.`);
        }
      } catch (err) {
        if (active) setError(`Não foi possível carregar o catálogo Tenrai: ${err.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }
    boot();
    return () => { active = false; };
  }, [refreshVotes]);

  const voteCounts = useMemo(() => votes.reduce((counts, vote) => {
    counts[vote.animeId] = (counts[vote.animeId] || 0) + 1;
    return counts;
  }, {}), [votes]);

  const ranked = useMemo(() => [...animes].sort((a, b) =>
    (voteCounts[String(b.mal_id)] || 0) - (voteCounts[String(a.mal_id)] || 0) ||
    (b.members || 0) - (a.members || 0)), [animes, voteCounts]);

  const filtered = useMemo(() => ranked.filter(anime =>
    anime.title.toLowerCase().includes(query.toLowerCase()) ||
    (anime.title_english || '').toLowerCase().includes(query.toLowerCase())), [ranked, query]);

  const alreadyVoted = votes.some(vote => vote.mine);

  async function handleVote(anime) {
    if (alreadyVoted || voting) return;
    setVoting(true);
    setNotice('');
    setError('');
    try {
      await castVote(anime, season);
      const updated = await refreshVotes(season);
      setNotice(`Voto confirmado para “${anime.title}”. Obrigado por participar!`);
      setActiveTab('ranking');
      if (updated.some(vote => vote.mine)) setActiveTab('ranking');
    } catch (err) {
      if (err.message.includes('ALREADY_VOTED') || err.message.includes('ALREADY_EXISTS') || err.message.includes('already exists') || err.message.includes('409') || err.message.includes('412')) {
        try { await refreshVotes(season); } catch (_) {}
        setNotice('Seu voto desta temporada já foi registrado. Não é possível votar novamente.');
      } else {
        setError(err.message.includes('PERMISSION_DENIED') || err.message.includes('403')
          ? 'O serviço de votação bloqueou a gravação.'
          : `Não foi possível registrar o voto: ${err.message}`);
      }
    } finally {
      setVoting(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="AnimeRank início"><span className="brand-mark">A</span><span>anime<span className="brand-accent">rank</span></span></a>
        <span className="season-chip"><span className="live-dot" /> {seasonTitle}</span>
      </header>

      <main className="content">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">A SUA VOZ DEFINE A TEMPORADA</p>
            <h1>Qual anime merece<br /><span>o topo do ranking?</span></h1>
            <p className="hero-description">Descubra os lançamentos, escolha seu favorito e acompanhe a disputa em tempo real com a comunidade.</p>
            <div className="hero-stats">
              <div><strong>{animes.length || '—'}</strong><span>ANIMES NA TEMPORADA</span></div>
              <i />
              <div><strong>{votes.length}</strong><span>VOTOS REGISTRADOS</span></div>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="hero-emblem">推</div><span className="spark spark-one">✦</span><span className="spark spark-two">✧</span><span className="hero-caption">SEASON<br />RANKING</span></div>
        </section>

        <section className="section-head">
          <div><p className="eyebrow">TEMPORADA EM DESTAQUE</p><h2>Explore os animes</h2></div>
          <div className="section-meta"><span className="status-dot" /> CATÁLOGO TENRAI / MYANIMELIST</div>
        </section>

        <div className="toolbar">
          <div className="tabs" role="tablist" aria-label="Visualização">
            <button className={activeTab === 'animes' ? 'tab active' : 'tab'} onClick={() => setActiveTab('animes')} role="tab" aria-selected={activeTab === 'animes'}>Temporada</button>
            <button className={activeTab === 'ranking' ? 'tab active' : 'tab'} onClick={() => setActiveTab('ranking')} role="tab" aria-selected={activeTab === 'ranking'}>Ranking <span>{votes.length}</span></button>
          </div>
          <label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Buscar anime" placeholder="Buscar anime..." value={query} onChange={event => setQuery(event.target.value)} /></label>
        </div>

        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Fechar aviso">×</button></div>}
        {error && <div className="error-banner" role="alert">{error}</div>}
        {loading ? <div className="loading-state"><div className="loader" /><p>Carregando a temporada...</p></div> : (
          <>
            {activeTab === 'ranking' && <div className="ranking-intro"><strong>Ranking da comunidade</strong><span>Ordenado por votos confirmados nesta temporada.</span></div>}
            <div className="anime-grid">
              {filtered.map((anime, index) => {
                const count = voteCounts[String(anime.mal_id)] || 0;
                const image = anime.images?.webp?.large_image_url || anime.images?.jpg?.large_image_url || anime.images?.webp?.image_url;
                return (
                  <article className="anime-card" key={anime.mal_id}>
                    <div className="poster-wrap">
                      <img className="poster" src={image} alt={`Capa de ${anime.title}`} loading="lazy" />
                      <span className="rank-number">#{index + 1}</span>
                      {count > 0 && <span className="vote-pill">{count} {count === 1 ? 'voto' : 'votos'}</span>}
                    </div>
                    <div className="card-body">
                      <div className="card-tags"><span>{anime.type || 'Anime'}</span>{anime.episodes && <span>{anime.episodes} eps.</span>}</div>
                      <h3 title={anime.title}>{anime.title}</h3>
                      {anime.title_english && anime.title_english !== anime.title && <p className="english-title">{anime.title_english}</p>}
                      <div className="card-meta"><span>★ {anime.score || '—'}</span><span>{anime.members ? `${(anime.members / 1000).toFixed(0)}k membros` : 'Novo lançamento'}</span></div>
                      <div className="card-actions">
                        <a href={anime.url} target="_blank" rel="noreferrer">Ver detalhes ↗</a>
                        <button data-testid={`vote-${anime.mal_id}`} onClick={() => handleVote(anime)} disabled={alreadyVoted || voting} data-season={season} data-anime-id={anime.mal_id}>
                          {alreadyVoted ? 'Voto enviado' : voting ? 'Enviando...' : 'Votar ↗'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {!filtered.length && <div className="empty-state">Nenhum anime encontrado para essa busca.</div>}
          </>
        )}
        <footer className="footer"><span>ANIMERANK © {new Date().getFullYear()}</span><span>Dados de catálogo fornecidos por Tenrai · MyAnimeList</span></footer>
      </main>
    </div>
  );
}

export default App;
