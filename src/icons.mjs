const paths = {
  user: '<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21v-1.4a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5V21"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2"/>',
  pin: '<path d="M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.75"/>',
  upRight: '<path d="M5 19 18 6M6 6h12v12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  add: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5m-2.5-2.5h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  play: '<path d="m6 3 14 9-14 9z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.4"/>',
  chat: '<path d="M21 14a3 3 0 0 1-3 3h-8l-6 4v-4a3 3 0 0 1-1-2.3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z"/><path d="M8 10h.1m4 0h.1m4 0h.1" stroke-width="2.6"/>',
  file: '<path d="M5 4a2 2 0 0 1 2-2h7l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM14 2v6h5M9 13h6M9 17h5"/>',
  book: '<path d="M12 6c-3-2-6-2.5-10-2v15c3.8-.75 7-.3 10 1.5 3-1.8 6-2.25 10-1.5V4c-4-.5-7 0-10 2v14"/>',
  menu: '<path d="M3 7h18M3 12h18M3 17h18"/>',
  x: '<path d="m5 5 14 14M19 5 5 19"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  top: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  check: '<path d="m4 11 5 5L20 5"/>',
  rotate:
    '<path d="M15 6c4.1.65 7 2.55 7 5 0 3-4.48 5-10 5S2 14 2 11c0-2.2 2.6-4.1 6.5-4.9M9 12l4 4-4 4"/>',
};
export const icon = (key) =>
  `<svg class="i i-${key}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]}</svg>`;
