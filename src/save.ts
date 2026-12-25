// The best score and sound setting, kept on this device only.
const KEY = 'boos-jumping-game.v1';

function load(): { best: number; muted: boolean } {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { best: Number.isFinite(d.best) ? d.best : 0, muted: d.muted === true };
  } catch {
    return { best: 0, muted: false };
  }
}

export const save = {
  ...load(),
  write(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify({ best: this.best, muted: this.muted }));
    } catch {
      /* private browsing: the game still works, it just forgets */
    }
  },
};
