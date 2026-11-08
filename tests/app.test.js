import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountApp } from '../src/app.js';

// Public UI acceptance tests, written from CONTRACT.md and the HTML contract.
// JSDOM never runs page scripts, fetches resources, or loads a remote document.
const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const encoder = new TextEncoder();
const clone = (value) => JSON.parse(JSON.stringify(value));
const settle = async () => {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await Promise.resolve();
};

function makeReaderHarness(window) {
  const sources = new WeakMap();
  const requests = [];
  class TestFileReader extends window.EventTarget {
    static EMPTY = 0;
    static LOADING = 1;
    static DONE = 2;
    constructor() {
      super();
      this.readyState = 0;
      this.result = null;
      this.error = null;
      this.aborted = false;
    }
    emit(type) {
      const event = new window.Event(type);
      this[`on${type}`]?.call(this, event);
      this.dispatchEvent(event);
    }
    read(blob, asText) {
      const source = sources.get(blob);
      assert.ok(source, 'the application reads the selected File');
      this.readyState = 1;
      const request = {
        reader: this,
        source,
        finish: () => {
          if (this.aborted || this.readyState !== 1) return;
          const bytes = source.bytes.slice();
          this.result = asText
            ? new TextDecoder().decode(bytes)
            : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
          this.readyState = 2;
          this.emit('load');
          this.emit('loadend');
        },
      };
      requests.push(request);
      if (!source.slow) queueMicrotask(request.finish);
    }
    readAsArrayBuffer(blob) { this.read(blob, false); }
    readAsText(blob) { this.read(blob, true); }
    abort() {
      this.aborted = true;
      this.readyState = 2;
      this.result = null;
      this.emit('abort');
      this.emit('loadend');
    }
  }
  window.FileReader = TestFileReader;
  window.TextDecoder = TextDecoder;
  window.TextEncoder = TextEncoder;
  return {
    requests,
    file(bytesOrText, { name = 'plano.json', slow = false } = {}) {
      const bytes = typeof bytesOrText === 'string' ? encoder.encode(bytesOrText) : bytesOrText;
      const file = new window.File([bytes], name, { type: 'application/json' });
      sources.set(file, { bytes, slow });
      return file;
    },
  };
}

