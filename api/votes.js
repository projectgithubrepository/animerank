import { createHash, randomUUID } from 'crypto';
import { list, put } from '@vercel/blob';

const COOKIE = 'animerank_voter';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const SEASON_RE = /^\\d{4}-(winter|spring|summer|fall)$/;

function readCookie(req) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(part => part.trim()).find(part => part.startsWith(COOKIE + '='));
  return item ? decodeURIComponent(item.slice(COOKIE.length + 1)) : '';
}

function voterId(req, res) {
  let id = readCookie(req);
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    id = randomUUID();
    res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(id)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE}`);
  }
  return id;
}

function voterKey(id) {
  return createHash('sha256').update(id).digest('hex');
}

function validSeason(value) {
  return typeof value === 'string' && SEASON_RE.test(value);
}

async function readSeasonVotes(season, currentVoterKey) {
  const votes = [];
  let cursor;
  do {
    const page = await list({ prefix: `votes/${season}/`, limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const blob of page.blobs || []) {
      const response = await fetch(blob.downloadUrl || blob.url);
      if (!response.ok) throw new Error(`Não foi possível ler um voto armazenado (HTTP ${response.status}).`);
      const vote = await response.json();
      votes.push({
        id: blob.pathname.split('/').pop().replace(/\\.json$/, ''),
        season: vote.season,
        animeId: String(vote.animeId),
        title: vote.title,
        image: vote.image || '',
        createdAt: vote.createdAt,
        mine: blob.pathname.endsWith(`/${currentVoterKey}.json`),
      });
    }
    cursor = page.cursor;
  } while (cursor);
  return votes;
}

export default async function handler(req, res) {
  const id = voterId(req, res);
  const key = voterKey(id);
  if (req.method === 'GET') {
    const season = String(req.query.season || '');
    if (!validSeason(season)) return res.status(400).json({ error: 'Temporada inválida.' });
    try {
      const votes = await readSeasonVotes(season, key);
      return res.status(200).json({ votes });
    } catch (error) {
      console.error('ANIMERANK_VOTES_READ', error);
      return res.status(503).json({ error: 'Ranking temporariamente indisponível.' });
    }
  }

  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const season = String(body.season || '');
    const animeId = String(body.animeId || '');
    const title = String(body.title || '').trim().slice(0, 200);
    const image = typeof body.image === 'string' && body.image.startsWith('https://') ? body.image.slice(0, 1000) : '';
    if (!validSeason(season) || !/^\\d+$/.test(animeId) || !title) {
      return res.status(400).json({ error: 'Dados do voto inválidos.' });
    }
    const pathname = `votes/${season}/${key}.json`;
    const vote = { season, animeId, title, image, createdAt: new Date().toISOString() };
    try {
      await put(pathname, JSON.stringify(vote), {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: 'application/json',
        cacheControlMaxAge: 60,
      });
      return res.status(201).json({ ok: true });
    } catch (error) {
      const message = String(error?.message || error);
      if (/already exists|conflict|BLOB_ALREADY_EXISTS|409/i.test(message) || error?.status === 409) {
        return res.status(409).json({ error: 'Você já votou nesta temporada. Um voto por navegador.' });
      }
      console.error('ANIMERANK_VOTES_WRITE', error);
      return res.status(503).json({ error: 'Não foi possível registrar o voto agora.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Método não permitido.' });
}
