/**
 * Artwork links for AI assistants. The images are not served by the API: they live on the public
 * GitHub Pages site, and tools only return a link plus how to show it. data/image-index.json
 * (written by tools/build-pages.mjs) lists the files that exist, so a link is never a guess.
 */
export const IMAGE_SITE = 'https://sentovibes.github.io/persona-companion-app/assets/images/';

export const IMAGE_HOW_TO = 'Hosted on GitHub Pages. To show it, put the link in a markdown image, e.g. ![name](url). Do not describe the picture without showing it.';

/** File name rules shared with the web app (docs/app.js getPersonaImageFilename / getEnemyImageFilename). */
export function imageSlug(name) {
  return String(name || '').toLowerCase()
    .replace(/[èé]/g, 'e')
    .replace(/[ā]/g, 'a')
    .replace(/[ō]/g, 'o')
    .replace(/[ū]/g, 'u')
    .replace(/[î]/g, 'i')
    .replace(/\s+/g, '_')
    .replace(/\//g, '_')
    .replace(/[:?'’&]/g, '');
}

const P3R_BOSS_FILES = { 'chidori yoshino': 'chidori', 'jin shirato': 'jin', 'takaya sakaki': 'takaya' };

/** Names to try for an enemy or boss, most specific first. */
function enemyCandidates(names, gameId) {
  const out = [];
  for (const raw of names.filter(Boolean)) {
    let clean = String(raw).trim();
    if (/\s[A-Z]$/.test(clean)) clean = clean.slice(0, -2).trim();   // "Shadow A" style variants
    clean = clean.replace(' (Vision Quest)', '');   // rematches look like the story boss
    if (clean.includes(' & ')) clean = clean.split(' & ')[0];
    const lc = clean.toLowerCase();
    if (gameId === 'p3r' && P3R_BOSS_FILES[lc]) out.push(P3R_BOSS_FILES[lc]);
    out.push(clean);
    // Boss guide titles: "Shadow Kamoshida (Asmodeus / Captain Kamoshida)", "Priestess (Arcana Boss)"
    const bare = clean.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    if (bare !== clean) out.push(bare);
    for (const inner of clean.match(/\(([^)]*)\)/g) || []) {
      out.push(...inner.slice(1, -1).split('/').map(s => s.trim()));
    }
    // "Yosuke's Shadow" is filed as shadow_yosuke
    const owner = /^(.+?)['’]s Shadow$/i.exec(bare);
    if (owner) out.push(`Shadow ${owner[1]}`);
  }
  return out;
}

export function createImageResolver(index) {
  const enemies = new Set(index?.enemies || []);
  const personas = new Set(index?.personas || []);
  const link = (folder, slug, alt) => ({ url: `${IMAGE_SITE}${folder}/${slug}.webp`, alt, howToShow: IMAGE_HOW_TO });

  return {
    available: Boolean(index),
    persona(name) {
      const slug = imageSlug(name);
      return personas.has(slug) ? link('personas', slug, name) : null;
    },
    /** Enemy artwork first, then the Persona the Shadow takes its form from. */
    enemy({ names = [], personaName = null, gameId = '' } = {}) {
      const label = names.find(Boolean) || personaName || '';
      for (const candidate of enemyCandidates(names, gameId)) {
        const slug = imageSlug(candidate);
        if (enemies.has(slug)) return link('enemies', slug, label);
      }
      for (const candidate of [personaName, ...names]) {
        const slug = imageSlug(candidate);
        if (candidate && personas.has(slug)) return link('personas', slug, label);
      }
      return null;
    }
  };
}