function setup(t) {
  const dom = new JSDOM(markup, { url: 'https://horta.invalid/' });
  const { window } = dom;
  const document = window.document;
  const files = makeReaderHarness(window);
  const downloads = [];
  let storageWrites = 0;
  window.Storage.prototype.setItem = () => { storageWrites += 1; };
  window.Storage.prototype.removeItem = () => { storageWrites += 1; };
  window.Storage.prototype.clear = () => { storageWrites += 1; };
  for (const method of ['confirm', 'alert', 'prompt']) {
    window[method] = () => { throw new Error(`Native ${method} is not an inline UI control`); };
  }
  const app = mountApp(document, { download: (entry) => downloads.push(entry) });
  assert.equal(typeof app?.destroy, 'function', 'mountApp returns a destroy method');
  t.after(() => { app.destroy(); window.close(); });
  const byId = (id) => {
    const node = document.getElementById(id);
    assert.ok(node, `HTML contract contains #${id}`);
    return node;
  };
  const click = (id) => byId(id).click();
  const set = (id, value) => {
    const node = byId(id);
    node.value = value;
    node.dispatchEvent(new window.Event('input', { bubbles: true }));
    node.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const submit = (id) => byId(id).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  const saved = () => {
    click('download-json');
    const entry = downloads.at(-1);
    assert.equal(typeof entry?.text, 'string', 'the injected download receives text');
    assert.match(entry.name, /\.json$/i);
    assert.match(entry.type, /^application\/json(?:;|$)/i);
    return JSON.parse(entry.text);
  };
  const select = (id, area = 'bed-list') => {
    const node = byId(area).querySelector(`[data-bed-id="${id}"]`);
    assert.ok(node, `#${area} exposes bed ${id}`);
    node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    return node;
  };
  const importFile = async (file) => {
    Object.defineProperty(byId('import-file'), 'files', { configurable: true, value: [file] });
    byId('import-file').dispatchEvent(new window.Event('change', { bubbles: true }));
    await settle();
  };
  return {
    window, document, files, app, downloads, byId, click, set, submit, saved, select, importFile,
    storageWrites: () => storageWrites,
  };
}

function assertNotice(ui) {
  assert.ok(ui.byId('notice').textContent.trim(), 'the user receives an inline explanation');
}

function assertBedError(ui) {
  assert.equal(ui.byId('bed-error').hidden, false, 'invalid bed values expose an inline error');
  assert.ok(ui.byId('bed-error').textContent.trim());
}

function importPlan(base, name) {
  const plan = clone(base);
  plan.name = name;
  return plan;
}

function assertSafeSvgAttributes(svg) {
  assert.equal(svg.documentElement.namespaceURI, 'http://www.w3.org/2000/svg');
  for (const node of svg.querySelectorAll('*')) {
    for (const attribute of node.attributes) {
      assert.doesNotMatch(attribute.name, /^on/i);
      // Only this exact XML namespace declaration is an identifier, not a URL
      // that loads a resource. No other namespace, href, or URL is exempted.
      if (attribute.name === 'xmlns' && attribute.value === 'http://www.w3.org/2000/svg') {
        assert.equal(node.namespaceURI, 'http://www.w3.org/2000/svg');
        assert.equal(attribute.namespaceURI, 'http://www.w3.org/2000/xmlns/');
        continue;
      }
      assert.equal(attribute.namespaceURI, null, 'other namespaced attributes are forbidden');
      assert.doesNotMatch(attribute.name, /^(?:xmlns(?::|$)|xlink:|href$)/i);
      assert.doesNotMatch(attribute.value, /(?:javascript:|https?:|data:)/i);
    }
  }
}

test('initial fictional example has three equivalent selectable beds and no implicit autosave', (t) => {
  const ui = setup(t);
  const plan = ui.saved();
  assert.equal(plan.version, 1);
  assert.equal(plan.beds.length, 3);
  assert.match(ui.document.body.textContent, /fict[ií]ci/i);
  assert.equal(ui.byId('plan-heading').textContent.trim(), plan.name);
  for (const bed of plan.beds) {
    ui.select(bed.id);
    assert.equal(ui.byId('bed-label').value, bed.label);
    ui.select(bed.id, 'plan-canvas');
    assert.equal(ui.byId('bed-crop').value, bed.crop);
  }
  assert.equal(ui.storageWrites(), 0);
});

test('invalid parsing and overlapping beds preserve the committed drawing and document atomically', (t) => {
  const ui = setup(t);
  const before = ui.saved();
  ui.select(before.beds[1].id);
  const drawing = ui.byId('plan-canvas').innerHTML;
  ui.set('bed-width', '1e3');
  ui.submit('bed-form');
  assertBedError(ui);
  assert.equal(ui.byId('bed-width').value, '1e3', 'the rejected draft remains editable');
  assert.deepEqual(ui.saved(), before);
  assert.equal(ui.byId('plan-canvas').innerHTML, drawing);
  ui.click('cancel-bed');
  ui.set('bed-x', String(before.beds[0].xMm / 10));
  ui.set('bed-y', String(before.beds[0].yMm / 10));
  ui.submit('bed-form');
  assertBedError(ui);
  assert.deepEqual(ui.saved(), before);
  assert.equal(ui.byId('plan-canvas').innerHTML, drawing);
});

test('selection and New preserve a dirty bed until explicit apply or discard', (t) => {
  const ui = setup(t);
  const before = ui.saved();
  ui.select(before.beds[0].id);
  const draft = 'Nome em edição';
  ui.set('bed-label', draft);
  assert.ok(ui.byId('draft-status').textContent.trim());
  ui.select(before.beds[1].id);
  assert.equal(ui.byId('bed-label').value, draft);
  assertNotice(ui);
  ui.click('new-bed');
  assert.equal(ui.byId('bed-label').value, draft);
  assert.deepEqual(ui.saved(), before);
  ui.submit('bed-form');
  const applied = ui.saved();
  assert.equal(applied.beds[0].label, draft);
  assert.deepEqual(applied.beds.slice(1), before.beds.slice(1));
  ui.select(before.beds[1].id);
  assert.equal(ui.byId('bed-label').value, before.beds[1].label);
  ui.set('bed-label', 'Descartar explicitamente');
  ui.click('cancel-bed');
  assert.equal(ui.byId('bed-label').value, before.beds[1].label);
  assert.deepEqual(ui.saved(), applied);
  ui.click('new-bed');
  ui.set('bed-label', 'Novo ainda não aplicado');
  ui.select(before.beds[0].id);
  assert.equal(ui.byId('bed-label').value, 'Novo ainda não aplicado');
  assert.deepEqual(ui.saved(), applied);
  ui.click('cancel-bed');
  assert.deepEqual(ui.saved(), applied);
});

test('applying the site preserves both drafts and invalid site changes are atomic', (t) => {
  const ui = setup(t);
  const before = ui.saved();
  ui.select(before.beds[0].id);
  ui.set('bed-label', 'Canteiro pendente');
  ui.set('plan-name', 'Terreno renomeado');
  ui.submit('site-form');
  assert.deepEqual(ui.saved(), before);
  assert.equal(ui.byId('bed-label').value, 'Canteiro pendente');
  assert.equal(ui.byId('plan-name').value, 'Terreno renomeado');
  assertNotice(ui);
  ui.click('cancel-bed');
  assert.equal(ui.byId('plan-name').value, 'Terreno renomeado', 'discarding a bed does not discard the site form');
  ui.submit('site-form');
  const renamed = ui.saved();
  assert.equal(renamed.name, 'Terreno renomeado');
  assert.deepEqual(renamed.beds, before.beds);
  const drawing = ui.byId('plan-canvas').innerHTML;
  ui.set('site-width', '1');
  ui.submit('site-form');
  assert.equal(ui.byId('site-error').hidden, false);
  assert.ok(ui.byId('site-error').textContent.trim());
  assert.equal(ui.byId('site-width').value, '1');
  assert.deepEqual(ui.saved(), renamed);
  assert.equal(ui.byId('plan-canvas').innerHTML, drawing);
});

test('deletion requires inline confirmation, cancellation preserves state, and undo/redo restore it', (t) => {
  const ui = setup(t);
  const before = ui.saved();
  const id = before.beds[0].id;
  ui.select(id);
  ui.click('delete-bed');
  assert.equal(ui.byId('replace-panel').hidden, false);
  assert.match(ui.byId('replace-panel').textContent, /exclu|remov/i);
  assert.deepEqual(ui.saved(), before);
  ui.click('replace-cancel');
  assert.equal(ui.byId('replace-panel').hidden, true);
  assert.deepEqual(ui.saved(), before);
  ui.click('delete-bed');
  ui.click('replace-confirm');
  const deleted = ui.saved();
  assert.deepEqual(deleted.beds, before.beds.filter((bed) => bed.id !== id));
  ui.click('undo');
  assert.deepEqual(ui.saved(), before);
  ui.click('redo');
  assert.deepEqual(ui.saved(), deleted);
});

test('history keeps exactly the latest twenty committed changes and clears the redo branch', (t) => {
  const ui = setup(t);
  const first = ui.saved().beds[0];
  ui.select(first.id);
  for (let step = 1; step <= 23; step += 1) {
    ui.set('bed-label', `Revisão ${step}`);
    ui.submit('bed-form');
    assert.equal(ui.saved().beds[0].label, `Revisão ${step}`);
  }
  for (let step = 0; step < 20; step += 1) ui.click('undo');
  assert.equal(ui.saved().beds[0].label, 'Revisão 3');
  assert.equal(ui.byId('undo').disabled, true);
  ui.click('undo');
  assert.equal(ui.saved().beds[0].label, 'Revisão 3');
  for (let step = 0; step < 20; step += 1) ui.click('redo');
  assert.equal(ui.saved().beds[0].label, 'Revisão 23');
  assert.equal(ui.byId('redo').disabled, true);
  ui.click('undo');
  ui.select(first.id);
  ui.set('bed-label', 'Ramo novo');
  ui.submit('bed-form');
  assert.equal(ui.saved().beds[0].label, 'Ramo novo');
  assert.equal(ui.byId('redo').disabled, true);
  ui.click('redo');
  assert.equal(ui.saved().beds[0].label, 'Ramo novo');
});

test('all downloads export the saved revision, warn about the draft, and do not commit it', (t) => {
  const ui = setup(t);
  const before = ui.saved();
  ui.select(before.beds[0].id);
  const draft = 'DRAFT_UNCOMMITTED_987';
  ui.set('bed-label', draft);
  for (const [button, extension, mime] of [
    ['download-json', 'json', 'application/json'],
    ['download-svg', 'svg', 'image/svg+xml'],
    ['download-csv', 'csv', 'text/csv'],
  ]) {
    const count = ui.downloads.length;
    ui.click(button);
    assert.equal(ui.downloads.length, count + 1);
    const entry = ui.downloads.at(-1);
    assert.equal(typeof entry.text, 'string');
    assert.match(entry.name, new RegExp(`\\.${extension}$`, 'i'));
    assert.ok(entry.type.startsWith(mime));
    assert.equal(entry.text.includes(draft), false);
    assert.match(ui.byId('notice').textContent, /ediç|pend|rascunh|aplic/i);
    assert.equal(ui.byId('bed-label').value, draft);
  }
  assert.deepEqual(ui.saved(), before);
  assert.equal(ui.storageWrites(), 0);
});

test('import is a preview with separate confirmation and cancellation', async (t) => {
  const ui = setup(t);
  const before = ui.saved();
  const replacement = importPlan(before, 'Importação demonstrativa');
  const drawing = ui.byId('plan-canvas').innerHTML;
  await ui.importFile(ui.files.file(JSON.stringify(replacement)));
  assert.equal(ui.byId('replace-panel').hidden, false);
  assert.ok(ui.byId('replace-description').textContent.includes(replacement.name));
  assert.deepEqual(ui.saved(), before);
  assert.equal(ui.byId('plan-canvas').innerHTML, drawing);
  ui.click('replace-cancel');
  assert.equal(ui.byId('replace-panel').hidden, true);
  assert.deepEqual(ui.saved(), before);
  await ui.importFile(ui.files.file(JSON.stringify(replacement)));
  ui.click('replace-confirm');
  assert.equal(ui.byId('replace-panel').hidden, true);
  assert.deepEqual(ui.saved(), replacement);
  assert.equal(ui.byId('plan-heading').textContent.trim(), replacement.name);
  ui.click('undo');
  assert.deepEqual(ui.saved(), before);
  ui.click('redo');
  assert.deepEqual(ui.saved(), replacement);
});

test('import rejects BOM, invalid UTF-8, excessive bytes, duplicate keys, and trailing JSON without changing the plan', async (t) => {
  const ui = setup(t);
  const before = ui.saved();
  const valid = JSON.stringify(importPlan(before, 'UTF8_SENTINEL'));
  const [prefix, suffix] = valid.split('UTF8_SENTINEL');
  const malformed = new Uint8Array([...encoder.encode(prefix), 0xc0, 0xaf, ...encoder.encode(suffix)]);
  const invalidInputs = [
    new Uint8Array([0xef, 0xbb, 0xbf, ...encoder.encode(valid)]),
    malformed,
    valid + ' '.repeat(262145 - encoder.encode(valid).length),
    valid.replace('"version":1', '"version":1,"vers\\u0069on":1'),
    `${valid} true`,
  ];
  for (const bytes of invalidInputs) {
    await ui.importFile(ui.files.file(bytes));
    assert.equal(ui.byId('replace-panel').hidden, true, 'invalid input never leaves a confirmable replacement');
    assertNotice(ui);
    assert.deepEqual(ui.saved(), before);
  }
});

test('a newer file wins over a slow older read and invalid files cancel stale previews', async (t) => {
  const ui = setup(t);
  const before = ui.saved();
  const older = importPlan(before, 'Arquivo antigo lento');
  const newer = importPlan(before, 'Arquivo mais recente');
  await ui.importFile(ui.files.file(JSON.stringify(older), { slow: true }));
  const oldRead = ui.files.requests.at(-1);
  assert.ok(oldRead, 'the first file is being read');
  await ui.importFile(ui.files.file(JSON.stringify(newer)));
  assert.equal(ui.byId('replace-panel').hidden, false);
  assert.ok(ui.byId('replace-description').textContent.includes(newer.name));
  oldRead.finish();
  await settle();
  assert.ok(ui.byId('replace-description').textContent.includes(newer.name));
  assert.deepEqual(ui.saved(), before);
  ui.click('replace-confirm');
  assert.deepEqual(ui.saved(), newer);
  await ui.importFile(ui.files.file(JSON.stringify(older)));
  assert.equal(ui.byId('replace-panel').hidden, false);
  await ui.importFile(ui.files.file('{invalid'));
  assert.equal(ui.byId('replace-panel').hidden, true);
  ui.click('replace-confirm');
  assert.deepEqual(ui.saved(), newer);
});

test('a file read started against an older revision cannot overwrite a newer committed edit', async (t) => {
  const ui = setup(t);
  const before = ui.saved();
  const replacement = importPlan(before, 'Importação de revisão antiga');
  await ui.importFile(ui.files.file(JSON.stringify(replacement), { slow: true }));
  const oldRead = ui.files.requests.at(-1);
  assert.ok(oldRead);
  ui.select(before.beds[0].id);
  ui.set('bed-label', 'Edição enquanto lê');
  ui.submit('bed-form');
  const changed = ui.saved();
  assert.equal(changed.beds[0].label, 'Edição enquanto lê');
  oldRead.finish();
  await settle();
  if (!ui.byId('replace-panel').hidden) ui.click('replace-confirm');
  assert.deepEqual(ui.saved(), changed);
  assertNotice(ui);
});

test('hostile but valid text remains text in DOM and SVG exports', async (t) => {
  const ui = setup(t);
  const plan = ui.saved();
  const payload = '<script>globalThis.HORTA_XSS=1</script><img src=x onerror="HORTA_XSS=2"> & "tag"';
  plan.name = '<svg onload="HORTA_XSS=3"> Plano & <teste>';
  plan.beds[0].label = '<img src=x onerror="HORTA_XSS=4">';
  plan.beds[0].crop = payload;
  await ui.importFile(ui.files.file(JSON.stringify(plan)));
  ui.click('replace-confirm');
  assert.deepEqual(ui.saved(), plan);
  assert.equal(ui.byId('plan-heading').textContent.trim(), plan.name);
  assert.ok(ui.byId('bed-list').textContent.includes(plan.beds[0].label));
  assert.equal(ui.window.HORTA_XSS, undefined);
  for (const root of [ui.byId('plan-canvas'), ui.byId('bed-list'), ui.byId('plan-heading')]) {
    assert.equal(root.querySelector('script, foreignObject, img, iframe, object, embed'), null);
    for (const node of root.querySelectorAll('*')) {
      for (const attribute of node.attributes) assert.doesNotMatch(attribute.name, /^on/i);
    }
  }
  ui.click('download-svg');
  const svg = new ui.window.DOMParser().parseFromString(ui.downloads.at(-1).text, 'image/svg+xml');
  assert.equal(svg.querySelector('parsererror'), null);
  assert.equal(svg.documentElement.localName, 'svg');
  assert.equal(svg.querySelector('script, foreignObject, style, image, iframe'), null);
  assertSafeSvgAttributes(svg);
  assert.ok(svg.documentElement.textContent.includes(plan.beds[0].label));
});

test('the drawing supports Enter and Space, with list selection giving the same editor', (t) => {
  const ui = setup(t);
  const plan = ui.saved();
  for (const [index, key] of [[1, 'Enter'], [2, ' ']]) {
    const bed = plan.beds[index];
    const node = ui.byId('plan-canvas').querySelector(`[data-bed-id="${bed.id}"]`);
    assert.ok(node);
    assert.equal(node.getAttribute('tabindex'), '0');
    assert.equal(node.getAttribute('role'), 'button');
    assert.ok(node.getAttribute('aria-label') || node.querySelector('title')?.textContent);
    node.focus();
    node.dispatchEvent(new ui.window.KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : 'Enter', bubbles: true, cancelable: true }));
    assert.equal(ui.byId('bed-label').value, bed.label);
    assert.equal(ui.byId('bed-crop').value, bed.crop);
  }
  ui.select(plan.beds[0].id);
  assert.equal(ui.byId('bed-label').value, plan.beds[0].label);
});

