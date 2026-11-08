/** Pure, millimetre-based geometry and portable exports. No browser is needed. */
export const LIMITS = Object.freeze({
  maxBeds: 40,
  maxPlants: 20000,
  maxBytes: 262144,
  maxSideMm: 100000,
});

const PLAN_KEYS = ["version", "name", "site", "beds"];
const SITE_KEYS = ["widthMm", "heightMm", "gapMm"];
const BED_KEYS = [
  "id",
  "label",
  "crop",
  "xMm",
  "yMm",
  "widthMm",
  "heightMm",
  "marginMm",
  "columnSpacingMm",
  "rowSpacingMm",
  "color",
];
const COLORS = Object.freeze({
  leaf: ["#e1eddb", "#3b633d"],
  plum: ["#ece1ef", "#754e7c"],
  sun: ["#fff0c7", "#8e681d"],
  sky: ["#dfedf4", "#376780"],
  clay: ["#f3dfd4", "#935c42"],
  slate: ["#e5e8ea", "#53616c"],
});

function invalid(message) {
  throw new Error(message);
}

function record(value, keys, context) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    invalid(`${context}: objeto esperado.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    invalid(`${context}: o objeto deve ser simples.`);
  }
  const actual = Reflect.ownKeys(value);
  if (
    actual.length !== keys.length ||
    actual.some((key) => typeof key !== "string" || !keys.includes(key))
  ) {
    invalid(`${context}: campos ausentes ou desconhecidos.`);
  }
  return value;
}

function integer(value, minimum, maximum, context) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    Object.is(value, -0) ||
    value < minimum ||
    value > maximum
  ) {
    invalid(`${context}: inteiro fora do intervalo permitido.`);
  }
  return value;
}

function text(value, maximum, context) {
  if (typeof value !== "string") invalid(`${context}: texto esperado.`);
  // Inspect before trimming: trimming must never hide a forbidden control.
  for (const character of value) {
    const code = character.codePointAt(0);
    if (
      code <= 0x1f ||
      (code >= 0x7f && code <= 0x9f) ||
      (code >= 0xd800 && code <= 0xdfff) ||
      code === 0x2028 ||
      code === 0x2029
    ) {
      invalid(`${context}: caractere não permitido.`);
    }
  }
  const trimmed = value.trim();
  if (!trimmed || [...trimmed].length > maximum) {
    invalid(`${context}: tamanho de texto inválido.`);
  }
  return trimmed;
}

function dimensions(bed) {
  const innerWidth = bed.widthMm - 2 * bed.marginMm;
  const innerHeight = bed.heightMm - 2 * bed.marginMm;
  const columns =
    innerWidth < 0 ? 0 : Math.floor(innerWidth / bed.columnSpacingMm) + 1;
  const rows =
    innerHeight < 0 ? 0 : Math.floor(innerHeight / bed.rowSpacingMm) + 1;
  return { columns, rows, count: columns * rows };
}

export function parseCentimeters(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 16) {
    invalid("Medida: informe um texto de até 16 caracteres.");
  }
  const trimmed = value.trim();
  if (!/^[0-9]+(?:[.,][0-9])?$/.test(trimmed)) {
    invalid("Medida: use centímetros com até uma casa decimal.");
  }
  const [whole, fraction = "0"] = trimmed.split(/[.,]/);
  return integer(Number(whole) * 10 + Number(fraction), 0, 100000, "Medida");
}

export function formatCentimeters(value) {
  const millimeters = integer(value, 0, 100000, "Medida");
  const whole = Math.floor(millimeters / 10);
  const fraction = millimeters % 10;
  return fraction ? `${whole},${fraction}` : String(whole);
}

export function normalizePlan(value) {
  const input = record(value, PLAN_KEYS, "Plano");
  if (input.version !== 1) invalid("Versão de plano não suportada.");
  const name = text(input.name, 80, "Nome do plano");
  const sourceSite = record(input.site, SITE_KEYS, "Terreno");
  const site = {
    widthMm: integer(sourceSite.widthMm, 100, 100000, "Largura do terreno"),
    heightMm: integer(sourceSite.heightMm, 100, 100000, "Altura do terreno"),
    gapMm: integer(sourceSite.gapMm, 0, 5000, "Corredor"),
  };
  const sourceBeds = input.beds;
  if (!Array.isArray(sourceBeds) || sourceBeds.length > LIMITS.maxBeds) {
    invalid("Canteiros: use um array com no máximo 40 itens.");
  }
  if (
    Reflect.ownKeys(sourceBeds).length !== sourceBeds.length + 1 ||
    Array.from({ length: sourceBeds.length }, (_, index) => index).some(
      (index) => !Object.hasOwn(sourceBeds, index),
    )
  ) {
    invalid("Canteiros: o array deve ser denso e sem campos extras.");
  }
  const ids = new Set();
  const beds = [];
  let totalPlants = 0;
  for (let index = 0; index < sourceBeds.length; index += 1) {
    const source = record(sourceBeds[index], BED_KEYS, "Canteiro");
    const id = source.id;
    if (
      typeof id !== "string" ||
      !/^[a-z][a-z0-9-]{0,31}$/.test(id) ||
      ids.has(id)
    ) {
      invalid("Canteiro: identificador inválido ou repetido.");
    }
    ids.add(id);
    const bed = {
      id,
      label: text(source.label, 60, "Nome do canteiro"),
      crop: text(source.crop, 80, "Cultura"),
      xMm: integer(source.xMm, 0, 100000, "Posição X"),
      yMm: integer(source.yMm, 0, 100000, "Posição Y"),
      widthMm: integer(source.widthMm, 100, 50000, "Largura do canteiro"),
      heightMm: integer(source.heightMm, 100, 50000, "Altura do canteiro"),
      marginMm: integer(source.marginMm, 0, 25000, "Margem"),
      columnSpacingMm: integer(
        source.columnSpacingMm,
        10,
        10000,
        "Espaçamento entre colunas",
      ),
      rowSpacingMm: integer(
        source.rowSpacingMm,
        10,
        10000,
        "Espaçamento entre linhas",
      ),
      color: source.color,
    };
    if (typeof bed.color !== "string" || !Object.hasOwn(COLORS, bed.color)) {
      invalid("Canteiro: cor desconhecida.");
    }
    if (
      bed.xMm + bed.widthMm > site.widthMm ||
      bed.yMm + bed.heightMm > site.heightMm
    ) {
      invalid("Canteiro fora dos limites do terreno.");
    }
    for (const other of beds) {
      const separated =
        bed.xMm + bed.widthMm + site.gapMm <= other.xMm ||
        other.xMm + other.widthMm + site.gapMm <= bed.xMm ||
        bed.yMm + bed.heightMm + site.gapMm <= other.yMm ||
        other.yMm + other.heightMm + site.gapMm <= bed.yMm;
      if (!separated)
        invalid("Canteiros sobrepostos ou corredor insuficiente.");
    }
    totalPlants += dimensions(bed).count;
    // This check precedes any allocation of individual positions.
    if (totalPlants > LIMITS.maxPlants) {
      invalid("O plano ultrapassa o limite de 20000 posições.");
    }
    beds.push(bed);
  }
  return { version: 1, name, site, beds };
}

function byteLength(value) {
  return new TextEncoder().encode(value).length;
}

/** JSON reader with duplicate-key, depth, node and finite-number limits. */
export function parsePlan(source) {
  if (typeof source !== "string") invalid("JSON: texto esperado.");
  // UTF-8 byte length cannot be smaller than the JS code-unit length.
  if (source.length > LIMITS.maxBytes) invalid("JSON: arquivo muito grande.");
  if (byteLength(source) > LIMITS.maxBytes)
    invalid("JSON: arquivo muito grande.");
  if (source.charCodeAt(0) === 0xfeff) invalid("JSON: BOM não permitido.");
  let offset = 0;
  let nodes = 0;

  function whitespace() {
    while (
      source[offset] === " " ||
      source[offset] === "\t" ||
      source[offset] === "\r" ||
      source[offset] === "\n"
    ) {
      offset += 1;
    }
  }

  function string() {
    const start = offset;
    if (source[offset] !== '"') invalid("JSON: texto inválido.");
    offset += 1;
    while (offset < source.length) {
      const character = source[offset];
      if (character === '"') {
        offset += 1;
        return JSON.parse(source.slice(start, offset));
      }
      if (source.charCodeAt(offset) < 0x20) invalid("JSON: controle em texto.");
      if (character === "\\") {
        offset += 1;
        const escape = source[offset];
        if (escape === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(source.slice(offset + 1, offset + 5))) {
            invalid("JSON: escape Unicode inválido.");
          }
          offset += 5;
          continue;
        }
        if (!['"', "\\", "/", "b", "f", "n", "r", "t"].includes(escape)) {
          invalid("JSON: escape inválido.");
        }
      }
      offset += 1;
    }
    invalid("JSON: texto incompleto.");
  }

  function number() {
    const start = offset;
    if (source[offset] === "-") offset += 1;
    if (source[offset] === "0") {
      offset += 1;
    } else {
      if (!/[1-9]/.test(source[offset] ?? ""))
        invalid("JSON: número inválido.");
      while (/[0-9]/.test(source[offset] ?? "")) offset += 1;
    }
    if (source[offset] === ".") {
      offset += 1;
      if (!/[0-9]/.test(source[offset] ?? ""))
        invalid("JSON: decimal inválido.");
      while (/[0-9]/.test(source[offset] ?? "")) offset += 1;
    }
    if (source[offset] === "e" || source[offset] === "E") {
      offset += 1;
      if (source[offset] === "+" || source[offset] === "-") offset += 1;
      if (!/[0-9]/.test(source[offset] ?? ""))
        invalid("JSON: expoente inválido.");
      while (/[0-9]/.test(source[offset] ?? "")) offset += 1;
    }
    const result = Number(source.slice(start, offset));
    if (!Number.isFinite(result)) invalid("JSON: número não finito.");
    return result;
  }

  function value(depth) {
    nodes += 1;
    if (depth > 12 || nodes > 4000) invalid("JSON: estrutura muito complexa.");
    whitespace();
    const character = source[offset];
    if (character === '"') return string();
    if (character === "{") {
      offset += 1;
      whitespace();
      const result = Object.create(null);
      const keys = new Set();
      if (source[offset] === "}") {
        offset += 1;
        return result;
      }
      while (true) {
        whitespace();
        const key = string();
        if (keys.has(key)) invalid("JSON: chave repetida.");
        keys.add(key);
        whitespace();
        if (source[offset] !== ":") invalid("JSON: dois-pontos esperado.");
        offset += 1;
        result[key] = value(depth + 1);
        whitespace();
        if (source[offset] === "}") {
          offset += 1;
          return result;
        }
        if (source[offset] !== ",") invalid("JSON: separador inválido.");
        offset += 1;
      }
    }
    if (character === "[") {
      offset += 1;
      whitespace();
      const result = [];
      if (source[offset] === "]") {
        offset += 1;
        return result;
      }
      while (true) {
        result.push(value(depth + 1));
        whitespace();
        if (source[offset] === "]") {
          offset += 1;
          return result;
        }
        if (source[offset] !== ",") invalid("JSON: separador inválido.");
        offset += 1;
      }
    }
    for (const [literal, result] of [
      ["true", true],
      ["false", false],
      ["null", null],
    ]) {
      if (source.startsWith(literal, offset)) {
        offset += literal.length;
        return result;
      }
    }
    if (character === "-" || /[0-9]/.test(character ?? "")) return number();
    invalid("JSON: valor inválido.");
  }

  const parsed = value(1);
  whitespace();
  if (offset !== source.length) invalid("JSON: conteúdo após o documento.");
  return normalizePlan(parsed);
}

export function serializePlan(value) {
  const result = `${JSON.stringify(normalizePlan(value), null, 2)}\n`;
  if (byteLength(result) > LIMITS.maxBytes)
    invalid("JSON: arquivo muito grande.");
  return result;
}

export function layoutPlan(value) {
  const plan = normalizePlan(value);
  let totalPlants = 0;
  let bedAreaMm2 = 0;
  const beds = plan.beds.map((bed) => {
    const { columns, rows, count } = dimensions(bed);
    const points = [];
    if (count > 0) {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          points.push({
            xMm: bed.xMm + bed.marginMm + column * bed.columnSpacingMm,
            yMm: bed.yMm + bed.marginMm + row * bed.rowSpacingMm,
          });
        }
      }
    }
    totalPlants += count;
    bedAreaMm2 += bed.widthMm * bed.heightMm;
    return { id: bed.id, columns, rows, count, points };
  });
  const siteAreaMm2 = plan.site.widthMm * plan.site.heightMm;
  return {
    plan,
    beds,
    totalPlants,
    bedAreaMm2,
    siteAreaMm2,
    freeAreaMm2: siteAreaMm2 - bedAreaMm2,
  };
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

export function renderSvg(value) {
  const layout = layoutPlan(value);
  const { plan, totalPlants } = layout;
  const { widthMm: width, heightMm: height, gapMm } = plan.site;
  const viewWidth = width + 600;
  const viewHeight = height + 1100;
  const stroke = Math.max(1, Math.floor(Math.min(width, height) / 800));
  const font = Math.max(10, Math.min(200, Math.floor(width / 55)));
  const headingFont = Math.max(
    8,
    Math.min(240, Math.floor(width / ([...plan.name].length * 0.6 + 1))),
  );
  const output = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${viewWidth}" height="${viewHeight}" viewBox="-300 -650 ${viewWidth} ${viewHeight}" role="img" aria-labelledby="garden-title garden-desc">`,
    `<title id="garden-title">${xml(plan.name)}</title>`,
    `<desc id="garden-desc">Plano geométrico em centímetros. Terreno ${formatCentimeters(width)} por ${formatCentimeters(height)} cm; corredor mínimo entre canteiros ${formatCentimeters(gapMm)} cm. Total: ${totalPlants} posições. Círculos marcam os centros das posições, sem recomendação de cultivo.</desc>`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#f8f6ec" stroke="#304d40" stroke-width="${stroke}"/>`,
    `<text x="0" y="-390" font-family="sans-serif" font-size="${headingFont}" fill="#213b30">${xml(plan.name)}</text>`,
    `<text x="0" y="-110" font-family="sans-serif" font-size="${font}" fill="#304d40">Medidas em cm · corredor mínimo: ${formatCentimeters(gapMm)} cm</text>`,
  ];
  plan.beds.forEach((bed, index) => {
    const placed = layout.beds[index];
    const [fill, outline] = COLORS[bed.color];
    const radius = Math.max(
      1,
      Math.floor(Math.min(bed.columnSpacingMm, bed.rowSpacingMm) / 10),
    );
    const longest = Math.max([...bed.label].length, [...bed.crop].length, 20);
    const bedFont = Math.max(
      2,
      Math.min(
        1000,
        Math.floor(bed.widthMm / (longest * 0.6 + 2)),
        Math.floor(bed.heightMm / 7),
      ),
    );
    const inset = Math.max(2, Math.floor(bedFont / 2));
    const lineHeight = Math.max(3, Math.floor(bedFont * 1.4));
    output.push(
      `<g data-bed-id="${bed.id}">`,
      `<title>${xml(bed.label)} · ${xml(bed.crop)} · ${placed.count} posições</title>`,
      `<rect x="${bed.xMm}" y="${bed.yMm}" width="${bed.widthMm}" height="${bed.heightMm}" fill="${fill}" stroke="${outline}" stroke-width="${stroke}"/>`,
    );
    for (const point of placed.points) {
      output.push(
        `<circle cx="${point.xMm}" cy="${point.yMm}" r="${radius}" fill="${outline}"/>`,
      );
    }
    const labels = [
      bed.label,
      bed.crop,
      `${formatCentimeters(bed.widthMm)} × ${formatCentimeters(bed.heightMm)} cm · ${placed.count} posições`,
    ];
    labels.forEach((label, line) => {
      output.push(
        `<text x="${bed.xMm + inset}" y="${bed.yMm + inset + bedFont + line * lineHeight}" font-family="sans-serif" font-size="${bedFont}" fill="#152b22" stroke="${fill}" stroke-width="${Math.max(1, Math.floor(bedFont / 12))}" paint-order="stroke">${xml(label)}</text>`,
      );
    });
    output.push("</g>");
  });
  const dimensionStroke = Math.max(1, Math.floor(stroke / 2));
  const footerFont = Math.min(font, 120);
  output.push(
    `<path d="M 0 ${height + 70} V ${height + 130} M 0 ${height + 100} H ${width} M ${width} ${height + 70} V ${height + 130}" fill="none" stroke="#304d40" stroke-width="${dimensionStroke}"/>`,
    `<text x="0" y="${height + 260}" font-family="sans-serif" font-size="${footerFont}" fill="#304d40">Largura: ${formatCentimeters(width)} cm · altura: ${formatCentimeters(height)} cm</text>`,
    `<text x="0" y="${height + 420}" font-family="sans-serif" font-size="${footerFont}" fill="#213b30">${plan.beds.length} canteiros · ${totalPlants} posições</text>`,
    "</svg>",
  );
  return `${output.join("\n")}\n`;
}

