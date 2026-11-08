import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import {
  LIMITS,
  createExample,
  formatCentimeters,
  layoutPlan,
  normalizePlan,
  parseCentimeters,
  parsePlan,
  renderCsv,
  renderSvg,
  serializePlan,
} from "../src/engine.js";

function bed(changes = {}) {
  return {
    id: "a",
    label: "Canteiro de teste",
    crop: "Cultura fictícia",
    xMm: 100,
    yMm: 200,
    widthMm: 500,
    heightMm: 400,
    marginMm: 50,
    columnSpacingMm: 200,
    rowSpacingMm: 150,
    color: "leaf",
    ...changes,
  };
}

function plan(beds = [bed()], changes = {}) {
  return {
    version: 1,
    name: "Teste geométrico fictício",
    site: { widthMm: 2000, heightMm: 2000, gapMm: 100 },
    beds,
    ...changes,
  };
}

function freezeTree(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freezeTree);
    Object.freeze(value);
  }
  return value;
}

test("centimetres have a strict, reversible one-decimal representation", () => {
  const cases = [
    ["0", 0, "0"],
    [" 0012,5 ", 125, "12,5"],
    ["0012.0", 120, "12"],
    ["0.1", 1, "0,1"],
    ["10000,0", 100000, "10000"],
    ["0000000000000000", 0, "0"],
  ];
  for (const [input, millimeters, output] of cases) {
    assert.equal(parseCentimeters(input), millimeters);
    assert.equal(formatCentimeters(millimeters), output);
    assert.equal(parseCentimeters(output), millimeters);
  }
  for (const value of [
    "",
    " ",
    "-0",
    "+1",
    "1e2",
    ".5",
    "1.",
    "1,25",
    "1,0.0",
    "1 000",
    "1cm",
    "١٢",
    "10000.1",
    "00000000000000000",
    12,
    null,
  ]) {
    assert.throws(() => parseCentimeters(value), Error);
  }
  for (const value of [-0, -1, 1.5, NaN, Infinity, 100001, "1", true]) {
    assert.throws(() => formatCentimeters(value), Error);
  }
});

test("layout is exact, global and row-major, with independent area totals", () => {
  const result = layoutPlan(plan());
  assert.deepEqual(result.beds, [
    {
      id: "a",
      columns: 3,
      rows: 3,
      count: 9,
      points: [
        { xMm: 150, yMm: 250 },
        { xMm: 350, yMm: 250 },
        { xMm: 550, yMm: 250 },
        { xMm: 150, yMm: 400 },
        { xMm: 350, yMm: 400 },
        { xMm: 550, yMm: 400 },
        { xMm: 150, yMm: 550 },
        { xMm: 350, yMm: 550 },
        { xMm: 550, yMm: 550 },
      ],
    },
  ]);
  assert.equal(result.totalPlants, 9);
  assert.equal(result.bedAreaMm2, 200000);
  assert.equal(result.siteAreaMm2, 4000000);
  assert.equal(result.freeAreaMm2, 3800000);
});

test("centres include exact boundaries, and excessive margins give zero positions", () => {
  const result = layoutPlan(
    plan([
      bed({ xMm: 0, yMm: 0, widthMm: 100, heightMm: 100, marginMm: 50 }),
      bed({
        id: "b",
        xMm: 300,
        yMm: 0,
        widthMm: 100,
        heightMm: 200,
        marginMm: 51,
      }),
      bed({
        id: "c",
        xMm: 600,
        yMm: 0,
        widthMm: 100,
        heightMm: 100,
        marginMm: 0,
        columnSpacingMm: 100,
        rowSpacingMm: 100,
      }),
    ]),
  );
  assert.deepEqual(result.beds[0].points, [{ xMm: 50, yMm: 50 }]);
  assert.deepEqual(result.beds[1], {
    id: "b",
    columns: 0,
    rows: 1,
    count: 0,
    points: [],
  });
  assert.deepEqual(result.beds[2].points, [
    { xMm: 600, yMm: 0 },
    { xMm: 700, yMm: 0 },
    { xMm: 600, yMm: 100 },
    { xMm: 700, yMm: 100 },
  ]);
  assert.equal(result.totalPlants, 5);
});

