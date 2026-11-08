import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { JSDOM } from "jsdom";
import { createExample, layoutPlan, renderSvg } from "../src/engine.js";
import { renderSvgPlate } from "../src/plate.js";

function fixture() {
  return {
    version: 1,
    name: "Planta geométrica fictícia",
    site: { widthMm: 10000, heightMm: 7000, gapMm: 300 },
    beds: [
      {
        id: "a",
        label: 'Canteiro <A> & "um"',
        crop: "Cultura fictícia 🌱",
        xMm: 0,
        yMm: 0,
        widthMm: 1200,
        heightMm: 800,
        marginMm: 100,
        columnSpacingMm: 500,
        rowSpacingMm: 300,
        color: "leaf",
      },
      {
        id: "vazio",
        label: "Canteiro vazio",
        crop: "Cultura <script>alert('x')</script>",
        xMm: 2000,
        yMm: 1000,
        widthMm: 300,
        heightMm: 200,
        marginMm: 101,
        columnSpacingMm: 100,
        rowSpacingMm: 100,
        color: "plum",
      },
    ],
  };
}

function readSvg(value) {
  return new JSDOM(value, { contentType: "image/svg+xml" });
}

function centres(document) {
  return [...document.querySelectorAll("g[data-bed-id] circle")].map(
    (circle) => [circle.getAttribute("cx"), circle.getAttribute("cy")],
  );
}

test("the original SVG remains byte-compatible with its frozen v1 example", () => {
  const digest = createHash("sha256")
    .update(renderSvg(createExample()))
    .digest("hex");
  assert.equal(
    digest,
    "a2cd7520727c95a57b93cca6221094f6400b4f1aa5094f5a728282dc6443a275",
  );
});