function csvText(value) {
  const dangerous =
    /^\s*[=+\-@]/u.test(value) || /^[^\S\t\r\n]*[\t\r\n]/u.test(value);
  const safe = dangerous ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function decimalCentimeters(value) {
  return formatCentimeters(value).replace(",", ".");
}

export function renderCsv(value) {
  const { plan, beds } = layoutPlan(value);
  const lines = [
    "canteiro,cultura,colunas,linhas,posicoes,x_cm,y_cm,largura_cm,altura_cm,espacamento_colunas_cm,espacamento_linhas_cm,margem_cm",
  ];
  plan.beds.forEach((bed, index) => {
    const placed = beds[index];
    lines.push(
      [
        csvText(bed.label),
        csvText(bed.crop),
        placed.columns,
        placed.rows,
        placed.count,
        decimalCentimeters(bed.xMm),
        decimalCentimeters(bed.yMm),
        decimalCentimeters(bed.widthMm),
        decimalCentimeters(bed.heightMm),
        decimalCentimeters(bed.columnSpacingMm),
        decimalCentimeters(bed.rowSpacingMm),
        decimalCentimeters(bed.marginMm),
      ].join(","),
    );
  });
  return `${lines.join("\r\n")}\r\n`;
}

export function createExample() {
  return normalizePlan({
    version: 1,
    name: "Exemplo geométrico fictício",
    site: { widthMm: 10000, heightMm: 7000, gapMm: 600 },
    beds: [
      {
        id: "ficticio-a",
        label: "Canteiro fictício A",
        crop: "Cultura fictícia A",
        xMm: 600,
        yMm: 600,
        widthMm: 2200,
        heightMm: 1800,
        marginMm: 200,
        columnSpacingMm: 600,
        rowSpacingMm: 700,
        color: "leaf",
      },
      {
        id: "ficticio-b",
        label: "Canteiro fictício B",
        crop: "Cultura fictícia B",
        xMm: 3400,
        yMm: 600,
        widthMm: 2200,
        heightMm: 1800,
        marginMm: 200,
        columnSpacingMm: 600,
        rowSpacingMm: 700,
        color: "plum",
      },
      {
        id: "ficticio-c",
        label: "Canteiro fictício C",
        crop: "Cultura fictícia C",
        xMm: 6200,
        yMm: 600,
        widthMm: 2600,
        heightMm: 1800,
        marginMm: 200,
        columnSpacingMm: 600,
        rowSpacingMm: 700,
        color: "sun",
      },
    ],
  });
}
