// Import du 2026-12-09 : 15 tutoriels Python d'analyse urbaine de Milan Janosov
// (source : scripts/import/collected-urban.json, raccourcis lnkd.in résolus dans un navigateur).
// Idempotent : relancer ne crée aucun doublon.
// Usage : node scripts/import/import-2026-12-09-urban.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const seedPath = join(root, 'data/seed/resources.json');
const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
const urban = JSON.parse(readFileSync(join(here, 'collected-urban.json'), 'utf8'));
const CHECKED = '2026-12-09';

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid|ref|si|feature)(=|$)/i;
function normalizeUrl(raw) {
  let u = raw.trim().split('#')[0];
  const m = u.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/?#]+/);
  if (!m) return u.toLowerCase();
  let host = m[0].toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/:(80|443)$/, '');
  let rest = u.slice(m[0].length);
  const qi = rest.indexOf('?');
  const query = qi >= 0 ? rest.slice(qi + 1) : '';
  if (qi >= 0) rest = rest.slice(0, qi);
  const kept = query.split('&').filter((p) => p && !TRACKING.test(p)).sort();
  return host + rest.replace(/\/+$/, '') + (kept.length ? '?' + kept.join('&') : '');
}

const existingUrls = new Map(seed.resources.filter((r) => r.url).map((r) => [normalizeUrl(r.url), r.slug]));
const existingSlugs = new Set(seed.resources.map((r) => r.slug));
const added = [];
const skipped = [];
const items = [];

function add(r) {
  for (const [l, t] of Object.entries(r.translations))
    if (t.description.trim().length < 20 || t.title.trim().length < 3) throw new Error(`Titre ou description trop court (${l}) : ${r.slug}`);
  const n = normalizeUrl(r.url);
  if (existingUrls.has(n)) { skipped.push(`${r.slug} (URL déjà présente)`); items.push(existingUrls.get(n)); return; }
  let slug = r.slug;
  for (let i = 2; existingSlugs.has(slug); i++) slug = `${r.slug}-${i}`;
  existingUrls.set(n, slug); existingSlugs.add(slug);
  seed.resources.push({ ...r, slug });
  added.push(slug);
  items.push(slug);
}

// --- Nouveaux sujets
const newTopics = [
  ['analyse-urbaine', 'geomatique', 'Analyse urbaine', 'Urban analytics'],
  ['transports-publics', 'geomatique', 'Transports publics (GTFS)', 'Public transport (GTFS)'],
  ['accessibilite-urbaine', 'geomatique', 'Accessibilité et marchabilité', 'Accessibility and walkability'],
];
for (const [slug, discipline, fr, en] of newTopics)
  if (!seed.topics.some((t) => t.slug === slug)) seed.topics.push({ slug, discipline, labels: { fr, en } });

for (const a of urban.resources) {
  add({
    slug: a.slug, url: a.url, type: a.type, discipline: 'geomatique', original_language: 'en',
    level: 'intermediate', access_cost: a.cost, author: 'Milan Janosov', publisher: a.platform, license: null,
    formats: a.formats, topics: a.topics,
    link_status: 'ok', link_checked_at: CHECKED,
    translations: {
      en: { title: a.en[0], description: a.en[1] },
      fr: { title: a.fr[0], description: a.fr[1] },
    },
  });
}

// --- Collection (dans l'ordre de la liste d'origine)
const collection = {
  slug: 'analyse-urbaine-python',
  title: { fr: 'Analyse urbaine en Python (Milan Janosov)', en: 'Urban analytics in Python (Milan Janosov)' },
  description: {
    fr: '15 tutoriels Python (articles et vidéos, en anglais) de Milan Janosov : transports publics et GTFS, isochrones et marchabilité, accès aux défibrillateurs et aux espaces verts, vulnérabilité à la chaleur, points chauds OSM, forme urbaine et cartes animées. Outils récurrents : GeoPandas, OSMnx, H3, scikit-learn, matplotlib. Certains articles Medium sont réservés aux membres et un article Substack aux abonnés payants.',
    en: '15 Python tutorials (articles and videos, in English) by Milan Janosov: public transport and GTFS, isochrones and walkability, access to defibrillators and green spaces, heat vulnerability, OSM hot spots, urban form and animated maps. Recurring tools: GeoPandas, OSMnx, H3, scikit-learn, matplotlib. Some Medium stories are member-only and one Substack post is for paid subscribers.',
  },
  items,
};
const ci = seed.collections.findIndex((x) => x.slug === collection.slug);
if (ci >= 0) seed.collections[ci] = collection; else seed.collections.push(collection);

writeFileSync(seedPath, JSON.stringify(seed, null, 2) + '\n');
console.log(`Ajoutées : ${added.length} · ignorées (doublons) : ${skipped.length} · total catalogue : ${seed.resources.length}`);
if (skipped.length) console.log('Doublons ignorés :', skipped.join(', '));