test("corridors use an inclusive axis-aligned separation rule", () => {
  const first = bed({ xMm: 0, yMm: 0, widthMm: 100, heightMm: 100 });
  const second = bed({
    id: "b",
    xMm: 200,
    yMm: 0,
    widthMm: 100,
    heightMm: 100,
  });
  assert.doesNotThrow(() => normalizePlan(plan([first, second])));
  assert.throws(() => normalizePlan(plan([first, { ...second, xMm: 199 }])));
  assert.doesNotThrow(() =>
    normalizePlan(
      plan([first, { ...second, xMm: 100 }], {
        site: { widthMm: 2000, heightMm: 2000, gapMm: 0 },
      }),
    ),
  );
  assert.throws(() =>
    normalizePlan(
      plan([first, { ...second, xMm: 99 }], {
        site: { widthMm: 2000, heightMm: 2000, gapMm: 0 },
      }),
    ),
  );
  // The diagonal distance exceeds 60, but neither axis provides a 60 mm corridor.
  assert.throws(() =>
    normalizePlan(
      plan([first, { ...second, xMm: 155, yMm: 155 }], {
        site: { widthMm: 2000, heightMm: 2000, gapMm: 60 },
      }),
    ),
  );
  assert.doesNotThrow(() =>
    normalizePlan(plan([first, { ...second, xMm: 0, yMm: 200 }])),
  );
});

test("all exports preserve frozen inputs and canonical order", () => {
  const source = freezeTree(
    plan([bed({ label: "  Nome  interno  ", crop: "  Fictícia  " })]),
  );
  const snapshot = JSON.stringify(source);
  const normalized = normalizePlan(source);
  assert.equal(normalized.beds[0].label, "Nome  interno");
  assert.equal(normalized.beds[0].crop, "Fictícia");
  assert.notEqual(normalized, source);
  assert.notEqual(normalized.site, source.site);
  assert.notEqual(normalized.beds, source.beds);
  assert.notEqual(normalized.beds[0], source.beds[0]);
  assert.deepEqual(Object.keys(normalized), [
    "version",
    "name",
    "site",
    "beds",
  ]);
  layoutPlan(source);
  renderSvg(source);
  renderCsv(source);
  serializePlan(source);
  assert.equal(JSON.stringify(source), snapshot);
});

test("schema rejects custom inheritance, extra keys, sparse arrays and invalid scalars", () => {
  const malformed = [
    { ...plan(), extra: true },
    plan([], { site: { widthMm: 2000, heightMm: 2000 } }),
    plan([{ ...bed(), extra: 1 }]),
    plan([bed(), bed({ id: "a", xMm: 1000 })]),
    plan([bed({ id: "A" })]),
    plan([bed({ color: "__proto__" })]),
    plan([bed({ xMm: -0 })]),
    plan([bed({ widthMm: 99 })]),
    plan([bed({ heightMm: 50001 })]),
    plan([bed({ columnSpacingMm: 9 })]),
    plan([bed({ rowSpacingMm: 10001 })]),
    plan([bed({ marginMm: 25001 })]),
    plan([bed({ xMm: 1501 })]),
    plan([], { site: { widthMm: 100001, heightMm: 2000, gapMm: 0 } }),
    plan([], { site: { widthMm: 2000, heightMm: 2000, gapMm: 5001 } }),
    plan([], { version: "1" }),
    plan([], { beds: new Array(1) }),
    Object.assign(Object.create({ inherited: true }), plan()),
    Object.assign(plan(), { [Symbol("extra")]: true }),
  ];
  for (const scalar of [true, "100", NaN, Infinity, 10.1, -1]) {
    malformed.push(plan([bed({ yMm: scalar })]));
  }
  for (const value of malformed)
    assert.throws(() => normalizePlan(value), Error);
  const nullPrototype = Object.assign(Object.create(null), plan([]));
  assert.deepEqual(normalizePlan(nullPrototype), plan([]));
});

