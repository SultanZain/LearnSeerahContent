
/**
 * Copy canonical place frontmatter from English timeline events
 * into Urdu, Bengali, and Arabic translations.
 *
 * English is the source of truth for `place`.
 * All other frontmatter fields and MDX content are preserved.
 *
 * Usage:
 *   pnpm exec node scripts/sync-timeline-places.mjs
 *   pnpm exec node scripts/sync-timeline-places.mjs --write
 *   pnpm exec node scripts/sync-timeline-places.mjs ur bn --write
 *
 * Without --write, runs in dry-run mode.
 *
 * @author Sultan
 */

import { readdir, readFile, rename, writeFile, unlink } from 'node:fs/promises';
import matter from 'gray-matter';

const root = new URL('../', import.meta.url);
const timeline = new URL('content/timeline/', root);

const sourceLocale = 'en';
const supportedTargets = ['ur', 'bn', 'ar'];
const filePattern = /^\d{1,4}-event-\d+\.mdx$/;

const args = process.argv.slice(2);
const writeChanges = args.includes('--write');
const locales = args.filter(arg => arg !== '--write');

if (
  args.some(arg => arg !== '--write' && !supportedTargets.includes(arg)) ||
  new Set(locales).size !== locales.length
) {
  throw new Error(
    'Usage: pnpm exec node scripts/sync-timeline-places.mjs [ur|bn|ar ...] [--write]'
  );
}

const targets = locales.length ? locales : supportedTargets;

function fail(message) {
  throw new Error(message);
}

/**
 * Validate and normalize the canonical English place object.
 */
function validatePlace(place, filename) {
  if (!place || typeof place !== 'object' || Array.isArray(place)) {
    fail(`Missing or invalid English place object in ${filename}`);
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
    fail(`Invalid place.countryCode in ${filename}`);
  }

  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    fail(`Invalid place.latitude in ${filename}`);
  }

  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    fail(`Invalid place.longitude in ${filename}`);
  }

  return {
    slug,
    countryCode,
    latitude,
    longitude,
  };
}

/**
 * Check whether an existing translated place exactly matches
 * the canonical English place.
 */
function samePlace(left, right) {
  return (
    left &&
    typeof left === 'object' &&
    left.slug === right.slug &&
    left.countryCode === right.countryCode &&
    left.latitude === right.latitude &&
    left.longitude === right.longitude &&
    Object.keys(left).length === 4
  );
}

/**
 * Generate the YAML block.
 */
function placeYaml(place) {
  return [
    'place:',
    `  slug: "${place.slug}"`,
    `  countryCode: "${place.countryCode}"`,
    `  latitude: ${JSON.stringify(place.latitude)}`,
    `  longitude: ${JSON.stringify(place.longitude)}`,
  ].join('\n');
}

/**
 * Insert place immediately before the closing frontmatter delimiter.
 * Does not reserialize or modify existing translated content.
 */
function insertPlaceFrontmatter(source, place, filename) {
  const match = source.match(
    /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/
  );

  if (!match) {
    fail(`Missing or malformed YAML frontmatter in ${filename}`);
  }

  const closingDelimiter = match[0].lastIndexOf('\n---');

  if (closingDelimiter < 0) {
    fail(`Could not locate closing frontmatter delimiter in ${filename}`);
  }

  const insertionPoint = match.index + closingDelimiter + 1;

  const lineEnding = match[0].includes('\r\n') ? '\r\n' : '\n';

  const yaml = placeYaml(place).replaceAll('\n', lineEnding);

  return (
    source.slice(0, insertionPoint) +
    yaml +
    lineEnding +
    source.slice(insertionPoint)
  );
}

// --------------------------------------------------
// Load canonical English timeline files
// --------------------------------------------------

const sourceFolder = new URL(`${sourceLocale}/`, timeline);

const sourceNames = (await readdir(sourceFolder))
  .filter(name => filePattern.test(name))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

if (sourceNames.length === 0) {
  fail(`No English timeline event files found in ${sourceFolder.pathname}`);
}

