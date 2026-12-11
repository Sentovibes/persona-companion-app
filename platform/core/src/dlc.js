/**
 * DLC detection, Vault preference resolution, and compendium pool filtering.
 * Handles both P5/P5R (`dlc: true`) and P3R/Episode Aigis (`unlock: "Downloadable Content: ..."`).
 */
export function isDlcPersona(persona) {
  return Boolean(
    persona?.dlc ||
    persona?.isDlc ||
    /downloadable content|\bdlc\b/i.test(String(persona?.unlock || ''))
  );
}

/**
 * Resolution priority:
 * 1. Explicit tool argument (`includeDlc: true/false`)
 * 2. Saved Vault preference (`payload.preferences.show_dlc`, synced with Android & Web PWA)
 * 3. Default `true` (backwards-compatible)
 */
export function resolveIncludeDlc({ includeDlc, vault }) {
  if (typeof includeDlc === 'boolean') return includeDlc;
  const pref = vault?.payload?.preferences?.show_dlc;
  if (pref === 'false' || pref === false) return false;
  if (pref === 'true' || pref === true) return true;
  return true;
}

/**
 * Filters a personaMap (`{ [name]: data }`) or persona array to exclude unowned DLC Personas
 * when `includeDlc` is false. Always preserves owned Personas and explicitly pinned names (`from`, `to`, `target`).
 */
export function filterCompendiumMap(personaMap, { includeDlc = true, ownedSet = new Set(), pinnedNames = [] } = {}) {
  if (includeDlc) return personaMap;
  const pinned = new Set(pinnedNames.filter(Boolean).map(n => String(n).toLowerCase()));
  const out = {};
  for (const [name, data] of Object.entries(personaMap || {})) {
    if (!isDlcPersona(data) || ownedSet.has(name) || pinned.has(name.toLowerCase())) {
      out[name] = data;
    }
  }
  return out;
}