test('empty plan requires confirmation, has an empty state, and can create its first bed', (t) => {
  const ui = setup(t);
  const before = ui.saved();
  ui.click('new-plan');
  assert.equal(ui.byId('replace-panel').hidden, false);
  assert.deepEqual(ui.saved(), before);
  ui.click('replace-confirm');
  assert.deepEqual(ui.saved().beds, []);
  assert.match(ui.byId('plan-summary').textContent, /0/);
  assert.match(ui.byId('bed-list').textContent, /nenhum|vazio|canteiro/i);
  assert.equal(ui.byId('new-bed').disabled, false);
  assert.ok(ui.byId('delete-bed').disabled || ui.byId('delete-bed').hidden);
  ui.click('new-bed');
  for (const [id, value] of Object.entries({
    'bed-label': 'Primeiro canteiro fictício', 'bed-crop': 'Identificação demonstrativa',
    'bed-x': '0', 'bed-y': '0', 'bed-width': '10', 'bed-height': '10',
    'bed-column': '1', 'bed-row': '1', 'bed-margin': '0', 'bed-color': 'leaf',
  })) ui.set(id, value);
  ui.submit('bed-form');
  const created = ui.saved();
  assert.equal(created.beds.length, 1);
  assert.equal(created.beds[0].label, 'Primeiro canteiro fictício');
  assert.equal(created.beds[0].widthMm, 100);
  assert.ok(ui.byId('plan-canvas').querySelector(`[data-bed-id="${created.beds[0].id}"]`));
  ui.select(created.beds[0].id);
  assert.equal(ui.byId('bed-label').value, created.beds[0].label);
  assert.equal(ui.storageWrites(), 0);
});

