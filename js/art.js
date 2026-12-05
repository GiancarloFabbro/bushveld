/* Bushveld — SVG art: habitat textures, tiles, tokens, landscape. */
(function (root) {
  'use strict';
  const SV = root.SV;
  const { HABITATS, ANIMALS } = SV;
  const SQ3 = Math.sqrt(3);

  // Seamless 60x52 texture tiles per habitat (userSpaceOnUse so they flow across the board).
  const PATTERNS = `
  <defs>
    <pattern id="hab-savanna" width="46" height="40" patternUnits="userSpaceOnUse">
      <rect width="46" height="40" fill="#dcb04a"/>
      <rect width="46" height="40" fill="url(#grain)" opacity=".35"/>
      <g stroke="#a97f22" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".75">
        <path d="M6 34 q1-6 -2-10 M8 34 q0-7 3-11 M10 34 q2-5 6-7"/>
        <path d="M29 16 q1-6 -2-10 M31 16 q0-7 3-11 M33 16 q2-5 6-7"/>
      </g>
      <g fill="#f0cf74" opacity=".6"><circle cx="22" cy="30" r="1.3"/><circle cx="40" cy="31" r="1"/><circle cx="16" cy="9" r="1"/></g>
      <path d="M37 37 L39.5 27 Q41 24 42.5 27 L45 37Z" fill="#b5713a" opacity=".85"/>
      <g fill="#6b5a2a" opacity=".7"><path d="M20.5 22 l.5-7 l.6 7z"/><ellipse cx="21" cy="14.5" rx="6" ry="1.6"/></g>
    </pattern>
    <pattern id="hab-fynbos" width="44" height="44" patternUnits="userSpaceOnUse">
      <rect width="44" height="44" fill="#a9ae84"/>
      <g fill="#8c9466"><circle cx="9" cy="12" r="6"/><circle cx="32" cy="34" r="7"/><circle cx="36" cy="8" r="4"/></g>
      <g id="protea"><path d="M10 15 C4.5 13 4.5 6 8 3.5 L10 8 L12 3.5 C15.5 6 15.5 13 10 15Z" fill="#e17fa8"/><path d="M8.2 4 L10 1 L11.8 4 L10 7Z" fill="#f7c1d5"/><path d="M7 14 q3 1.6 6 0" stroke="#7a8a4c" stroke-width="1.3" fill="none"/></g>
      <use href="#protea" transform="translate(21 19) scale(1.1)"/>
      <g fill="#f3a9c6"><circle cx="20" cy="27" r="1.6"/><circle cx="40" cy="20" r="1.3"/></g>
      <g fill="#7d3f8e" opacity=".8"><circle cx="37" cy="7" r="1.6"/><circle cx="5" cy="36" r="1.4"/><circle cx="24" cy="4" r="1.2"/></g>
    </pattern>
    <pattern id="hab-karoo" width="50" height="44" patternUnits="userSpaceOnUse">
      <rect width="50" height="44" fill="#c87a4a"/>
      <rect width="50" height="44" fill="url(#grain)" opacity=".4"/>
      <g stroke="#8f4a25" stroke-width="1" fill="none" opacity=".55">
        <path d="M0 14 l9 3 l7 -4 l10 6 l8 -2 l16 4"/><path d="M16 13 l2 9 l-4 8 M34 17 l-3 10 l5 9 l-3 8"/>
      </g>
      <g fill="#7f8f4a"><circle cx="42" cy="34" r="2.6"/><circle cx="45" cy="33" r="1.8"/></g>
      <g transform="translate(9 36)"><g fill="#6f8a4e"><path d="M0 0 L-5 -4 L-1 -1Z"/><path d="M0 0 L5 -4 L1 -1Z"/><path d="M0 0 L-2 -6 L1 -1Z"/><path d="M0 0 L2.5 -6 L-.5 -1Z"/></g><path d="M0 -2 V-12" stroke="#7a5a2a" stroke-width=".9"/><path d="M-1 -12 h2 v-4 h-2z" fill="#e0592b"/></g>
      <g fill="#e6a77a" opacity=".7"><circle cx="24" cy="6" r="1.4"/><circle cx="27" cy="38" r="1.1"/></g>
    </pattern>
    <pattern id="hab-forest" width="48" height="42" patternUnits="userSpaceOnUse">
      <rect width="48" height="42" fill="#2f6a38"/>
      <g fill="#3f8448"><circle cx="10" cy="10" r="9"/><circle cx="34" cy="30" r="10"/><circle cx="40" cy="4" r="6"/><circle cx="6" cy="38" r="6"/></g>
      <g fill="#58a35c" opacity=".7"><circle cx="7" cy="7" r="4"/><circle cx="31" cy="26" r="4.5"/><circle cx="38" cy="2" r="2.5"/></g>
      <g fill="#1e4d27" opacity=".7"><circle cx="22" cy="18" r="3"/><circle cx="46" cy="18" r="2.5"/></g>
    </pattern>
    <pattern id="hab-wetland" width="56" height="34" patternUnits="userSpaceOnUse">
      <rect width="56" height="34" fill="#3a89ad"/>
      <g stroke="#8fd0e6" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8">
        <path d="M2 9 q6 -4 12 0 t12 0"/><path d="M30 26 q6 -4 12 0 t12 0"/>
        <animateTransform attributeName="transform" type="translate" values="0 0; 3 .6; 0 0" dur="5s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values=".8;.45;.8" dur="5s" repeatCount="indefinite"/>
      </g>
      <g fill="#d6f1fb" opacity="0"><circle cx="20" cy="18" r="1.1"/><circle cx="48" cy="30" r=".9"/><animate attributeName="opacity" values="0;.9;0" dur="3.3s" repeatCount="indefinite"/></g>
      <g stroke="#2b6b3f" stroke-width="1.5" stroke-linecap="round"><path d="M44 12 v-9 M47 12 v-7 M41 12 v-6"/><path d="M14 31 v-8 M17 31 v-6"/></g>
      <g fill="#c58a3a"><rect x="46" y="1" width="2" height="5" rx="1"/></g>
    </pattern>
    <filter id="grainf"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 0"/></filter>
    <pattern id="grain" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" filter="url(#grainf)"/></pattern>
    <radialGradient id="tileShade" cx="40%" cy="35%" r="75%">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>
    </radialGradient>
    <filter id="tokShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#1b1006" flood-opacity=".55"/></filter>
    <filter id="tileShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#2a1a08" flood-opacity=".45"/></filter>
    <radialGradient id="tokFace" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fffdf5"/><stop offset="1" stop-color="#eadcc0"/></radialGradient>
  </defs>`;


  // Hand-drawn animal portraits, drawn in a 40x40 box centred on 0,0.
  const ICONS = {
    lion: `<path d="M0-19 L4-16 L8-18 L10-13 L15-14 L15-9 L19-7 L17-2 L20 2 L16 5 L18 10 L13 11 L13 16 L8 15 L5 19 L0 16 L-5 19 L-8 15 L-13 16 L-13 11 L-18 10 L-16 5 L-20 2 L-17-2 L-19-7 L-15-9 L-15-14 L-10-13 L-8-18 L-4-16Z" fill="#7a3510"/>
      <circle r="14.5" fill="#a24d16"/><circle cx="-8.5" cy="-9.5" r="3.6" fill="#e3ab55"/><circle cx="8.5" cy="-9.5" r="3.6" fill="#e3ab55"/>
      <circle cx="-8.5" cy="-9.5" r="1.6" fill="#7a3e12"/><circle cx="8.5" cy="-9.5" r="1.6" fill="#7a3e12"/>
      <path d="M0-10 C7-10 10-5 10 1 C10 8 5 12 0 12 C-5 12-10 8-10 1 C-10-5-7-10 0-10Z" fill="#ecb85e"/>
      <path d="M0-8 L-2.5 3 L2.5 3Z" fill="#f4cf85" opacity=".8"/>
      <ellipse cx="0" cy="6.5" rx="6" ry="4.3" fill="#f8e2b0"/>
      <ellipse cx="-4" cy="-1.5" rx="1.7" ry="1.2" fill="#2a1606"/><ellipse cx="4" cy="-1.5" rx="1.7" ry="1.2" fill="#2a1606"/>
      <path d="M-2.6 3.2 H2.6 L0 5.8Z" fill="#5b2a17"/><path d="M0 5.8 V7.4 M-2.3 8.6 Q0 10 2.3 8.6" stroke="#5b2a17" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
    elephant: `<path d="M-5-8 C-17-16-22-2-17 6 C-15 10-10 10-7 6Z" fill="#7b8794"/><path d="M5-8 C17-16 22-2 17 6 C15 10 10 10 7 6Z" fill="#7b8794"/>
      <path d="M-5-6 C-13-10-16 0-13 5 C-11 7-8 6-6 3Z" fill="#a9b2bc" opacity=".6"/><path d="M5-6 C13-10 16 0 13 5 C11 7 8 6 6 3Z" fill="#a9b2bc" opacity=".6"/>
      <path d="M-8-6 C-8-15 8-15 8-6 C8 0 5 3 3.5 6 C3 10 3.5 14 6 16 C7 17 6.5 19 5 19 C1 19-2.5 15-3 9 C-6 6-8 1-8-6Z" fill="#97a2ae"/>
      <path d="M-3 9 C-2.5 14 0 17.5 4 18.5" stroke="#6d7884" stroke-width=".8" fill="none"/><path d="M-1 11 h3 M-.5 13.5 h3" stroke="#6d7884" stroke-width=".7"/>
      <path d="M-4.5 4 C-7 8-6 11-3 12.5 C-4.5 10-4.5 7-3 5Z" fill="#fbf4e2"/><path d="M4.5 4 C7 8 6 11 3 12.5 C4.5 10 4.5 7 3 5Z" fill="#fbf4e2"/>
      <circle cx="-4" cy="-4" r="1.3" fill="#1f2328"/><circle cx="4" cy="-4" r="1.3" fill="#1f2328"/>
      <path d="M-5-9 Q0-11 5-9" stroke="#6d7884" stroke-width=".8" fill="none"/>`,
    rhino: `<g transform="translate(1,2.5) scale(1.12)"><path d="M19 9 C19-1 14-8 5-8 C1-8-3-6-7-4.5 L-11-3.5 C-15-2.5-18 1-18 4.5 C-18 8-15 10-11 10 L15 11Z" fill="#8f8070" stroke="#5f5246" stroke-width=".8"/>
      <path d="M-16 -.5 L-21-17 L-10.5-3Z" fill="#efe6d4" stroke="#6f6152" stroke-width=".6"/><path d="M-8-4.5 L-9.5-11.5 L-4.5-5.5Z" fill="#efe6d4"/>
      <path d="M7-7.5 L8.5-14 L12.5-7Z" fill="#7a6b5c"/><path d="M8.6-8.5 L9-12 L11-8Z" fill="#c9b8a4"/>
      <path d="M-2 2 C3 4 9 4 14 1" stroke="#6f6152" stroke-width="1" fill="none"/><path d="M-1 6 C4 7.5 10 7 15 5" stroke="#6f6152" stroke-width=".8" fill="none"/>
      <circle cx="-3" cy="-1.5" r="1.3" fill="#231b14"/><path d="M-17 6 Q-14 7.5-11 6.5" stroke="#4d4137" stroke-width="1" fill="none" stroke-linecap="round"/>
      <ellipse cx="-15" cy="3" rx="1" ry=".7" fill="#4d4137"/></g>`,
    leopard: `<circle cx="-9" cy="-10" r="4.6" fill="#d58a2c"/><circle cx="9" cy="-10" r="4.6" fill="#d58a2c"/>
      <circle cx="-9" cy="-10" r="2.2" fill="#f5d39b"/><circle cx="9" cy="-10" r="2.2" fill="#f5d39b"/>
      <path d="M0-14 C10-14 14-7 14 1 C14 10 7 15 0 15 C-7 15-14 10-14 1 C-14-7-10-14 0-14Z" fill="#f2cd62"/>
      <ellipse cx="0" cy="8" rx="7" ry="5" fill="#fcefd6"/>
      <g fill="#c98a2a" stroke="#1f1208" stroke-width="1.5"><circle cx="-8.5" cy="-3.5" r="2.3"/><circle cx="8.5" cy="-4" r="2.3"/><circle cx="-4.5" cy="-9.5" r="2"/><circle cx="4.5" cy="-10" r="2"/><circle cx="-10.8" cy="4" r="2"/><circle cx="10.8" cy="3.5" r="2"/></g>
      <g fill="#3a220e"><circle cx="0" cy="-11" r="1.1"/><circle cx="-1.5" cy="-7" r=".9"/><circle cx="2" cy="-6" r=".9"/><circle cx="-7" cy="9" r=".8"/><circle cx="7" cy="9" r=".8"/></g>
      <ellipse cx="-4.5" cy="0" rx="2.3" ry="1.6" fill="#e5cd47"/><ellipse cx="4.5" cy="0" rx="2.3" ry="1.6" fill="#e5cd47"/>
      <ellipse cx="-4.5" cy="0" rx=".8" ry="1.4" fill="#1c1006"/><ellipse cx="4.5" cy="0" rx=".8" ry="1.4" fill="#1c1006"/>
      <path d="M-2.4 4.5 H2.4 L0 6.8Z" fill="#3a1d10"/><path d="M0 6.8 V8.2 M-2.2 9.4 Q0 10.6 2.2 9.4" stroke="#3a1d10" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
    buffalo: `<path d="M0-11 C-6-15-15-14-19-7 C-21-3-20 3-16 6 C-17 1-16-3-12-5.5 C-8-8-3-7.5 0-7.5 C3-7.5 8-8 12-5.5 C16-3 17 1 16 6 C20 3 21-3 19-7 C15-14 6-15 0-11Z" fill="#2c2119"/>
      <path d="M-9-10 C-5-12.5 5-12.5 9-10 C6-8.5-6-8.5-9-10Z" fill="#5a4636"/>
      <ellipse cx="-12" cy="-1" rx="5" ry="2.6" fill="#4b382a" transform="rotate(20 -12 -1)"/><ellipse cx="12" cy="-1" rx="5" ry="2.6" fill="#4b382a" transform="rotate(-20 12 -1)"/>
      <path d="M-8-7 C-8-9 8-9 8-7 L7 7 C6 14 3 17 0 17 C-3 17-6 14-7 7Z" fill="#5c4534"/>
      <ellipse cx="0" cy="13" rx="5.5" ry="4" fill="#2e231b"/><ellipse cx="-2" cy="13" rx=".9" ry="1.2" fill="#0f0a07"/><ellipse cx="2" cy="13" rx=".9" ry="1.2" fill="#0f0a07"/>
      <circle cx="-4.5" cy="1" r="1.3" fill="#120c08"/><circle cx="-4.2" cy=".6" r=".4" fill="#fff"/><circle cx="4.5" cy="1" r="1.3" fill="#120c08"/><circle cx="4.8" cy=".6" r=".4" fill="#fff"/>`,
  };
  function iconG(animal, size) { return `<g transform="scale(${(size / 40).toFixed(3)})">${ICONS[animal]}</g>`; }
  /** Inline icon for HTML text. */
  function iconSVG(animal, cls) { return `<svg class="ic ${cls || ''}" viewBox="-20 -20 40 40" aria-label="${ANIMALS[animal].name}">${ICONS[animal]}</svg>`; }

  function corners(cx, cy, s) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 90);
      pts.push([cx + s * Math.cos(a), cy + s * Math.sin(a)]);
    }
    return pts;
  }
  const ptsStr = (arr) => arr.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const hexToPixel = (q, r, S) => [S * SQ3 * (q + r / 2), S * 1.5 * r];

  const EMOJI_FONT = `font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"`;

  /** ownerColor (shared reserve): a coloured collar showing who settled the animal. */
  function tokenMarkup(animal, cx, cy, r, extraClass, ownerColor) {
    const A = ANIMALS[animal];
    const collar = ownerColor ? `<circle r="${(r + 3.2).toFixed(1)}" fill="${ownerColor}" stroke="#fff6dc" stroke-width="1.4"/>` : '';
    return `<g class="token ${extraClass || ''}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      <g filter="url(#tokShadow)">${collar}<circle r="${r}" fill="${A.color}"/><circle r="${(r * 0.84).toFixed(1)}" fill="url(#tokFace)"/></g>
      <circle r="${(r * 0.84).toFixed(1)}" fill="none" stroke="${A.color}" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="2 3"/>
      ${iconG(animal, r * 1.62)}
    </g>`;
  }

  function slotMarkup(animals, cx, cy, s) {
    const n = animals.length, k = s / 52;
    const pos = n === 1 ? [[0, 0]] : n === 2 ? [[-12, 0], [12, 0]] : [[-13, 7], [13, 7], [0, -14]];
    return animals.map((a, i) => {
      const x = cx + pos[i][0] * k, y = cy + pos[i][1] * k;
      return `<g class="slot" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
        <circle r="${(11.5 * k).toFixed(1)}" fill="#fff8e8" fill-opacity=".9" stroke="${ANIMALS[a].color}" stroke-width="${(2.2 * k).toFixed(1)}"/>
        ${iconG(a, 19 * k)}</g>`;
    }).join('');
  }

  /** Full tile markup at a pixel centre. opts: { cls, attrs, noToken, shadow } */
  function tileMarkup(tile, cx, cy, s, opts) {
    opts = opts || {};
    const c = corners(cx, cy, s * 0.985);
    let body;
    if (tile.habitats.length === 1) {
      body = `<polygon points="${ptsStr(c)}" fill="url(#hab-${tile.habitats[0]})"/>`;
    } else {
      const r = tile.rot || 0;
      const A = [0, 1, 2, 3].map((i) => c[(r + i) % 6]);
      const B = [3, 4, 5, 6].map((i) => c[(r + i) % 6]);
      body = `<polygon points="${ptsStr(A)}" fill="url(#hab-${tile.habitats[0]})"/>
        <polygon points="${ptsStr(B)}" fill="url(#hab-${tile.habitats[1]})"/>
        <line x1="${A[0][0].toFixed(1)}" y1="${A[0][1].toFixed(1)}" x2="${A[3][0].toFixed(1)}" y2="${A[3][1].toFixed(1)}" stroke="#fff6dc" stroke-opacity=".55" stroke-width="1.6" stroke-dasharray="1 3.5" stroke-linecap="round"/>`;
    }
    let reserve = '';
    if (tile.habitats.length === 1) {
      const ci = corners(cx, cy, s * 0.8);
      reserve = `<polygon points="${ptsStr(ci)}" fill="none" stroke="#fff1c2" stroke-opacity=".7" stroke-width="1.4" stroke-dasharray="5 4"/>
        <g transform="translate(${cx.toFixed(1)},${(cy - s * 0.62).toFixed(1)}) scale(${(s / 52).toFixed(3)})" class="reserve-mark">
          <path d="M0 -6 L5 -3 V2 C5 5 2 7 0 8 C-2 7 -5 5 -5 2 V-3 Z" fill="#f4d27a" stroke="#6b4a12" stroke-width="1"/>
          <path d="M-2 0 l1.6 1.8 l3 -3.6" fill="none" stroke="#6b4a12" stroke-width="1.2"/></g>`;
    }
    const content = tile.token && !opts.noToken ? tokenMarkup(tile.token, cx, cy, s * 0.42, opts.tokenCls, opts.tokenOwner) : slotMarkup(tile.animals, cx, cy, s);
    // shared reserve: a small coloured flag in the corner marks who laid the tile
    let flag = '';
    if (opts.tileOwner) {
      const fx = cx - s * 0.5, fy = cy + s * 0.5, k = s / 52;
      flag = `<g class="owner-flag" transform="translate(${fx.toFixed(1)},${fy.toFixed(1)}) scale(${k.toFixed(3)})"><path d="M-1 -9 V8" stroke="#3b2a14" stroke-width="1.6" stroke-linecap="round"/><path d="M0 -9 L9 -6 L0 -2.5Z" fill="${opts.tileOwner}" stroke="#2a1708" stroke-width=".8"/></g>`;
    }
    return `<g class="tile ${opts.cls || ''}" ${opts.attrs || ''}>
      <g ${opts.shadow === false ? '' : 'filter="url(#tileShadow)"'}>${body}</g>
      <polygon points="${ptsStr(c)}" fill="url(#tileShade)" pointer-events="none"/>
      <polygon points="${ptsStr(c)}" fill="none" stroke="#3b2a14" stroke-opacity=".35" stroke-width="1.2"/>
      ${reserve}${flag}${content}</g>`;
  }

  /** Small standalone SVG of a tile (used in the market and rules). */
  function tileSVG(tile, size) {
    size = size || 52;
    const w = size * SQ3 + 6, h = size * 2 + 6;
    return `<svg viewBox="${(-w / 2).toFixed(1)} ${(-h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" class="mini-tile">${tileMarkup(tile, 0, 0, size, { shadow: true })}</svg>`;
  }
  function tokenSVG(animal, extra) {
    return `<svg viewBox="-26 -26 52 52" class="mini-token ${extra || ''}">${tokenMarkup(animal, 0, 0, 22)}</svg>`;
  }

  /** Acacia silhouette path generator. */
  function acacia(x, y, s, fill) {
    return `<g transform="translate(${x},${y}) scale(${s})" fill="${fill}">
      <path d="M-3 0 L-2 -38 Q-12 -52 -26 -58 L-24 -60 Q-10 -55 -1 -44 Q2 -56 14 -62 L16 -60 Q5 -52 2 -40 L3 0 Z"/>
      <ellipse cx="-4" cy="-62" rx="46" ry="9"/><ellipse cx="-22" cy="-66" rx="22" ry="6"/><ellipse cx="16" cy="-67" rx="24" ry="6"/>
    </g>`;
  }
  function elephantSil(x, y, s, fill) {
    return `<g transform="translate(${x},${y}) scale(${s})" fill="${fill}">
      <path d="M0 0 v-18 q-2-14 10-20 q14-6 30-4 q14 2 18 12 q6 2 7 10 q1 10-3 22 h-3 q2-10 0-18 q-2 4-3 6 v10 h-6 v-10 q-8 3-18 1 v9 h-6 v-10 q-6-2-8-5 v15 z"/>
      <path d="M58 -12 q8 4 8 14 q0 6-4 8 q2-6-1-11 q-2-4-5-5 z"/>
    </g>`;
  }
  function giraffeSil(x, y, s, fill) {
    return `<g transform="translate(${x},${y}) scale(${s})" fill="${fill}">
      <path d="M0 0 l2-26 q0-6 8-8 l14-2 l12-40 q1-4 5-4 l6 -2 l3 4 l-3 3 l-4 -1 l-13 44 q4 4 3 8 l2 24 h-3 l-3-20 l-4 1 l-2 19 h-3 l1-20 q-6 1-12 0 l-2 20 h-3 l0-20 l-4 0 l-1 20 z"/>
    </g>`;
  }
  function landscapeSVG() {
    return `<svg class="landscape" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3b1e"/><stop offset="1" stop-color="#4a210f"/></linearGradient>
      </defs>
      <path d="M0 300 Q150 250 300 280 T600 270 T900 285 T1200 260 V400 H0 Z" fill="#9a4b25" opacity=".55"/>
      <path d="M0 330 Q200 300 420 325 T820 315 T1200 320 V400 H0 Z" fill="url(#hill1)"/>
      ${acacia(170, 330, 1.25, '#2a1309')}${acacia(1010, 322, 1.6, '#2a1309')}${acacia(720, 318, 0.8, '#3a1b0d')}
      ${elephantSil(420, 324, 0.9, '#2a1309')}${elephantSil(500, 330, 0.6, '#2a1309')}${giraffeSil(860, 318, 0.95, '#2a1309')}
      <path d="M0 365 Q300 345 600 360 T1200 355 V400 H0 Z" fill="#1d0c05"/>
    </svg>`;
  }

  Object.assign(SV, { ICONS, iconSVG, iconG, PATTERNS, corners, ptsStr, hexToPixel, tileMarkup, tileSVG, tokenMarkup, tokenSVG, landscapeSVG, SQ3, EMOJI_FONT });
})(window);
