// Banner messages across the top of the screen ("NIGHT FALLS"), newest last, each fading after a while.

export function toast(game, text, color = '#fff6d6', duration = 2.6) {
  const last = game.toasts[game.toasts.length - 1];
  if (last && last.text === text) {
    last.life = duration;
    return;
  }
  game.toasts.push({ text, color, life: duration });
  if (game.toasts.length > 3) game.toasts.shift();
}

export function updateToasts(game, dt) {
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
}