test('a slow import cannot replace a newer empty-plan or deletion confirmation', async (t) => {
  for (const action of ['new-plan', 'delete-bed']) {
    await t.test(action, async (child) => {
      const ui = setup(child);
      const before = ui.saved();
      const imported = importPlan(before, 'Arquivo anterior à ação mais recente');
      await ui.importFile(ui.files.file(JSON.stringify(imported), { slow: true }));
      const oldRead = ui.files.requests.at(-1);
      assert.ok(oldRead, 'the earlier import remains in flight');
      ui.click(action);
      assert.equal(ui.byId('replace-panel').hidden, false);
      const newerTitle = ui.byId('replace-title').textContent;
      const newerDescription = ui.byId('replace-description').textContent;
      assert.deepEqual(ui.saved(), before);
      oldRead.finish();
      await settle();
      assert.equal(ui.byId('replace-panel').hidden, false);
      assert.equal(ui.byId('replace-title').textContent, newerTitle);
      assert.equal(ui.byId('replace-description').textContent, newerDescription);
      assert.deepEqual(ui.saved(), before);
      ui.click('replace-confirm');
      const committed = ui.saved();
      if (action === 'new-plan') {
        assert.deepEqual(committed.beds, []);
      } else {
        assert.deepEqual(committed.beds, before.beds.slice(1));
        assert.equal(committed.name, before.name);
      }
      assert.notEqual(committed.name, imported.name);
    });
  }
});

test('SVG namespace exemption remains exact and rejects active attributes and resource URLs', (t) => {
  const dom = new JSDOM('');
  t.after(() => dom.window.close());
  const parser = new dom.window.DOMParser();
  const parse = (text) => {
    const svg = parser.parseFromString(text, 'image/svg+xml');
    assert.equal(svg.querySelector('parsererror'), null, 'the regression fixture is valid XML');
    return svg;
  };
  assert.doesNotThrow(() => assertSafeSvgAttributes(parse('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')));
  for (const text of [
    '<svg xmlns="http://www.w3.org/2000/svg"><g href="https://example.invalid/resource"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><g href="#local"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><g onclick="alert(1)"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="https://example.invalid/resource"/></svg>',
    '<svg xmlns="urn:other-namespace"/>',
    '<svg xmlns="http://www.w3.org/2000/svg"><g xmlns="urn:other-namespace"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" data-note="http://www.w3.org/2000/svg"/>',
    '<svg xmlns="http://www.w3.org/2000/svg"><g href="&#104;ttps://example.invalid/resource"/></svg>',
  ]) {
    const svg = parse(text);
    assert.throws(() => assertSafeSvgAttributes(svg), assert.AssertionError, text);
  }
});
