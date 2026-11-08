# API do motor e documento JSON v1

O módulo ESM [`src/engine.js`](src/engine.js) não depende de DOM, navegador ou pacotes de execução. O módulo separado [`src/plate.js`](src/plate.js) oferece o renderizador SVG recomendado para o aplicativo e para exportação. As funções rejeitam entradas inválidas com `Error`; as funções que recebem documentos não modificam os argumentos. A geometria usa milímetros inteiros.

```js
import {
  LIMITS,
  parseCentimeters,
  formatCentimeters,
  normalizePlan,
  parsePlan,
  serializePlan,
  layoutPlan,
  renderSvg,
  renderCsv,
  createExample,
} from "./src/engine.js";

import { renderSvgPlate } from "./src/plate.js";
```

## Exports

| Export                   | Entrada               | Saída                                                        |
| ------------------------ | --------------------- | ------------------------------------------------------------ |
| `LIMITS`                 | —                     | Limites públicos do motor                                    |
| `parseCentimeters(text)` | String de centímetros | Inteiro em milímetros                                        |
| `formatCentimeters(mm)`  | Inteiro em milímetros | String de centímetros, sem unidade                           |
| `normalizePlan(value)`   | Objeto de documento   | Novo documento canônico validado                             |
| `parsePlan(text)`        | String JSON           | Novo documento canônico validado                             |
| `serializePlan(plan)`    | Objeto de documento   | JSON canônico com indentação de dois espaços e newline final |
| `layoutPlan(plan)`       | Objeto de documento   | Plano validado, grades, pontos e totais                      |
| `renderSvg(plan)`        | Objeto de documento   | SVG compacto v1, mantido por compatibilidade                 |
| `renderCsv(plan)`        | Objeto de documento   | Resumo CSV em string                                         |
| `createExample()`        | —                     | Novo documento válido, com três canteiros fictícios          |

`LIMITS` contém `maxBeds: 40`, `maxPlants: 20000`, `maxBytes: 262144` e `maxSideMm: 100000`.

O export adicional `renderSvgPlate(plan)`, em `src/plate.js`, recebe o mesmo documento e retorna uma string SVG autossuficiente com legenda externa e altura adaptativa. Ele usa a validação e a geometria do motor; o formato JSON v1 e os exports originais de `src/engine.js` permanecem iguais.

## Centímetros e milímetros

`parseCentimeters` recebe somente strings de 1 a 16 caracteres. Aceita espaços externos, dígitos ASCII, zeros iniciais e um separador decimal, ponto ou vírgula, com no máximo uma casa decimal. Não aceita sinal, expoente, separador de milhar, unidade, campo vazio ou mais de uma casa decimal. O resultado precisa estar entre 0 e 100.000 mm.

```js
parseCentimeters("12,5"); // 125
parseCentimeters(" 012.5 "); // 125
parseCentimeters("0"); // 0
formatCentimeters(125); // '12,5'
formatCentimeters(120); // '12'
```

`formatCentimeters` recebe um inteiro seguro entre 0 e 100.000, rejeita `-0` e usa vírgula apenas quando a casa decimal é diferente de zero. Um valor aceito pela conversão ainda precisa atender ao intervalo do campo em que será usado: por exemplo, espaçamento zero é inválido.

## Documento v1

As chaves são exatas. Campos desconhecidos ou ausentes são erros; números não são convertidos a partir de strings ou booleanos.

```json
{
  "version": 1,
  "name": "Plano fictício",
  "site": {
    "widthMm": 6000,
    "heightMm": 4000,
    "gapMm": 500
  },
  "beds": [
    {
      "id": "canteiro-1",
      "label": "Canteiro demonstrativo",
      "crop": "Identificação fictícia",
      "xMm": 500,
      "yMm": 500,
      "widthMm": 1200,
      "heightMm": 2000,
      "marginMm": 150,
      "columnSpacingMm": 300,
      "rowSpacingMm": 300,
      "color": "leaf"
    }
  ]
}
```

| Objeto/campo                      | Regra                                                             |
| --------------------------------- | ----------------------------------------------------------------- |
| Raiz                              | Exatamente `version`, `name`, `site`, `beds`                      |
| `version`                         | Número `1`                                                        |
| `name`                            | Texto não vazio, até 80 pontos Unicode                            |
| `site`                            | Exatamente `widthMm`, `heightMm`, `gapMm`                         |
| `site.widthMm`, `site.heightMm`   | Inteiros de 100 a 100.000                                         |
| `site.gapMm`                      | Inteiro de 0 a 5.000                                              |
| `beds`                            | Array denso com 0 a 40 canteiros                                  |
| Canteiro                          | Exatamente as 11 chaves mostradas no exemplo                      |
| `id`                              | Único no plano; `/^[a-z][a-z0-9-]{0,31}$/`                        |
| `label`                           | Texto não vazio, até 60 pontos Unicode                            |
| `crop`                            | Texto não vazio, até 80 pontos Unicode                            |
| `xMm`, `yMm`                      | Inteiros de 0 a 100.000; o canteiro inteiro deve caber no terreno |
| `widthMm`, `heightMm`             | Inteiros de 100 a 50.000                                          |
| `marginMm`                        | Inteiro de 0 a 25.000                                             |
| `columnSpacingMm`, `rowSpacingMm` | Inteiros de 10 a 10.000                                           |
| `color`                           | `leaf`, `plum`, `sun`, `sky`, `clay` ou `slate`                   |

