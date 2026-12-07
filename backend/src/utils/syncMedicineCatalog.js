const Medicine = require('../models/Medicine');

const CATALOG_URL = 'https://list.essentialmeds.org/';
const WHO_URL = 'https://list.essentialmeds.org/';
const SOURCE = 'WHO eEML adaptation';
const LEGACY_SOURCE = 'WHO eEML via AIDb adaptation';
const ATTRIBUTION = 'WHO electronic Essential Medicines List (eEML), World Health Organization, 2020. https://list.essentialmeds.org/ (beta version 1.0). Licence: CC BY 3.0 IGO. This is an adaptation of an original work by WHO. Views and opinions expressed in the adaptation are the sole responsibility of the author or authors of the adaptation and are not endorsed by WHO.';

const toText = (value) => Array.isArray(value) ? value.filter(Boolean).join('; ') : (value == null ? '' : String(value));
const normalizeName = (value) => value.normalize('NFKD').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function htmlToText(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(x[\da-f]+|\d+);/gi, (entity, code) => {
      const codePoint = code[0].toLowerCase() === 'x'
        ? Number.parseInt(code.slice(1), 16)
        : Number.parseInt(code, 10);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function parseWhoCatalogHtml(html) {
  const markers = [...html.matchAll(/<input\b[^>]*class=["'][^"']*\bexpand-toggle\b[^"']*["'][^>]*>/gi)];
  return markers.map((marker, index) => {
    const start = marker.index;
    const end = markers[index + 1]?.index ?? html.length;
    const entry = html.slice(start, end);
    const medicineId = marker[0].match(/\bid=["']toggle-(\d+)["']/i)?.[1];
    const nameHtml = entry.match(/<h5\b[^>]*class=["'][^"']*\bmedicine-name\b[^"']*["'][^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/i)?.[1];
    if (!medicineId || !nameHtml) return null;

    const formulationsHtml = entry.match(/<div\b[^>]*class=["'][^"']*\bformulations\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
    const sectionHtml = entry.match(/<div\b[^>]*class=["'][^"']*\bsection-name\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
    const indications = [...entry.matchAll(/<span\b[^>]*class=["'][^"']*\bindication-text\b[^"']*["'][^"']*>([\s\S]*?)<\/span>/gi)]
      .map((match) => htmlToText(match[1]))
      .filter(Boolean);
    const dosageForms = [...formulationsHtml.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
      .map((match) => htmlToText(match[1]))
      .filter(Boolean);

    return {
      name: htmlToText(nameHtml),
      section: htmlToText(sectionHtml),
      indications: indications.join('; '),
      dosageForms: dosageForms.join('; '),
      url: `${WHO_URL}medicines/${medicineId}`,
    };
  }).filter((row) => row && row.name);
}

async function syncMedicineCatalog() {
  const response = await fetch(CATALOG_URL, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`WHO eEML source returned HTTP ${response.status}`);

  const rows = parseWhoCatalogHtml(await response.text());
  if (rows.length < 500) throw new Error(`WHO eEML catalogue is missing or incomplete; expected at least 500 current entries, received ${rows.length}.`);

  const syncedAt = new Date();
  const documents = rows.map((row) => {
    const name = toText(row.name).trim();
    if (!name) return null;
    return {
      name,
      normalizedName: normalizeName(name),
      section: row.section,
      sections: row.section,
      indications: row.indications,
      dosageForms: row.dosageForms,
      url: row.url,
      // The WHO essential-medicines dataset does not contain retail prices.
      price: null,
      priceCurrency: 'INR',
      source: SOURCE,
      sourceUrl: CATALOG_URL,
      attribution: ATTRIBUTION,
      lastSyncedAt: syncedAt,
    };
  }).filter(Boolean);

  const operations = documents.map((document) => ({
    updateOne: {
      filter: { normalizedName: document.normalizedName },
      update: { $set: document },
      upsert: true,
    },
  }));
  const result = await Medicine.bulkWrite(operations, { ordered: false });
  await Medicine.deleteMany({
    source: { $in: [SOURCE, LEGACY_SOURCE] },
    normalizedName: { $nin: documents.map((document) => document.normalizedName) },
  });
  return { count: documents.length, inserted: result.upsertedCount || 0, updated: result.modifiedCount || 0, syncedAt };
}

module.exports = { parseWhoCatalogHtml, syncMedicineCatalog };
