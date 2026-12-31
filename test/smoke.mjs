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
  cardRoot?.querySelector('[data-index="10"] .family-device-state')?.textContent.trim() === 'Unavailable'
    && cardRoot?.querySelector('[data-index="10"] .family-device-disc.unavailable ha-icon')?.icon === 'mdi:alert-circle-outline'
    && !cardRoot?.querySelector('[data-index="10"] .family-device-value')
    && cardRoot?.querySelector('[data-index="10"]')?.getAttribute('aria-label')?.endsWith(': Unavailable'));
check('the card title stands in the shared header, whose disc lights up for an alert',
  cardRoot?.querySelector('.family-header h2')?.classList.contains('family-title')
    && cardRoot?.querySelector('.family-header .family-brand.on ha-icon')?.icon === 'mdi:current-ac'
    && Card.elementStyles.some((style) => /(^|[\s,}])\.family-title\s*\{[^}]*font-size/.test(style.cssText || '')));
check('tile columns keep the width that a reading needs', Card.elementStyles.some((style) => style.cssText?.includes('max(92px')));
check('entity unit is displayed', cardRoot?.querySelector('[data-index="2"] .family-device-value small')?.textContent === 'mA');
check('exact 4 A stays at level one', cardRoot?.querySelector('[data-index="11"]')?.getAttribute('data-meter-level') === '1');
check('exact 8 A stays at level two', cardRoot?.querySelector('[data-index="12"]')?.getAttribute('data-meter-level') === '2');
check('exact 12 A stays at level three', cardRoot?.querySelector('[data-index="13"]')?.getAttribute('data-meter-level') === '3');
check('dense card size accounts for rows', card.getCardSize() === 6);

const singleColumnCard = document.createElement('current-monitor-card');
singleColumnCard.setConfig({ columns: 1, tiles: tiles.slice(0, 2) });
check('single-column card size accounts for low tiles', singleColumnCard.getCardSize() === 4);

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
const convertedReading = () => convertedUnitCard.shadowRoot?.querySelector('.family-device-value')?.textContent.trim();
convertedUnitCard.hass = { states, locale: { language: 'en', number_format: 'decimal_comma' } };
await wait();
check('readings follow the Home Assistant number format',
  convertedReading() === '6,0A');
