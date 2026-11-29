export type IconName = 'speaker' | 'book' | 'teach' | 'proof' | 'practice' | 'qr' | 'back' | 'check' | 'warning' | 'paste' | 'download' | 'lock' | 'incoming' | 'outgoing' | 'person' | 'envelope' | 'repeat' | 'sound-off' | 'cloud-off' | 'refresh' | 'copy' | 'close';
const paths: Record<IconName, string> = {
  speaker: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  book: '<path d="M3 4h7q2 0 2 2v15q0-3-3-3H3zm18 0h-7q-2 0-2 2v15q0-3 3-3h6z"/>',
  teach: '<path d="M4 4h16v12H4zM8 21l4-5 4 5M8 8h8m-8 4h5"/>',
  proof: '<path d="M6 3h12v18H6zM9 7h6m-6 5 2 2 4-4m-6 8h6"/>',
  practice: '<path d="m12 3 9 5-9 5-9-5zm-7 9v5q7 6 14 0v-5M21 8v9"/>',
  qr: '<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h2v2h-2zm4 0h2v6h-6v-2"/>',
  back: '<path d="m14 5-7 7 7 7M7 12h14"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  warning: '<path d="m12 3 10 18H2zM12 9v5m0 3v1"/>',
  paste: '<path d="M8 4H5v17h14V4h-3M8 2h8v5H8zm0 10h8m-8 4h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  incoming: '<path d="m18 6-12 12m0-9v9h9"/>',
  outgoing: '<path d="M6 18 18 6m-9 0h9v9"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  envelope: '<rect x="2" y="5" width="20" height="14" rx="1"/><path d="m2 6 10 8L22 6"/>',
  repeat: '<path d="M4 8h15l-4-4m5 12H5l4 4M4 8v5m16 3v-5"/>',
  'sound-off': '<path d="M3 9h4l5-4v14l-5-4H3zM17 9l5 6m0-6-5 6"/>',
  'cloud-off': '<path d="M4 15a5 5 0 0 1 0-9m3-2a7 7 0 0 1 12 4 5 5 0 0 1 1 9M3 3l18 18M6 18h9"/>',
  refresh: '<path d="M20 9a8 8 0 1 0 0 6M20 3v6h-6"/>',
  copy: '<path d="M8 8h13v13H8zM3 16V3h13"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
};
export function icon(name: IconName): string {
  if (name === 'speaker') return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18h8l11-9v30l-11-9H6z" fill="currentColor" stroke="none"/><path d="M32 17q6 7 0 14M37 11q11 13 0 26"/></svg>';
  if (name === 'incoming' || name === 'outgoing') {
    const incoming = name === 'incoming';
    return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="coin-arrow"><path d="${incoming ? 'M43 5 27 21M27 10v11h11' : 'M5 43 21 27M10 27h11v11'}"/><circle cx="${incoming ? 15 : 33}" cy="${incoming ? 33 : 15}" r="11.5" fill="currentColor" stroke="none"/><circle cx="${incoming ? 15 : 33}" cy="${incoming ? 33 : 15}" r="5.5" stroke="var(--band-bg, var(--paper))" stroke-width="2.5"/></g></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
export function escape(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
export function required<T extends Element>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing UI element ${selector}`);
  return element;
}
export function status(text: string, tone: 'neutral' | 'warning' | 'success' = 'neutral'): string {
  return `<p class="status ${tone}" role="status">${icon(tone === 'warning' ? 'warning' : tone === 'success' ? 'check' : 'lock')}<span>${escape(text)}</span></p>`;
}
