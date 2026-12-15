const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** "Thu, Dec 3" this year, "Thu, Dec 3, 2026" otherwise. */
export function fmtDate(iso: string, opts: { weekday?: boolean; year?: 'auto' | 'always' } = {}): string {
  const { y, m, d, wd } = parts(iso);
  const showYear = opts.year === 'always' || y !== new Date().getFullYear();
  return `${opts.weekday === false ? '' : WD[wd] + ', '}${MO[m - 1]} ${d}${showYear ? ', ' + y : ''}`;
}

export function fmtShortDate(iso: string): string {
  const { y, m } = parts(iso);
  return `${MO[m - 1]} ${y}`;
}

export function decimalsOf(text: string | null | undefined): number {
  const m = /\.(\d+)/.exec(text ?? '');
  return m ? m[1].length : 0;
}

export function fmtNum(v: number, decimals: number): string {
  return v.toFixed(decimals);
}

export function fmtSigned(v: number, decimals: number): string {
  const s = Math.abs(v).toFixed(decimals);
  return (v < 0 ? '−' : v > 0 ? '+' : '±') + s;
}

export function fmtUnit(u: string | null | undefined): string {
  return u ?? '';
}

export function relativeAge(iso: string): string {
  const { y, m, d } = parts(iso);
  const days = Math.round((Date.now() - Date.UTC(y, m - 1, d)) / 86400000);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 45) return `${days} days ago`;
  const months = Math.round(days / 30.4);
  if (months < 18) return `${months} months ago`;
  return `${(days / 365.25).toFixed(1).replace(/\.0$/, '')} years ago`;
}
