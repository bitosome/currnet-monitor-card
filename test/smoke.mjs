import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';

const win = new Window({ url: 'http://localhost/' });
for (const key of [
  'window', 'document', 'Document', 'DocumentFragment', 'customElements',
  'HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'ShadowRoot', 'Event',
  'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'CSSStyleSheet', 'getComputedStyle',
]) {
  try {
    globalThis[key] = win[key];
  } catch {
    // Some runtime globals may be read-only.
  }
}
globalThis.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);

const wait = (milliseconds = 40) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const checks = [];
const check = (name, condition) => {
  checks.push([name, Boolean(condition)]);
  console.log(`${condition ? 'PASS' : 'FAIL'}: ${name}`);
};

await import('../dist/current-monitor-card.js');

const Card = customElements.get('current-monitor-card');
const Editor = customElements.get('current-monitor-card-editor');
check('card element registers', Boolean(Card));
check('editor element registers', Boolean(Editor));
check(
  'card picker metadata registers once',
  window.customCards?.filter((entry) => entry.type === 'current-monitor-card').length === 1,
);

const stub = Card.getStubConfig();
check('stub contains three ordered tiles', stub.tiles?.length === 3 && stub.columns === 3);
check('getConfigElement returns the visual editor', (await Card.getConfigElement()).tagName === 'CURRENT-MONITOR-CARD-EDITOR');

const values = [-1, 0, 6000, 2, 6, 10, 14, 16, 17, 'unknown', 'unavailable', 4, 8, 12];
const tiles = Array.from({ length: 33 }, (_, index) => ({
  entity: `sensor.current_${index + 1}`,
  name: `Circuit ${index + 1}`,
}));
const states = Object.fromEntries(tiles.map((tile, index) => [
  tile.entity,
  {
    state: String(values[index % values.length]),
    attributes: {
      friendly_name: `Current ${index + 1}`,
      unit_of_measurement: index === 2 ? 'mA' : 'A',
      device_class: 'current',
    },
  },
]));

const card = document.createElement('current-monitor-card');
card.setConfig({
  type: 'custom:current-monitor-card',
  name: 'Electrical currents',
  columns: 11,
  decimal_places: 1,
  limits: { green: 4, yellow: 8, orange: 12, alert: 16 },
  tiles,
});
card.hass = { states };
document.body.appendChild(card);
await wait(80);

const cardRoot = card.shadowRoot;
const renderedTiles = cardRoot?.querySelectorAll('.tile') || [];
check('all 33 configured tiles render', renderedTiles.length === 33);
check('configured columns reach the CSS grid', cardRoot?.querySelector('.tiles')?.getAttribute('style')?.includes('--cmc-columns:11'));
check('6000 mA is compared as 6 A', cardRoot?.querySelector('[data-index="2"]')?.querySelectorAll('.segment.active').length === 2);
check('2 A activates one segment', cardRoot?.querySelector('[data-index="3"]')?.querySelectorAll('.segment.active').length === 1);
check('14 A activates all four segments', cardRoot?.querySelector('[data-index="6"]')?.querySelectorAll('.segment.active').length === 4);
check('16 A is steady red', !cardRoot?.querySelector('[data-index="7"]')?.classList.contains('alert'));
check('values above 16 A alert', cardRoot?.querySelector('[data-index="8"]')?.classList.contains('alert'));
check('alert state is included in the accessible name', cardRoot?.querySelector('[data-index="8"]')?.getAttribute('aria-label')?.includes('alert'));
check('unknown states use unavailable presentation', cardRoot?.querySelector('[data-index="9"]')?.classList.contains('unavailable'));
check('unavailable states use unavailable presentation', cardRoot?.querySelector('[data-index="10"]')?.classList.contains('unavailable'));
check('unavailable readings say Unavailable without a unit',
  cardRoot?.querySelector('[data-index="10"] .reading')?.textContent === 'Unavailable'
    && cardRoot?.querySelector('[data-index="10"] .reading')?.classList.contains('family-unavailable')
    && !cardRoot?.querySelector('[data-index="10"] .unit')
    && cardRoot?.querySelector('[data-index="10"]')?.getAttribute('aria-label')?.endsWith(': Unavailable'));
check('the card title uses the shared family title',
  cardRoot?.querySelector('h2')?.classList.contains('family-title')
    && Card.elementStyles.some((style) => /(^|[\s,}])\.family-title\s*\{[^}]*font-size/.test(style.cssText || '')));
