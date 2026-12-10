/**
 * Package the canonical timeline and translated notes for Timelines Studio.
 * @author Sultan
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { strToU8, zipSync } from 'fflate';
import matter from 'gray-matter';

const [locale, option, ...extra] = process.argv.slice(2);
if (!['en', 'ar', 'ur', 'bn'].includes(locale) || (option !== undefined && option !== '--publish') || extra.length) {
  throw new Error('Usage: pnpm generate-timeline-studio <en|ar|ur|bn> [--publish]');
}

const root = new URL('../', import.meta.url);
const timeline = new URL('content/timeline/', root);
const filePattern = /^(\d{1,4})-event-(\d+)\.mdx$/;
const folder = new URL(locale + '/', timeline);
const canonicalNames = locale === 'en' ? null : new Set(await readdir(new URL('en/', timeline)));
const names = (await readdir(folder))
  .filter(name => filePattern.test(name) && (canonicalNames === null || canonicalNames.has(name)))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
if (names.length === 0) throw new Error('No timeline events found for ' + locale);

const files = {};
const elements = [];
for (const name of names) {
  const [, year] = filePattern.exec(name);
  const { data, content } = matter(await readFile(new URL(name, folder), 'utf8'));
  const canonical = locale === 'en' ? data : matter(await readFile(new URL('en/' + name, timeline), 'utf8')).data;
  const { title, date, location, age, sources = [] } = data;
  if (!Array.isArray(sources) || ![title, date, location, ...sources].every(value => typeof value === 'string')) {
    throw new Error('Invalid timeline frontmatter in ' + name);
  }

  const id = name.slice(0, -4);
  const noteFile = id + '.md';
  const note = content.trim().replace(/<Quran\s+surah="(\d+)"\s+ayah="([\d-]+)"\s*\/>/g,
    (_, surah, ayah) => '[' + surah + ':' + ayah + '](https://quran.com/' + surah + '/' + ayah + ')');
  if (/<Quran\b/.test(note)) throw new Error('Unsupported Quran passage in ' + name);
  files['notes/' + noteFile] = strToU8(note);

  const { place } = canonical;
  if (place && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(place.slug) || !/^[A-Z]{2}$/.test(place.countryCode)
    || !Number.isFinite(place.latitude) || Math.abs(place.latitude) > 90
    || !Number.isFinite(place.longitude) || Math.abs(place.longitude) > 180)) {
    throw new Error('Invalid canonical place in ' + name);
  }
  elements.push({
    id, type: 'event', title, date: Number(year), dateLabel: date, noteFile,
    groupId: 'g-main', parents: [], sources: sources.map(title => ({ title })),
    ...(place && { lat: place.latitude, lng: place.longitude }),
    chronicle: {
      version: 1, displayDate: date, location, citations: sources,
      ...(age != null && { age: String(age) }),
      ...(place && { place: { slug: place.slug, countryCode: place.countryCode } }),
    },
  });
}

files['timeline.json'] = strToU8(JSON.stringify({
  file: {
    id: 'learnseerah-' + locale + '-timeline', title: 'LearnSeerah',
    start: Math.min(...elements.map(element => element.date)) - 1,
    end: Math.max(...elements.map(element => element.date)) + 1,
    useMaps: true, useSpreadsheet: true,
  },
  elements,
}));
files['manifest.json'] = strToU8(JSON.stringify({ format: 'timeline-package', version: 1 }));
const publish = option === '--publish';
const directory = publish ? 'content/chronicals/' : 'Output/';
const filename = (publish ? locale : 'learnseerah-' + locale) + '.timeline';
const output = new URL(directory, root);
await mkdir(output, { recursive: true });
// ZIP stores local calendar fields. Keep them the same on CI and workstations.
await writeFile(new URL(filename, output), zipSync(files, { mtime: new Date(2000, 0, 1) }));
console.log('Exported ' + elements.length + ' events to ' + directory + filename);
