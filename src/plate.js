import { formatCentimeters, layoutPlan, renderSvg } from "./engine.js";

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';
const RECTANGLE =
  /^<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="#[0-9a-f]{6}" stroke="#[0-9a-f]{6}" stroke-width="\d+"\/>$/;
const CIRCLE =
  /^<circle cx="(\d+)" cy="(\d+)" r="(\d+)" fill="#[0-9a-f]{6}"\/>$/;
const BED_TEXT =
  /^<text x="\d+" y="\d+" font-family="sans-serif" font-size="\d+" fill="#152b22" stroke="#[0-9a-f]{6}" stroke-width="\d+" paint-order="stroke">[^<]*<\/text>$/u;
const OUTER_TEXT =
  /^<text x="0" y="-?\d+" font-family="sans-serif" font-size="\d+" fill="#[0-9a-f]{6}">[^<]*<\/text>$/u;
const DIMENSION_PATH =
  /^<path d="[MVH 0-9]+" fill="none" stroke="#[0-9a-f]{6}" stroke-width="\d+"\/>$/;

function requireShape(condition) {
  if (!condition) {
    throw new Error("SVG: estrutura de origem não reconhecida.");
  }
}

function xml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;",
    }[character];
  });
}

function rootTag(width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="-300 -650 ${width} ${height}" role="img" aria-labelledby="garden-title garden-desc">`;
}

function chunks(value, capacity) {
  const characters = [...value];
  const lines = [];
  for (let offset = 0; offset < characters.length; offset += capacity) {
    lines.push(characters.slice(offset, offset + capacity).join(""));
  }
  return lines;
}

function legend(layout) {
  const width = layout.plan.site.widthMm + 600;
  // Scale with the exported width. There is deliberately no fixed mm ceiling.
  const font = Math.max(12, Math.floor(width / 60));
  const lineHeight = Math.ceil(font * 1.4);
  const capacity = Math.max(1, Math.floor((width - 2 * font) / (font * 1.1)));
  const x = -300 + font;
  let cursor = layout.plan.site.heightMm + 650;
  const lines = [
    '<g data-legend="true">',
    "<title>Legenda externa dos canteiros; medidas em centímetros</title>",
    `<text x="${x}" y="${cursor + font}" font-family="sans-serif" font-size="${font}" font-weight="700" fill="#213b30">Legenda dos canteiros · ${layout.plan.beds.length}</text>`,
  ];
  cursor += 2 * lineHeight;
  layout.plan.beds.forEach((bed, index) => {
    const summary = `X ${formatCentimeters(bed.xMm)} cm · Y ${formatCentimeters(bed.yMm)} cm · ${formatCentimeters(bed.widthMm)} × ${formatCentimeters(bed.heightMm)} cm · ${layout.beds[index].count} posições`;
    lines.push(
      `<g data-legend-id="${bed.id}">`,
      `<title>${xml(bed.label)} · ${xml(bed.crop)}</title>`,
    );
    for (const [field, value] of [
      ["label", bed.label],
      ["crop", bed.crop],
      ["geometry", summary],
    ]) {
      const wrapped = chunks(value, capacity);
      const spans = wrapped
        .map(
          (part, line) =>
            `<tspan x="${x}" y="${cursor + font + line * lineHeight}">${xml(part)}</tspan>`,
        )
        .join("");
      lines.push(
        `<text data-legend-field="${field}" x="${x}" y="${cursor + font}" font-family="sans-serif" font-size="${font}" font-weight="${field === "label" ? 700 : 400}" fill="#213b30">${spans}</text>`,
      );
      cursor += wrapped.length * lineHeight;
    }
    cursor += lineHeight;
    lines.push("</g>");
  });
  lines.push("</g>");
  return { lines, viewHeight: cursor + font + 650 };
}

/**
 * Standalone presentation export: unchanged centres, external complete legend.
 * It consumes only the engine's own generated SVG, never supplied SVG markup.
 * An unexpected source structure fails closed rather than guessing at markup.
 */
export function renderSvgPlate(value) {
  const layout = layoutPlan(value);
  const { plan } = layout;
  const width = plan.site.widthMm + 600;
  const oldHeight = plan.site.heightMm + 1100;
  const source = renderSvg(plan).split("\n");
  requireShape(source.pop() === "");
  requireShape(source[0] === XML_DECLARATION);
  requireShape(source[1] === rootTag(width, oldHeight));
  requireShape(
    source[2] === `<title id="garden-title">${xml(plan.name)}</title>`,
  );
  requireShape(/^<desc id="garden-desc">[^<]*<\/desc>$/u.test(source[3]));
  requireShape(RECTANGLE.test(source[4]));
  requireShape(OUTER_TEXT.test(source[5]) && OUTER_TEXT.test(source[6]));
  const exportedLegend = legend(layout);
  const output = source.slice(0, 7);
  output[1] = rootTag(width, exportedLegend.viewHeight);
  let cursor = 7;
  plan.beds.forEach((bed, index) => {
    const placed = layout.beds[index];
    requireShape(source[cursor] === `<g data-bed-id="${bed.id}">`);
    output.push(source[cursor++]);
    requireShape(
      source[cursor] ===
        `<title>${xml(bed.label)} · ${xml(bed.crop)} · ${placed.count} posições</title>`,
    );
    output.push(source[cursor++]);
    const rectangle = RECTANGLE.exec(source[cursor]);
    requireShape(
      rectangle !== null &&
        Number(rectangle[1]) === bed.xMm &&
        Number(rectangle[2]) === bed.yMm &&
        Number(rectangle[3]) === bed.widthMm &&
        Number(rectangle[4]) === bed.heightMm,
    );
    output.push(source[cursor++]);
    for (const point of placed.points) {
      const circle = CIRCLE.exec(source[cursor]);
      requireShape(
        circle !== null &&
          Number(circle[1]) === point.xMm &&
          Number(circle[2]) === point.yMm,
      );
      // Radius is a symbolic marker, never a plant-size or spacing calculation.
      output.push(
        source[cursor++].replace(
          / r="\d+"/,
          ` r="${Math.min(Number(circle[3]), 200)}"`,
        ),
      );
    }
    for (let line = 0; line < 3; line += 1) {
      requireShape(BED_TEXT.test(source[cursor++]));
    }
    requireShape(source[cursor] === "</g>");
    output.push(source[cursor++]);
  });
  requireShape(source.length === cursor + 4);
  requireShape(DIMENSION_PATH.test(source[cursor]));
  requireShape(
    OUTER_TEXT.test(source[cursor + 1]) && OUTER_TEXT.test(source[cursor + 2]),
  );
  requireShape(source[cursor + 3] === "</svg>");
  output.push(
    ...source.slice(cursor, cursor + 3),
    ...exportedLegend.lines,
    "</svg>",
  );
  return `${output.join("\n")}\n`;
}