check('tile columns keep a 44px touch target minimum', Card.elementStyles.some((style) => style.cssText?.includes('max(44px')));
check('entity unit is displayed', cardRoot?.querySelector('[data-index="2"] .unit')?.textContent === 'mA');
check('exact 4 A stays at level one', cardRoot?.querySelector('[data-index="11"]')?.getAttribute('data-meter-level') === '1');
check('exact 8 A stays at level two', cardRoot?.querySelector('[data-index="12"]')?.getAttribute('data-meter-level') === '2');
check('exact 12 A stays at level three', cardRoot?.querySelector('[data-index="13"]')?.getAttribute('data-meter-level') === '3');
check('dense card size accounts for rows', card.getCardSize() === 4);

const singleColumnCard = document.createElement('current-monitor-card');
singleColumnCard.setConfig({ columns: 1, tiles: tiles.slice(0, 2) });
check('single-column card size accounts for square tiles', singleColumnCard.getCardSize() === 16);

// The meter copies the owner's physical monitor. Its look and its levels are not part of a redesign.
const plain = (text) => text.replace(/\/\*[^]*?\*\//g, '').replace(/\s+/g, ' ').trim();
const meterStyles = readFileSync(new URL('./meter.css', import.meta.url), 'utf8');
const rules = (text, scope = '') => {
  const list = [];
  for (let start = 0, open; (open = text.indexOf('{', start)) > 0;) {
    let end = open + 1;
    for (let depth = 1; depth; end += 1) depth += { '{': 1, '}': -1 }[text[end]] || 0;
    const head = text.slice(start, open).trim();
    const body = text.slice(open + 1, end - 1).trim();
    list.push(...(head.startsWith('@') ? rules(body, `${head} `) : [`${scope}${head} { ${body} }`]));
    start = end;
  }
  return list;
};
const meterRules = (text) => rules(plain(text)).filter((rule) => /\.(meter|segment)(?![\w-])/.test(rule)).join('\n');
const cardStyles = Card.elementStyles.map((style) => style.cssText || '').join('\n');
check('the meter is drawn as on the physical monitor, with no other rule for it', meterRules(cardStyles) === meterRules(meterStyles));
check('the meter keeps its dark lamps and its place in the middle of the left edge of a square tile',
  plain(cardStyles).includes('--cmc-inactive-segment: var(--disabled-text-color, var(--secondary-text-color));')
    && [
      ['.face {', 'aspect-ratio: 1;'],
      ['.tile {', 'inset: 0;'],
      ['.tile {', 'container-type: inline-size;'],
      ['.tile {', 'var(--tile-padding)) var(--tile-padding) 0;'],
      ['.tile-main {', 'position: absolute; inset: 0;'],
    ].every(([start, text]) => rules(plain(cardStyles)).some((rule) => rule.startsWith(start) && rule.includes(text))));
// The owner wants square tiles with the number in the middle: no other rule may move, size or pad these boxes.
const placement = /^(position|display|inset|top|right|bottom|left|width|height|(min|max)-(width|height)|aspect-ratio|box-sizing|margin|padding|border|grid|align|justify|place|flex|order|gap|column-gap|row-gap|transform|translate|scale|rotate|zoom|float|text-align|vertical-align|white-space|line-height|container)/;
const placementRules = (text) => rules(plain(text))
  .filter((rule) => /\.(face|tile|tile-main|tile-text|reading-anchor|reading|unit)(?![\w-])/.test(rule.slice(0, rule.lastIndexOf('{'))))
  .map((rule) => {
    const open = rule.lastIndexOf('{');
    const kept = rule.slice(open + 1, -1).split(';').map((item) => item.trim()).filter((item) => placement.test(item));
    return kept.length ? `${rule.slice(0, open)}{ ${kept.join('; ')}; }` : '';
  })
  .filter(Boolean).join('\n');
check('every tile is a square with the number in its middle, and no other rule moves it',
  placementRules(cardStyles) === placementRules(readFileSync(new URL('./centre.css', import.meta.url), 'utf8')));
const meterCard = document.createElement('current-monitor-card');
const meterLevels = [
  ['unavailable', 0], [-0.1, 0], [0, 1], [4, 1], [4.01, 2], [8, 2], [8.01, 3], [12, 3], [12.01, 4], [16, 4], [16.01, 4],
];
meterCard.setConfig({
  limits: { green: 4, yellow: 8, orange: 12, alert: 16 },
  tiles: meterLevels.map((_, index) => ({ entity: `sensor.meter_${index}`, phase: 'L1', note: index % 2 ? 'Sockets' : '' })),
});
meterCard.hass = { states: Object.fromEntries(meterLevels.map(([state], index) => [
  `sensor.meter_${index}`, { state: String(state), attributes: { unit_of_measurement: 'A' } },
])) };
document.body.append(meterCard);
await wait();
const meters = [...meterCard.shadowRoot.querySelectorAll('.tile')].map((tile) => [...tile.querySelectorAll('.meter > .segment')]);
check('every tile has the four lamps in a column, red at the top and green at the bottom',
  meters.length === meterLevels.length && meters.every((lamps) =>
    lamps.map((lamp) => ['red', 'orange', 'yellow', 'green'].find((color) => lamp.classList.contains(color))).join() === 'red,orange,yellow,green'));
check('the lamps light up from the bottom at the configured limits',
  meters.every((lamps, index) => lamps.map((lamp) => Number(lamp.classList.contains('active'))).join('')
    === '1'.repeat(meterLevels[index][1]).padStart(4, '0')));
check('only a value above the alert limit has the alert face',
  [...meterCard.shadowRoot.querySelectorAll('.face')].map((face) => Number(face.classList.contains('on'))).join('') === '00000000001');
meterCard.remove();

const moreInfoEntities = [];
card.addEventListener('hass-more-info', (event) => {
  moreInfoEntities.push(event.detail.entityId);
});
cardRoot?.querySelector('[data-index="3"]')?.dispatchEvent(new win.MouseEvent('click', { bubbles: true, composed: true }));
check('tile tap opens the matching more-info entity', moreInfoEntities.at(-1) === 'sensor.current_4');

const holdTile = cardRoot?.querySelector('[data-index="4"]');
holdTile?.dispatchEvent(new win.Event('pointerdown', { bubbles: true, composed: true }));
await wait(540);
holdTile?.dispatchEvent(new win.Event('pointerup', { bubbles: true, composed: true }));
holdTile?.dispatchEvent(new win.MouseEvent('click', { bubbles: true, composed: true }));
check(
  'tile hold opens more-info once',
  moreInfoEntities.filter((entityId) => entityId === 'sensor.current_5').length === 1,
);

const convertedUnitCard = document.createElement('current-monitor-card');
convertedUnitCard.setConfig({
  decimal_places: 1,
  tiles: [{ entity: 'sensor.current_3', name: 'Converted', unit: 'A' }],
});
convertedUnitCard.hass = { states };
document.body.appendChild(convertedUnitCard);
await wait();
convertedUnitCard.hass = { states, locale: { language: 'en', number_format: 'decimal_comma' } };
await wait();
check('readings follow the Home Assistant number format',
  convertedUnitCard.shadowRoot?.querySelector('.reading')?.textContent === '6,0');
convertedUnitCard.hass = { states };
await wait();
check(
  'recognized unit overrides convert the displayed value',
  convertedUnitCard.shadowRoot?.querySelector('.reading')?.textContent === '6.0'
    && convertedUnitCard.shadowRoot?.querySelector('.unit')?.textContent === 'A'
    && convertedUnitCard.shadowRoot?.querySelector('.tile')?.getAttribute('data-meter-level') === '2',
);

const invalidCard = document.createElement('current-monitor-card');
invalidCard.setConfig({
  tiles: [{ entity: 'sensor.current_1' }],
  limits: { green: 8, yellow: 4, orange: 12, alert: 16 },
});
invalidCard.hass = { states };
document.body.appendChild(invalidCard);
await wait();
const configurationNotice = invalidCard.shadowRoot?.querySelector('.configuration-error');
check('invalid limit order renders a shared error notice',
  configurationNotice?.classList.contains('family-notice') && configurationNotice.dataset.tone === 'error'
    && configurationNotice.getAttribute('role') === 'alert'
    && configurationNotice.querySelector('.family-notice-icon')?.icon === 'mdi:alert-circle-outline');

const emptyCard = document.createElement('current-monitor-card');
emptyCard.setConfig({ tiles: [] });
emptyCard.hass = { states };
document.body.appendChild(emptyCard);
await wait();
const emptyNotice = emptyCard.shadowRoot?.querySelector('.empty-state');
check('an empty card explains setup with a shared status notice',
  emptyNotice?.classList.contains('family-notice') && emptyNotice.getAttribute('role') === 'status'
    && emptyNotice.textContent.includes('Add at least one current sensor'));
emptyCard.remove();

let tooManyRejected = false;
try {
  const oversized = document.createElement('current-monitor-card');
  oversized.setConfig({ tiles: Array.from({ length: 49 }, () => ({})) });
} catch {
  tooManyRejected = true;
}
check('more than 48 tiles is rejected', tooManyRejected);

const sourceConfig = {
  type: 'custom:current-monitor-card',
  columns: 2,
  tiles: [
    { entity: 'sensor.first', name: 'First' },
    { entity: 'sensor.second', name: 'Second' },
    { entity: 'sensor.third', name: 'Third' },
  ],
};
const editor = document.createElement('current-monitor-card-editor');
editor.setConfig(sourceConfig);
editor.hass = {
  states: {
    'sensor.first': { state: '1', attributes: { friendly_name: 'First current' } },
    'sensor.second': { state: '2', attributes: { friendly_name: 'Second current' } },
    'sensor.third': { state: '3', attributes: { friendly_name: 'Third current' } },
  },
};
const emittedConfigs = [];
editor.addEventListener('config-changed', (event) => emittedConfigs.push(event.detail.config));
document.body.appendChild(editor);
await wait(80);

const editorColumnsInput = editor.shadowRoot?.querySelector('input[type="number"]');
if (editorColumnsInput) {
  editorColumnsInput.value = '5';
  editorColumnsInput.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
}
await wait();
check('editor layout values update live', emittedConfigs.at(-1)?.columns === 5);

editor.shadowRoot?.querySelector('[data-action="move-down"][data-index="0"]')?.click();
await wait();
check('editor arrow buttons reorder tiles', emittedConfigs.at(-1)?.tiles?.[0]?.name === 'Second');
check(
  'editor preserves focus on the moved tile',
  editor.shadowRoot?.activeElement?.getAttribute('data-action') === 'move-down'
    && editor.shadowRoot?.activeElement?.getAttribute('data-index') === '1',
);
editor.shadowRoot?.activeElement?.click();
await wait();
check('repeated keyboard reorder keeps moving the same tile', emittedConfigs.at(-1)?.tiles?.[2]?.name === 'First');
check('editor changes do not mutate the supplied config', sourceConfig.tiles[0].name === 'First');

editor.shadowRoot?.querySelector('[data-action="add-tile"]')?.click();
await wait();
check('editor can add tiles', emittedConfigs.at(-1)?.tiles?.length === 4);

const firstEntityForm = editor.shadowRoot?.querySelector('ha-form');
firstEntityForm?.dispatchEvent(new win.CustomEvent('value-changed', {
  detail: { value: { entity: 'sensor.replacement' } },
  bubbles: true,
  composed: true,
}));
await wait();
check('entity selector updates the selected tile', emittedConfigs.at(-1)?.tiles?.[0]?.entity === 'sensor.replacement');

editor.shadowRoot?.querySelector('[data-action="remove"][data-index="3"]')?.click();
await wait();
check('editor can remove tiles', emittedConfigs.at(-1)?.tiles?.length === 3);

const maxEditor = document.createElement('current-monitor-card-editor');
maxEditor.setConfig({ tiles: Array.from({ length: 48 }, (_, index) => ({ name: `Tile ${index + 1}` })) });
document.body.appendChild(maxEditor);
await wait(80);
check('add button is disabled at 48 tiles', maxEditor.shadowRoot?.querySelector('[data-action="add-tile"]')?.disabled === true);

// Native top-layer dialogs do not change HA's global page scroll state.
const modalCard = document.createElement('current-monitor-card');
modalCard.setConfig({ columns: 3, tiles: [
  { entity: 'sensor.first', name: 'Phase L1', phase: 'L1', aggregator: true },
  { entity: 'sensor.second', name: 'Kitchen', phase: 'L1', note: 'Kitchen circuit documentation', active: false },
] });
modalCard.hass = { states: editor.hass.states };
document.body.appendChild(modalCard);
await wait();
const modalRoot = modalCard.shadowRoot;
const phaseTrigger = modalRoot.querySelector('.tile');
phaseTrigger.focus();
document.body.style.overflow = 'clip';
phaseTrigger.click();
await wait();
let phaseDialog = modalRoot.querySelector('dialog');
check('phase aggregator opens a native modal with an accessible MDI X',
  phaseDialog?.open && phaseDialog.getAttribute('aria-label') === 'Phase L1 · 1 circuit' &&
  phaseDialog.querySelector('[aria-label="Close Phase L1 · 1 circuit"] ha-icon')?.icon === 'mdi:close');
check('native dialog leaves Home Assistant scroll styles untouched', document.body.style.overflow === 'clip');
check('phase dialog initial focus belongs to its heading', phaseDialog.contains(modalRoot.activeElement));
const noteTrigger = phaseDialog.querySelector('.note-trigger');
check('circuit notes have a separate keyboard reachable button',
  noteTrigger?.localName === 'button' && !noteTrigger.closest('.tile'));
noteTrigger.focus();
noteTrigger.click();
await wait();
check('a phase note replaces the top layer instead of stacking competing dialogs',
  modalRoot.querySelectorAll('dialog').length === 1 && modalRoot.querySelector('dialog')?.open &&
  modalRoot.querySelector('.note-body')?.textContent.includes('Kitchen circuit documentation'));
check('a named circuit gives its note page its name',
  modalRoot.querySelector('dialog')?.getAttribute('aria-label') === 'Kitchen');
check('the note phase chip keeps its IEC conductor colour hook',
  modalRoot.querySelector('.note-badges .family-chip')?.classList.contains('phase-l1'));
modalRoot.querySelector('[aria-label="Back"]').click();
await wait();
check('Back from a note returns to the phase list',
  modalRoot.querySelector('.agg-panel')?.open && !modalRoot.querySelector('.note-panel'));
phaseDialog = modalRoot.querySelector('dialog');
modalCard.hass = { states: { ...editor.hass.states, 'sensor.second': { state: '3.5', attributes: { unit_of_measurement: 'A' } } } };
await wait();
check('phase telemetry updates keep the same open native dialog',
  modalRoot.querySelector('dialog') === phaseDialog && phaseDialog.open && phaseDialog.textContent.includes('3.5'));
phaseDialog.dispatchEvent(new win.Event('cancel', { cancelable: true }));
await wait();
check('Escape dismisses the phase modal and returns to the original tile',
  !modalRoot.querySelector('dialog') && modalRoot.activeElement === phaseTrigger);
phaseTrigger.click();
await wait();
let moreInfoWhileModalOpen = true;
modalCard.addEventListener('hass-more-info', () => { moreInfoWhileModalOpen = !!modalRoot.querySelector('dialog')?.open; });
modalRoot.querySelector('.agg-panel .tile').click();
await wait();
check('entity more-info releases custom modal ownership first', !moreInfoWhileModalOpen && !modalRoot.querySelector('dialog'));
phaseTrigger.click();
await wait();
modalRoot.querySelector('.note-trigger').click();
await wait();
modalRoot.querySelector('dialog').dispatchEvent(new win.Event('cancel', { cancelable: true }));
await wait();
check('Escape from a child note closes the whole flow', !modalRoot.querySelector('dialog'));
phaseTrigger.click();
await wait();
const removedDialog = modalRoot.querySelector('dialog');
modalCard.remove();
check('removing an open card releases its top-layer modal without changing scroll styles',
  !removedDialog.open && document.body.style.overflow === 'clip');
document.body.style.overflow = '';

// Touch taps do not necessarily focus their button before opening a modal.
const touchCard = document.createElement('current-monitor-card');
touchCard.setConfig({ columns: 2, tiles: [
  { entity: 'sensor.first', name: 'Phase', phase: 'L1', aggregator: true },
  { entity: 'sensor.second', name: 'Kitchen', phase: 'L1', note: 'Read-only circuit notes' },
] });
touchCard.hass = { states: editor.hass.states };
document.body.append(touchCard); await wait();
const touchRoot = touchCard.shadowRoot;
const unrelated = document.createElement('button'); document.body.append(unrelated); unrelated.focus();
const touchPhase = touchRoot.querySelector('.is-aggregator');
check('phase drilldown uses the common details icon and dialog disclosure semantics',
  touchPhase.querySelector('.agg-indicator ha-icon')?.icon === 'mdi:information-outline' &&
  touchPhase.getAttribute('aria-haspopup') === 'dialog');
touchPhase.click(); await wait();
touchRoot.querySelector('dialog .family-dialog-header [title="Close"]').click(); await wait();
check('a non-focusing touch phase launch restores its actual opener', touchRoot.activeElement === touchPhase);
unrelated.focus();
const touchNote = touchRoot.querySelector('.note-trigger'); touchNote.click(); await wait();
check('a direct note has dialog semantics without pretending to be a configuration tab',
  touchNote.getAttribute('aria-haspopup') === 'dialog' &&
  !touchRoot.querySelector('dialog [aria-label="Back"]') && !touchRoot.querySelector('[role="tab"]'));
touchRoot.querySelector('dialog .family-dialog-header [title="Close"]').click(); await wait();
check('a non-focusing touch note launch restores its actual opener', touchRoot.activeElement === touchNote);
touchCard.remove(); unrelated.remove();

const breakerCard = document.createElement('current-monitor-card');
breakerCard.setConfig({ tiles: [
  { entity: 'sensor.first', name: '💡14', phase: 'L1', current_transformer: '7', note: 'Terrace\n\n WC2 \nSauna' },
  { entity: 'sensor.first', name: '15', current_transformer: 'CT1', note: 'Bath' },
  { entity: 'sensor.first', name: '16', current_transformer: '≈' },
] });
breakerCard.hass = { states: editor.hass.states };
document.body.append(breakerCard); await wait();
const breakerRoot = breakerCard.shadowRoot;
const words = (element) => element?.textContent.replace(/\s+/g, ' ').trim();
check('a bare transformer number says what it is, and other text stays as configured',
  [...breakerRoot.querySelectorAll('.meta-ct')].map(words).join('|') === 'CT 7|CT1|≈');
check('the lines of a note are a list on its tile',
  words(breakerRoot.querySelector('.note-trigger')) === 'Terrace, WC2, Sauna');
check('a reading and its note share one face as two separate buttons',
  [...breakerRoot.querySelectorAll('.face')].map((face) => [...face.children].map((child) => child.className.split(' ')[0]).join('+')).join('|')
    === 'tile+note-trigger|tile+note-trigger|tile');
breakerRoot.querySelectorAll('.note-trigger')[0].click(); await wait();
check('a circuit with only a number has a readable note title, and the note keeps its lines',
  breakerRoot.querySelector('dialog')?.getAttribute('aria-label') === 'Circuit 💡14'
    && breakerRoot.querySelector('.note-body')?.textContent === 'Terrace\n\n WC2 \nSauna');
check('the note page shows the phase and the transformer once each',
  [...breakerRoot.querySelectorAll('.note-badges .family-chip-text')].map(words).join('|') === 'L1|CT 7');
breakerCard.setConfig({ columns: 3, tiles: [
  { entity: 'sensor.first', phase: 'L1' }, { entity: 'sensor.first', name: 'Sauna' }, { entity: 'sensor.first', note: 'Hood,\nLED;\n- Hob\nOven' },
  { entity: 'sensor.first', unit: 'mA' },
] });
await wait();
check('a tile has only the lines that it needs, because its number stands in its middle anyway',
  [...breakerRoot.querySelectorAll('.tiles:not(dialog *) .tile')].map((tile) => `${tile.querySelectorAll('.tile-head').length}${tile.querySelectorAll('.meta-name').length}`).join() === '10,01,00,00');
check('a note keeps the punctuation of its own lines',
  words(breakerRoot.querySelector('.note-trigger')) === 'Hood, LED; Hob, Oven');
check('a long reading gets its size from its own length and that of its unit',
  [...breakerRoot.querySelectorAll('.tiles:not(dialog *) .reading-anchor')].every((anchor) =>
    anchor.getAttribute('style') === `--length:${words(anchor.querySelector('.reading')).length};--unit-length:${words(anchor.querySelector('.unit')).length}`));
breakerCard.remove();

const failed = checks.filter(([, passed]) => !passed);
console.log(failed.length ? `\n${failed.length} SMOKE TEST(S) FAILED` : '\nSMOKE TEST OK');
process.exit(failed.length ? 1 : 0);