test("Unicode limits count code points and never hide controls in trimming", () => {
  assert.equal(
    normalizePlan(plan([], { name: "🌱".repeat(80) })).name.length,
    160,
  );
  for (const name of [
    " ",
    "🌱".repeat(81),
    "início\n",
    "\tnome",
    "nome\u0085",
    "nome\u2028",
    "nome\u2029",
    "nome\ud800",
    "nome\udc00",
  ]) {
    assert.throws(() => normalizePlan(plan([], { name })), Error);
  }
  assert.throws(() => normalizePlan(plan([bed({ label: "a".repeat(61) })])));
  assert.throws(() => normalizePlan(plan([bed({ crop: "a".repeat(81) })])));
});

test("plant, bed and side limits are enforced before position generation", () => {
  assert.deepEqual(LIMITS, {
    maxBeds: 40,
    maxPlants: 20000,
    maxBytes: 262144,
    maxSideMm: 100000,
  });
  assert(Object.isFrozen(LIMITS));
  const limit = plan([
    bed({
      xMm: 0,
      yMm: 0,
      widthMm: 1990,
      heightMm: 990,
      marginMm: 0,
      columnSpacingMm: 10,
      rowSpacingMm: 10,
    }),
  ]);
  assert.equal(layoutPlan(limit).totalPlants, 20000);
  assert.throws(() =>
    normalizePlan(plan([{ ...limit.beds[0], widthMm: 2000 }])),
  );
  assert.throws(() => renderSvg(plan([{ ...limit.beds[0], widthMm: 2000 }])));
  const forty = Array.from({ length: 40 }, (_, index) =>
    bed({
      id: `b-${index}`,
      xMm: index * 200,
      yMm: 0,
      widthMm: 100,
      heightMm: 100,
      marginMm: 100,
    }),
  );
  const largeSite = { widthMm: 100000, heightMm: 100000, gapMm: 100 };
  assert.equal(normalizePlan(plan(forty, { site: largeSite })).beds.length, 40);
  assert.throws(() =>
    normalizePlan(
      plan([...forty, bed({ id: "overflow", xMm: 9000 })], { site: largeSite }),
    ),
  );
  const emptyLayout = layoutPlan(plan([], { site: largeSite }));
  assert.equal(emptyLayout.siteAreaMm2, 10000000000);
  assert.equal(emptyLayout.freeAreaMm2, 10000000000);
});

test("JSON round trips canonically and rejects hostile syntax and duplicate decoded keys", () => {
  const normalized = normalizePlan(plan());
  const encoded = serializePlan(normalized);
  assert.equal(encoded, `${JSON.stringify(normalized, null, 2)}\n`);
  assert.deepEqual(parsePlan(encoded), normalized);
  assert.equal(serializePlan(parsePlan(encoded)), encoded);
  const source = JSON.stringify(plan());
  const bad = [
    `\ufeff${source}`,
    `${source} null`,
    source.replace('"version":1', '"version":1,"version":1'),
    source.replace('"widthMm":2000', '"widthMm":2000,"width\\u004dm":2000'),
    source.replace('"id":"a"', '"id":"a","\\u0069d":"a"'),
    source.replace('"xMm":100', '"xMm":1e999'),
    source.replace('"xMm":100', '"xMm":-0'),
    source.replace('"xMm":100', '"xMm":01'),
    source.replace('"xMm":100', '"xMm":1.'),
    source.replace('"xMm":100', '"xMm":1e'),
    source.slice(0, -1) + ",}",
    '{"__proto__":{"polluted":true},"__proto__":{}}',
    "[".repeat(13) + "0" + "]".repeat(13),
    `[${Array(4001).fill("0").join(",")}]`,
    " ".repeat(LIMITS.maxBytes + 1),
    "🌱".repeat(70000),
  ];
  for (const input of bad) assert.throws(() => parsePlan(input), Error);
  assert.throws(() => parsePlan(null), Error);
  assert.equal({}.polluted, undefined);
  assert.deepEqual(parsePlan(` \n${source}\r\n`), normalized);
});