test("Plate separates complete escaped labels from every bed, retaining exact centres", () => {
  const source = fixture();
  const before = JSON.stringify(source);
  const old = readSvg(renderSvg(source));
  const plate = readSvg(renderSvgPlate(source));
  try {
    const document = plate.window.document;
    assert.equal(JSON.stringify(source), before);
    assert.deepEqual(centres(document), centres(old.window.document));
    assert.equal(document.querySelectorAll("g[data-bed-id]").length, 2);
    for (const bed of source.beds) {
      const plot = document.querySelector(`g[data-bed-id="${bed.id}"]`);
      assert.equal(plot.querySelectorAll("text,tspan").length, 0);
      assert.equal(plot.querySelectorAll("rect").length, 1);
      assert(plot.querySelector("title").textContent.includes(bed.label));
      const entry = document.querySelector(`g[data-legend-id="${bed.id}"]`);
      assert(entry);
      assert.equal(entry.querySelectorAll("text").length, 3);
      assert.equal(
        entry.querySelector('[data-legend-field="label"]').textContent,
        bed.label,
      );
      assert.equal(
        entry.querySelector('[data-legend-field="crop"]').textContent,
        bed.crop,
      );
    }
    const empty = document.querySelector('g[data-bed-id="vazio"]');
    assert.equal(empty.querySelectorAll("circle").length, 0);
    const summary = document.querySelector(
      'g[data-legend-id="vazio"] [data-legend-field="geometry"]',
    ).textContent;
    assert.equal(summary, "X 200 cm · Y 100 cm · 30 × 20 cm · 0 posições");
    assert.equal(
      document.querySelectorAll("script,style,foreignObject,image,use,a")
        .length,
      0,
    );
    for (const element of document.querySelectorAll("*")) {
      for (const attribute of element.attributes) {
        assert(!/^on/i.test(attribute.name));
        assert(!["href", "xlink:href", "style"].includes(attribute.name));
        assert(!/url\s*\(/i.test(attribute.value));
      }
    }
  } finally {
    old.window.close();
    plate.window.close();
  }
});

function verifyLegendFits(plan) {
  const plate = readSvg(renderSvgPlate(plan));
  try {
    const document = plate.window.document;
    const root = document.documentElement;
    const [left, top, width, height] = root
      .getAttribute("viewBox")
      .split(" ")
      .map(Number);
    assert.equal(left, -300);
    assert.equal(top, -650);
    assert.equal(width, plan.site.widthMm + 600);
    assert.equal(Number(root.getAttribute("width")), width);
    assert.equal(Number(root.getAttribute("height")), height);
    assert.equal(
      document.querySelectorAll("g[data-legend-id]").length,
      plan.beds.length,
    );
    let previousBottom = plan.site.heightMm + 650;
    for (const row of document.querySelectorAll("g[data-legend-id]")) {
      let rowTop = Infinity;
      let rowBottom = -Infinity;
      for (const field of row.querySelectorAll("text")) {
        const font = Number(field.getAttribute("font-size"));
        assert(font >= width / 90);
        for (const span of field.querySelectorAll("tspan")) {
          const x = Number(span.getAttribute("x"));
          const y = Number(span.getAttribute("y"));
          assert(x >= left);
          assert(x + [...span.textContent].length * font * 1.1 <= left + width);
          assert(y - font >= plan.site.heightMm + 650);
          assert(y + font <= top + height);
          rowTop = Math.min(rowTop, y - font);
          rowBottom = Math.max(rowBottom, y);
        }
      }
      assert(rowTop >= previousBottom);
      previousBottom = rowBottom;
      const id = row.getAttribute("data-legend-id");
      const bed = plan.beds.find((item) => item.id === id);
      assert.equal(
        row.querySelector('[data-legend-field="label"]').textContent,
        bed.label,
      );
      assert.equal(
        row.querySelector('[data-legend-field="crop"]').textContent,
        bed.crop,
      );
    }
  } finally {
    plate.window.close();
  }
}

test("Unicode legends wrap intact at both side limits, including forty empty beds", () => {
  const tiny = fixture();
  tiny.site = { widthMm: 100, heightMm: 100, gapMm: 0 };
  tiny.beds = [
    {
      ...tiny.beds[0],
      widthMm: 100,
      heightMm: 100,
      marginMm: 50,
      label: "🌱".repeat(60),
      crop: "🌻".repeat(80),
    },
  ];
  verifyLegendFits(tiny);
  const maximum = fixture();
  maximum.site = { widthMm: 100000, heightMm: 100000, gapMm: 100 };
  maximum.beds = Array.from({ length: 40 }, (_, index) => ({
    ...maximum.beds[0],
    id: `bed-${index}`,
    xMm: index * 200,
    widthMm: 100,
    heightMm: 100,
    marginMm: 51,
    label: "🌱".repeat(60),
    crop: "🌻".repeat(80),
  }));
  verifyLegendFits(maximum);
});

test("an empty plan still exports passive XML with a complete viewport", () => {
  const source = fixture();
  source.beds = [];
  const plate = readSvg(renderSvgPlate(source));
  try {
    const document = plate.window.document;
    assert.equal(
      document.querySelectorAll("g[data-bed-id],g[data-legend-id],circle")
        .length,
      0,
    );
    assert(document.querySelector("g[data-legend]").textContent.includes("0"));
    assert.equal(document.querySelector("parsererror"), null);
  } finally {
    plate.window.close();
  }
});

test("edge markers fit completely while their four global centres stay unchanged", () => {
  const source = fixture();
  source.site = { widthMm: 10000, heightMm: 10000, gapMm: 0 };
  source.beds = [
    {
      ...source.beds[0],
      widthMm: 10000,
      heightMm: 10000,
      marginMm: 0,
      columnSpacingMm: 10000,
      rowSpacingMm: 10000,
    },
  ];
  const expected = [
    [0, 0],
    [10000, 0],
    [0, 10000],
    [10000, 10000],
  ];
  assert.equal(layoutPlan(source).totalPlants, 4);
  const plate = readSvg(renderSvgPlate(source));
  try {
    const document = plate.window.document;
    assert.deepEqual(
      centres(document).map((point) => point.map(Number)),
      expected,
    );
    const [left, top, width, height] = document.documentElement
      .getAttribute("viewBox")
      .split(" ")
      .map(Number);
    for (const circle of document.querySelectorAll("circle")) {
      const x = Number(circle.getAttribute("cx"));
      const y = Number(circle.getAttribute("cy"));
      const radius = Number(circle.getAttribute("r"));
      assert(radius > 0 && radius <= 200);
      assert(x - radius >= left && x + radius <= left + width);
      assert(y - radius >= top && y + radius <= top + height);
    }
  } finally {
    plate.window.close();
  }
});

test("Plate accepts frozen input and preserves engine validation", () => {
  const source = fixture();
  for (const bed of source.beds) Object.freeze(bed);
  Object.freeze(source.site);
  Object.freeze(source.beds);
  Object.freeze(source);
  assert.doesNotThrow(() => renderSvgPlate(source));
  assert.throws(() => renderSvgPlate({ ...source, unknown: true }), Error);
  assert.throws(
    () => renderSvgPlate({ ...source, beds: [{ ...source.beds[0], xMm: -0 }] }),
    Error,
  );
});