const plans = [];

const summary = Object.fromEntries(
  targets.map(locale => [
    locale,
    {
      added: 0,
      unchanged: 0,
      noSourcePlace: 0,
      missingTranslation: 0,
    },
  ])
);

// --------------------------------------------------
// Preflight all files before writing anything
// --------------------------------------------------

for (const locale of targets) {
  const targetFolder = new URL(`${locale}/`, timeline);

  const targetNames = new Set(
    (await readdir(targetFolder)).filter(name => filePattern.test(name))
  );

  for (const name of sourceNames) {
    if (!targetNames.has(name)) {
      summary[locale].missingTranslation++;
      continue;
    }

    const sourceText = await readFile(
      new URL(name, sourceFolder),
      'utf8'
    );

    const targetUrl = new URL(name, targetFolder);

    const targetText = await readFile(targetUrl, 'utf8');

    let canonicalData;
    let targetData;

    try {
      canonicalData = matter(sourceText).data;
      targetData = matter(targetText).data;
    } catch (error) {
      fail(
        `Invalid frontmatter in ${locale}/${name}: ${error.message}`
      );
    }

    // Some English events may intentionally have no mapped place.
    if (canonicalData.place === undefined) {
      summary[locale].noSourcePlace++;
      continue;
    }

    const place = validatePlace(
      canonicalData.place,
      `${sourceLocale}/${name}`
    );

    // Existing place must either match exactly or stop the operation.
    if (targetData.place !== undefined) {
      if (!samePlace(targetData.place, place)) {
        fail(
          `Conflicting existing place in ${locale}/${name}. ` +
          'Nothing was changed; review this file manually.'
        );
      }

      summary[locale].unchanged++;
      continue;
    }

    const updatedText = insertPlaceFrontmatter(
      targetText,
      place,
      `${locale}/${name}`
    );

    // Verify generated frontmatter before scheduling the write.
    let verified;

    try {
      verified = matter(updatedText).data;
    } catch (error) {
      fail(
        `Generated frontmatter validation failed for ` +
        `${locale}/${name}: ${error.message}`
      );
    }

    if (!samePlace(verified.place, place)) {
      fail(`Generated place verification failed for ${locale}/${name}`);
    }

    plans.push({
      url: targetUrl,
      text: updatedText,
      locale,
      name,
    });

    summary[locale].added++;
  }
}

// --------------------------------------------------
// Report results
// --------------------------------------------------

console.log(`English source events checked: ${sourceNames.length}`);

for (const locale of targets) {
  const {
    added,
    unchanged,
    noSourcePlace,
    missingTranslation,
  } = summary[locale];

  console.log(
    `${locale}: ${added} to add, ` +
    `${unchanged} already correct, ` +
    `${noSourcePlace} English events have no place, ` +
    `${missingTranslation} translations not present`
  );
}

if (!writeChanges) {
  console.log(
    '\nDry run only. No files were changed. ' +
    'Add --write to apply these changes.'
  );

  process.exit(0);
}

// --------------------------------------------------
// Write changes
// --------------------------------------------------

// Stage all changed files before replacing originals.
const staged = [];

try {
  for (const plan of plans) {
    const tempUrl = new URL(
      `${plan.name}.place-sync.tmp`,
      plan.url
    );

    await writeFile(
      tempUrl,
      plan.text,
      {
        encoding: 'utf8',
        flag: 'wx',
      }
    );

    staged.push({
      ...plan,
      tempUrl,
    });
  }

  // Replace original files only after all staging succeeds.
  for (const plan of staged) {
    await rename(plan.tempUrl, plan.url);
  }

} catch (error) {
  await Promise.all(
    staged.map(({ tempUrl }) =>
      unlink(tempUrl).catch(() => {})
    )
  );

  throw new Error(
    `Place sync failed while writing files: ${error.message}`
  );
}

console.log(
  `\nSuccessfully added place frontmatter to ${plans.length} translated files.`
);