convertedUnitCard.hass = { states };
await wait();
check(
  'recognized unit overrides convert the displayed value',
  convertedReading() === '6.0A'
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
check('a note stands on a tile face, under the name of its circuit',
  modalRoot.querySelector('dialog')?.getAttribute('aria-label') === 'Kitchen'
    && modalRoot.querySelector('.family-dialog-body .family-surface.family-group > .note-body'));
check('the phase is the disc beside the note, in its IEC conductor colour',
  modalRoot.querySelector('.note > .family-device-disc.phase-l1[aria-label="Phase L1"] + .note-body'));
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
check('phase drilldown says how many circuits it opens and has dialog disclosure semantics',
  touchPhase.querySelector('.family-device-state')?.textContent === '1 circuit' &&
  touchPhase.title === 'Show all L1 circuits' &&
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

// One tile shape: the phase is the disc on the left; name, value, meter and note stand beside it.
const shapeCard = document.createElement('current-monitor-card');
const shape = {
  name: '', columns: 3, decimal_places: 2, unit: '',
  tiles: [
    { entity: 'sensor.first', phase: 'L1', aggregator: true },
    { entity: 'sensor.second', phase: 'L2', aggregator: true },
    { entity: 'sensor.third', name: 'Hall', note: 'Hall lights', current_transformer: 'CT3' },
    { entity: 'sensor.first', name: '25', phase: 'L1', current_transformer: '10', note: 'Carport charger', active: false },
    { entity: 'sensor.second', name: 'Attic', phase: 'Neutral', active: false },
  ],
};
shapeCard.setConfig(shape);
shapeCard.hass = { states: editor.hass.states };
document.body.append(shapeCard); await wait();
const shapeRoot = shapeCard.shadowRoot;
const words = (node) => node?.textContent.replace(/[\s\u00a0]+/g, ' ').trim();
const [firstPhase, , hall] = shapeRoot.querySelectorAll('.tile');
check('a card without a name has no header', !shapeRoot.querySelector('.family-header'));
check('three columns stand in the shared tile grid', shapeRoot.querySelector('.tiles').classList.contains('family-tile-grid'));
check('the phase is the disc at the start of its tile, in its conductor colour',
  words(firstPhase.querySelector('.family-device-layout').firstElementChild) === 'L1'
    && firstPhase.querySelector('.family-device-disc').classList.contains('phase-l1'));
check('a phase without a name shows its value, meter and number of circuits',
  words(firstPhase.querySelector('.family-device-text')) === '1.00A 1 circuit'
    && firstPhase.querySelectorAll('.family-device-text .segment').length === 4);
check('a tile without a phase has an icon in its disc and nothing at its end',
  hall.querySelector('.family-device-disc ha-icon')?.icon === 'mdi:current-ac' && hall.querySelectorAll('ha-icon').length === 1);
check('the note is a second line on the face of its tile',
  words(hall.querySelector('.family-device-text').lastElementChild) === 'Hall lights'
    && words(hall.parentElement.querySelector(':scope > .note-trigger')) === 'Hall lights'
    && hall.parentElement.classList.contains('family-device-face'));
check('a named transformer keeps its name', words(hall.querySelector('.family-device-name')) === 'Hall · CT3');
firstPhase.click(); await wait();
check('a circuit shows its name, transformer, value and note',
  words(shapeRoot.querySelector('dialog .tile')) === 'L1 25 · CT 10 1.00A Carport charger');
shapeRoot.querySelector('dialog .note-trigger').click(); await wait();
check('a note is titled like its tile and repeats only the phase',
  words(shapeRoot.querySelector('dialog h2')) === '25 · CT 10'
    && words(shapeRoot.querySelector('dialog .note')) === 'L1 Carport charger');
shapeRoot.querySelector('dialog .family-dialog-header [title="Close"]').click(); await wait();
shapeCard.hass = { states: { ...editor.hass.states, 'sensor.first': { state: 'unavailable', attributes: {} } } };
await wait();
check('a phase without a reading keeps its name beside the shared alert disc',
  words(firstPhase.querySelector('.family-device-name')) === 'L1'
    && firstPhase.querySelector('.family-device-layout').firstElementChild.classList.contains('unavailable')
    && !firstPhase.querySelector('.phase, .meter'));
shapeCard.hass = { states: editor.hass.states };
shapeCard.setConfig({ ...shape, columns: 4, tiles: [
  ...shape.tiles.slice(0, 3), { entity: 'sensor.second', name: 'Attic', phase: 'Neutral' },
] });
await wait();
check('another column count has a grid with that many columns',
  shapeRoot.querySelector('.tiles.columns')?.getAttribute('style')?.includes('--cmc-columns:4')
    && !shapeRoot.querySelector('.family-tile-grid'));
check('a phase too long for the disc stands before the name',
  words([...shapeRoot.querySelectorAll('.tile')].at(-1).querySelector('.family-device-name')) === 'Neutral · Attic');
shapeCard.setConfig({ ...shape, tiles: [
  { entity: 'sensor.second', name: 'Attic', phase: 'Neutral', note: 'Attic lights' },
  { entity: 'sensor.third', name: 'Hall', note: 'Hall lights' },
] });
await wait();
for (const [index, title, note] of [[0, 'Neutral · Attic', 'Attic lights'], [1, 'Hall', 'Hall lights']]) {
  shapeRoot.querySelectorAll('.note-trigger')[index].click(); await wait();
  check(`the note of a tile without a phase in its disc has the icon of that tile: ${title}`,
    words(shapeRoot.querySelector('dialog h2')) === title && words(shapeRoot.querySelector('dialog .note')) === note
      && shapeRoot.querySelector('dialog .note > .family-device-disc ha-icon')?.icon === 'mdi:current-ac');
  shapeRoot.querySelector('dialog .family-dialog-header [title="Close"]').click(); await wait();
}
shapeCard.remove();

const failed = checks.filter(([, passed]) => !passed);
console.log(failed.length ? `\n${failed.length} SMOKE TEST(S) FAILED` : '\nSMOKE TEST OK');
process.exit(failed.length ? 1 : 0);
