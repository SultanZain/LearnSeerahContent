
/**
 * Extract unique places from canonical English timeline events.
 *
 * Source:
 *   content/timeline/en/*.mdx
 *
 * Output:
 *   output/places.md
 *
 * Deduplication key: place.slug
 *
 * @author Sultan
 */

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import matter from 'gray-matter';

const root = new URL('../', import.meta.url);
const timelineFolder = new URL('content/timeline/en/', root);
const outputFolder = new URL('output/', root);
const outputFile = new URL('places.md', outputFolder);

const filePattern = /^\d{1,4}-event-\d+\.mdx$/;

function fail(message) {
  throw new Error(message);
}

function validatePlace(place, filename) {
  if (!place || typeof place !== 'object' || Array.isArray(place)) {
    fail(`Invalid place object in ${filename}`);
  }

  const { slug, countryCode, latitude, longitude } = place;

  if (
    typeof slug !== 'string' ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    fail(`Invalid place.slug in ${filename}`);
  }

  if (
    typeof countryCode !== 'string' ||
    !/^[A-Z]{2}$/.test(countryCode)
  ) {
    fail(`Invalid countryCode in ${filename}`);
  }

  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    fail(`Invalid latitude in ${filename}`);
  }

  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    fail(`Invalid longitude in ${filename}`);
  }

  return {
    slug,
    countryCode,
    latitude,
    longitude,
  };
}

function samePlace(a, b) {
  return (
    a.slug === b.slug &&
    a.countryCode === b.countryCode &&
    a.latitude === b.latitude &&
    a.longitude === b.longitude
  );
}

function escapeMarkdown(value) {
  return String(value)
    .replaceAll('\\', '\\\\')
    .replaceAll('|', '\\|')
    .replaceAll('[', '\\[')
    .replaceAll(']', '\\]')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\n', ' ');
}

// --------------------------------------------------
// Read canonical timeline events
// --------------------------------------------------

const filenames = (await readdir(timelineFolder))
  .filter(name => filePattern.test(name))
  .sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true })
  );

if (filenames.length === 0) {
  fail('No English timeline events found.');
}

// Map ensures each place is stored only once.
const places = new Map();

let eventsScanned = 0;
let eventsWithoutPlace = 0;

for (const filename of filenames) {
  const fileUrl = new URL(filename, timelineFolder);
  const source = await readFile(fileUrl, 'utf8');

  let data;

  try {
    data = matter(source).data;
  } catch (error) {
    fail(`Invalid frontmatter in ${filename}: ${error.message}`);
  }

  eventsScanned++;

  // Places are optional for timeline events.
  if (data.place === undefined) {
    eventsWithoutPlace++;
    continue;
  }

  const place = validatePlace(data.place, filename);

  const event = {
    filename,
    title: data.title,
    date: data.date,
    year: data.year,
    eventId: data.eventId,
  };

  if (typeof event.title !== 'string' || !event.title.trim()) {
    fail(`Missing event title in ${filename}`);
  }

  if (!places.has(place.slug)) {
    places.set(place.slug, {
      ...place,
      events: [],
    });
  }

  const existing = places.get(place.slug);

  // Same slug must always represent the same location.
  if (!samePlace(existing, place)) {
    fail(
      `Conflicting metadata for place "${place.slug}" in ${filename}.\n` +
      `Existing: ${JSON.stringify({
        countryCode: existing.countryCode,
        latitude: existing.latitude,
        longitude: existing.longitude,
      })}\n` +
      `New: ${JSON.stringify({
        countryCode: place.countryCode,
        latitude: place.latitude,
        longitude: place.longitude,
      })}`
    );
  }

  existing.events.push(event);
}

// --------------------------------------------------
// Generate Markdown
// --------------------------------------------------

const sortedPlaces = [...places.values()].sort(
  (a, b) => a.slug.localeCompare(b.slug)
);

if (sortedPlaces.length === 0) {
  fail('No places found in English timeline frontmatter.');
}

const lines = [
  '# Timeline Places',
  '',
  `> Unique places extracted from the English timeline.`,
  '',
  `- Total unique places: ${sortedPlaces.length}`,
  `- Events scanned: ${eventsScanned}`,
  `- Events without a place: ${eventsWithoutPlace}`,
  '',
  '---',
  '',
];

for (const place of sortedPlaces) {
  // Sort associated events chronologically.
  place.events.sort((a, b) => {
    const yearA = Number(a.year) || 0;
    const yearB = Number(b.year) || 0;

    return yearA - yearB ||
      a.filename.localeCompare(b.filename, 'en', {
        numeric: true,
      });
  });

  lines.push(
    `## ${escapeMarkdown(place.slug)}`,
    '',
    `- **Slug:** \`${place.slug}\``,
    `- **Country code:** ${place.countryCode}`,
    `- **Latitude:** ${place.latitude}`,
    `- **Longitude:** ${place.longitude}`,
    `- **Events:** ${place.events.length}`,
    '',
    '### Timeline events',
    ''
  );

  for (const event of place.events) {
    const eventPath = `../content/timeline/en/${event.filename}`;

    const title = escapeMarkdown(event.title);
    const date = event.date
      ? ` — ${escapeMarkdown(event.date)}`
      : '';

    lines.push(
      `- [${title}](${eventPath})${date}`
    );
  }

  lines.push('', '---', '');
}

const markdown = lines.join('\n');

// --------------------------------------------------
// Write output
// --------------------------------------------------

await mkdir(outputFolder, { recursive: true });

await writeFile(outputFile, markdown, 'utf8');

console.log('Timeline places generated successfully.');
console.log(`Events scanned: ${eventsScanned}`);
console.log(`Unique places: ${sortedPlaces.length}`);
console.log(`Events without place: ${eventsWithoutPlace}`);
console.log(`Output: ${outputFile.pathname}`);