test("SVG is standalone passive XML and escapes all text while preserving empty beds", () => {
  const malicious = `Texto <script>alert("x")</script> & 'fim'`;
  const source = plan([
    bed({ label: malicious, crop: "<img onerror='x'>", marginMm: 25000 }),
  ]);
  const svg = renderSvg(source);
  const dom = new JSDOM(svg, { contentType: "image/svg+xml" });
  const document = dom.window.document;
  const root = document.documentElement;
  assert.equal(root.namespaceURI, "http://www.w3.org/2000/svg");
  assert.equal(root.getAttribute("viewBox"), "-300 -650 2600 3100");
  assert.equal(root.getAttribute("width"), "2600");
  assert.equal(root.getAttribute("height"), "3100");
  const group = root.querySelector('g[data-bed-id="a"]');
  assert(group);
  assert(group.querySelector("rect"));
  assert.equal(group.querySelectorAll("circle").length, 0);
  assert(group.textContent.includes(malicious));
  assert(root.textContent.includes("0 posições"));
  assert(root.textContent.includes("Medidas em cm"));
  assert.equal(
    root.querySelectorAll("script,style,foreignObject,image,use,a").length,
    0,
  );
  for (const element of root.querySelectorAll("*")) {
    for (const attribute of element.attributes) {
      assert(!/^on/i.test(attribute.name));
      assert(!["href", "xlink:href", "style"].includes(attribute.name));
      assert(!/url\s*\(/i.test(attribute.value));
    }
  }
  dom.window.close();
  const positions = new JSDOM(renderSvg(plan()), {
    contentType: "image/svg+xml",
  });
  assert.equal(positions.window.document.querySelectorAll("circle").length, 9);
  assert.deepEqual(
    [...positions.window.document.querySelectorAll("circle")].map((circle) => [
      circle.getAttribute("cx"),
      circle.getAttribute("cy"),
    ]),
    [
      ["150", "250"],
      ["350", "250"],
      ["550", "250"],
      ["150", "400"],
      ["350", "400"],
      ["550", "400"],
      ["150", "550"],
      ["350", "550"],
      ["550", "550"],
    ],
  );
  positions.window.close();
});

test("CSV uses RFC4180 rows, exact columns and inert quoted text", () => {
  const header =
    "canteiro,cultura,colunas,linhas,posicoes,x_cm,y_cm,largura_cm,altura_cm,espacamento_colunas_cm,espacamento_linhas_cm,margem_cm\r\n";
  assert.equal(renderCsv(plan([])), header);
  assert.equal(
    renderCsv(plan([bed({ label: '  =1,"dois"', crop: "+2", xMm: 125 })])),
    `${header}"'=1,""dois""","'+2",3,3,9,12.5,20,50,40,20,15,5\r\n`,
  );
  for (const prefix of ["=", "+", "-", "@"]) {
    const result = renderCsv(
      plan([bed({ label: `  ${prefix}teste`, crop: `${prefix}falso` })]),
    );
    assert(result.includes(`"'${prefix}teste","'${prefix}falso"`));
  }
});

test("example is fresh, fictitious and includes three separated beds", () => {
  const first = createExample();
  const second = createExample();
  assert.deepEqual(first, second);
  assert.notEqual(first, second);
  assert.notEqual(first.beds[0], second.beds[0]);
  assert.equal(first.beds.length, 3);
  assert(first.site.gapMm > 0);
  assert.match(first.name, /fictício/i);
  for (const item of first.beds) {
    assert.match(item.label, /fictício/i);
    assert.match(item.crop, /fictícia/i);
  }
  assert.doesNotThrow(() => layoutPlan(first));
});

test("oversized JS strings are refused before allocating a UTF-8 buffer", () => {
  const OriginalTextEncoder = globalThis.TextEncoder;
  let allocations = 0;
  class AllocationTrap {
    constructor() {
      allocations += 1;
      throw new Error("Unexpected UTF-8 allocation for oversized input");
    }
  }
  try {
    globalThis.TextEncoder = AllocationTrap;
    assert.throws(
      () => parsePlan("x".repeat(LIMITS.maxBytes + 1)),
      /JSON: arquivo muito grande/,
    );
    assert.equal(allocations, 0);
  } finally {
    globalThis.TextEncoder = OriginalTextEncoder;
  }
});
