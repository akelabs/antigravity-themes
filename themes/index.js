/*
 * Curated built-in themes registry for antigravity-themes (8 themes).
 * Derived from Mix4o445/antigravity-ascii-wallpapers (MIT License, Copyright (c) 2026 Mix4o445).
 */
'use strict';

const lagoon = require('./lagoon');
const koi = require('./koi');
const jelly = require('./jelly');
const fireflies = require('./fireflies');
const snow = require('./snow');
const starry = require('./starry');
const radar = require('./radar');
const saturn = require('./saturn');

const BUILTIN_THEMES = [
  lagoon,
  koi,
  jelly,
  fireflies,
  snow,
  starry,
  radar,
  saturn
];

const THEME_MAP = Object.create(null);
for (const theme of BUILTIN_THEMES) {
  THEME_MAP[theme.id] = theme;
}

module.exports = {
  BUILTIN_THEMES,
  THEME_MAP,
  BUILTIN_THEME_IDS: BUILTIN_THEMES.map((t) => t.id)
};
