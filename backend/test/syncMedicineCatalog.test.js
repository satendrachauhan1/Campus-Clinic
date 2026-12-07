const test = require('node:test');
const assert = require('node:assert/strict');
const { parseWhoCatalogHtml } = require('../src/utils/syncMedicineCatalog');

test('parses medicine details and decodes HTML entities from the WHO catalogue', () => {
  const html = `
    <input class="expand-toggle" id="toggle-315" type="checkbox">
    <h5 class="medicine-name" title="Abacavir"><span>Abacavir</span></h5>
    <div class="section-name">Antiretrovirals &gt; Nucleoside/Nucleotide reverse transcriptase inhibitors</div>
    <div class="formulations"><ul><li>Oral &gt; Solid: 300 mg tablet</li></ul></div>
    <span class="indication-text">HIV &amp; other infections</span>
    <input class="expand-toggle" id="toggle-316" type="checkbox">
    <h5 class="medicine-name" title="Acetic acid"><span>Acetic acid</span></h5>
    <div class="section-name">Ear, nose and throat medicines</div>
  `;

  assert.deepEqual(parseWhoCatalogHtml(html), [
    {
      name: 'Abacavir',
      section: 'Antiretrovirals > Nucleoside/Nucleotide reverse transcriptase inhibitors',
      indications: 'HIV & other infections',
      dosageForms: 'Oral > Solid: 300 mg tablet',
      url: 'https://list.essentialmeds.org/medicines/315',
    },
    {
      name: 'Acetic acid',
      section: 'Ear, nose and throat medicines',
      indications: '',
      dosageForms: '',
      url: 'https://list.essentialmeds.org/medicines/316',
    },
  ]);
});

test('ignores catalogue entries without a medicine name', () => {
  const html = '<input class="expand-toggle" id="toggle-1"><div class="section-name">Other</div>';

  assert.deepEqual(parseWhoCatalogHtml(html), []);
});
