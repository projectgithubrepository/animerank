import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  global.fetch = jest.fn((url) => {
    if (String(url).includes('seasons/now')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ data: [{ mal_id: 1, title: 'Teste Anime', year: 2026, season: 'fall', images: { jpg: { image_url: 'https://example.com/cover.jpg' } }, members: 100, score: 8 }] }) });
    }
    if (String(url).includes('accounts:signUp')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ idToken: 'test-token', refreshToken: 'refresh', localId: 'test-user', expiresIn: '3600' }) });
    }
    if (String(url).includes('/votes')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ documents: [] }) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  });
  localStorage.clear();
});

afterEach(() => jest.clearAllMocks());

test('renders AnimeRank and loads the current season catalog', async () => {
  render(<App />);
  expect(screen.getByText(/Qual anime merece/i)).toBeInTheDocument();
  expect(await screen.findByText('Teste Anime')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Votar/i })).toBeInTheDocument();
});

test('switches to the community ranking', async () => {
  render(<App />);
  await screen.findByText('Teste Anime');
  fireEvent.click(screen.getByRole('tab', { name: /Ranking/i }));
  expect(await screen.findByText('Ranking da comunidade')).toBeInTheDocument();
});