Os objetos devem ter protótipo `Object.prototype` ou `null`, sem herança personalizada. Arrays precisam ser densos. Todo número deve ser um `Number` inteiro seguro; `NaN`, infinitos, `-0`, booleanos e strings numéricas são rejeitados.

Os textos `name`, `label` e `crop` recebem `trim` externo e preservam espaços internos. O limite considera pontos Unicode após o `trim`. São rejeitados controles C0/C1, substitutos UTF-16 isolados e U+2028/U+2029.

## Validação e JSON

`normalizePlan` retorna uma cópia canônica na ordem dos canteiros recebidos. Valida contenção, corredor e limite total de posições antes de gerar coordenadas. Não corrige silenciosamente um documento. Um recuo maior que metade de um lado é permitido e pode resultar em zero posições.

`parsePlan` recebe uma string e limita seu tamanho a **262.144 bytes em UTF-8**. Rejeita BOM, sintaxe JSON inválida ou conteúdo adicional, chaves duplicadas em qualquer objeto — incluindo grafias equivalentes por escapes —, profundidade maior que 12, mais de 4.000 nós e valores numéricos não finitos. Depois aplica as regras de `normalizePlan`.

`serializePlan` valida e retorna JSON com indentação de dois espaços e `\n` final. Também aplica o limite de bytes à saída. O ciclo `parsePlan(serializePlan(plan))` preserva a semântica do documento.

## Layout

```js
const result = layoutPlan(plan);
// {
//   plan,
//   beds: [{ id, columns, rows, count, points: [{ xMm, yMm }, ...] }],
//   totalPlants,
//   bedAreaMm2,
//   siteAreaMm2,
//   freeAreaMm2
// }
```

`plan` é a cópia normalizada. `beds` mantém a ordem do documento. Cada ponto usa coordenadas globais e a sequência percorre primeiro as colunas de uma linha e depois a linha seguinte. Se `count` for zero, `points` é vazio, mesmo que uma das dimensões tenha colunas ou linhas positivas.

Para uma dimensão `d`, recuo `m` e espaçamento `s`, a quantidade é zero se `d - 2*m < 0`; caso contrário, é `floor((d - 2*m) / s) + 1`. Os primeiros centros ficam em `(xMm + marginMm, yMm + marginMm)`. A sobra fica na borda final.

O corredor exige separação suficiente em pelo menos um eixo. Não usa distância euclidiana entre cantos e não é exigido contra a borda externa. As áreas estão em mm²; `freeAreaMm2` é a área do terreno menos as áreas dos retângulos dos canteiros. Veja o [método completo](METODO.md).

## SVG recomendado: `renderSvgPlate`

```js
const svg = renderSvgPlate(plan);
// Grave a string como UTF-8 em um arquivo .svg.
```

`renderSvgPlate` mantém os retângulos e os centros nas coordenadas calculadas pelo motor. Não insere rótulos dentro dos canteiros. Depois do terreno, uma legenda externa apresenta, para cada canteiro, nome, cultura, origem X/Y em centímetros, dimensões e contagem de posições. Os textos quebram em linhas sem truncamento, e a altura do SVG cresce para acomodar a legenda completa. Canteiros sem posições também aparecem no desenho e na legenda.

O resultado é standalone, sem DOM ou recursos remotos. O aplicativo usa esse renderizador para a planta e para o download. Na interface, a lista HTML apresenta a legenda equivalente; a exportação mantém a legenda no próprio SVG.

## SVG compacto v1: `renderSvg`

`renderSvg` valida o plano e devolve um SVG standalone com dimensões proporcionais e `viewBox="-300 -650 largura+600 altura+1100"`, em que largura e altura são as medidas do terreno em mm. O resultado inclui terreno, todos os canteiros, centros, nomes, identificações, total e cotas com unidade declarada. Canteiros sem posições continuam visíveis.

Este formato compacto, com rótulos nos canteiros, permanece disponível por compatibilidade com a API v1. Para a apresentação com legenda externa, use `renderSvgPlate`.

Os dois exportadores escapam textos e usam uma paleta fixa. Não incluem URLs, imports, scripts, `foreignObject`, elemento `style` ou atributos de evento `on*`. As strings podem ser gravadas como UTF-8 com extensão `.svg`; nenhum renderizador precisa de DOM para gerá-las.

## CSV

`renderCsv` valida o plano e retorna uma linha por canteiro, separada por CRLF, com cabeçalho exato:

```text
canteiro,cultura,colunas,linhas,posicoes,x_cm,y_cm,largura_cm,altura_cm,espacamento_colunas_cm,espacamento_linhas_cm,margem_cm
```

O formato segue o escape RFC 4180: textos entre aspas duplas e aspas internas duplicadas. Medidas usam centímetros com ponto decimal. Textos que, após espaços em branco iniciais, começam por `=`, `+`, `-`, `@`, tabulação, CR ou LF recebem um apóstrofo de proteção antes do texto. Isso evita interpretar rótulos como fórmulas ao abrir o CSV em planilhas.

Um plano sem canteiros produz apenas o cabeçalho e CRLF. O CSV não contém coordenadas individuais de centros; use JSON para guardar o plano completo.

## Exemplo fictício

`createExample()` devolve uma nova estrutura válida a cada chamada, rotulada como fictícia, com três canteiros e um corredor explícito. Nomes e medidas não constituem indicação de cultura, espaçamento ou rendimento.
