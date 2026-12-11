// The local best score, kept in localStorage (a private window keeps it for the visit only).

const BEST_KEY = 'wordweigh.best.v1';

export function readBest() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
    return raw && Number.isFinite(raw.score) ? raw : { score: 0, word: '' };
  } catch {
    return { score: 0, word: '' };
  }
}

export function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Storage switched off: the best lasts this visit only.
  }
}
