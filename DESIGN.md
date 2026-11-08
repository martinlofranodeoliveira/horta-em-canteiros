---
name: Horta em Canteiros
description: Quadro de planejamento com medidas, posições e arquivos portáveis.
colors:
  ink: "#153e3e"
  sub: "#4b6266"
  ground: "#eef4f5"
  sheet: "#ffffff"
  line: "#c4d4d5"
  control-line: "#789795"
  accent: "#246049"
  accent-hover: "#184b38"
  control-hover: "#e3efeb"
  soft: "#d2e8da"
  error: "#9b283d"
  focus: "#7551b3"
  selection: "#bde2cb"
  row-selected: "#dcebe4"
  swatch-plum: "#e5d9ec"
  swatch-sun: "#f4e1a2"
  swatch-sky: "#cbe3ee"
  swatch-clay: "#edc7b6"
  swatch-slate: "#dae0e6"
  plot-ground: "#f8f6ec"
  plot-line: "#304d40"
  plot-text: "#213b30"
  plot-leaf-fill: "#e1eddb"
  plot-leaf-ink: "#3b633d"
  plot-plum-fill: "#ece1ef"
  plot-plum-ink: "#754e7c"
  plot-sun-fill: "#fff0c7"
  plot-sun-ink: "#8e681d"
  plot-sky-fill: "#dfedf4"
  plot-sky-ink: "#376780"
  plot-clay-fill: "#f3dfd4"
  plot-clay-ink: "#935c42"
  plot-slate-fill: "#e5e8ea"
  plot-slate-ink: "#53616c"
typography:
  display:
    fontFamily: "Atkinson, sans-serif"
    fontSize: "clamp(26px, 2.4vw, 34px)"
    fontWeight: 750
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Atkinson, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Atkinson, sans-serif"
    fontSize: "19px"
    fontWeight: 700
  body:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    lineHeight: 1.5
  label:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "13px"
    fontWeight: 620
  caption:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "12px"
rounded:
  control: "6px"
  disclosure: "5px"
  swatch: "2px"
  square: "0"
spacing:
  control-y: "8px"
  control-x: "13px"
  field-x: "10px"
  field-gap: "9px"
  toolbar-gap: "8px"
  inspector: "19px"
  workspace-gap: "22px"
  desktop-gutter: "30px"
  mobile-gutter: "17px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  button-danger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.error}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  inspector:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "{spacing.inspector}"
  bed-row:
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "12px 9px"
  bed-row-selected:
    backgroundColor: "{colors.row-selected}"
  plot:
    backgroundColor: "{colors.plot-ground}"
    textColor: "{colors.plot-text}"
    rounded: "{rounded.square}"
---

# Design System: Horta em Canteiros

## Overview

**Creative North Star: "Quadro de planejamento do mutirão"**

O sistema construído organiza uma ferramenta de medidas como um quadro contínuo: fundo azul muito claro, tinta verde profunda, fichas brancas e linhas que separam ações, formulário, planta e lista. A expressão vem da planta vetorial e da tipografia legível; o conteúdo operacional ocupa o espaço principal.

A interface serve ao planejamento doméstico e comunitário em português. Medidas, coordenadas e contagens ficam próximas do desenho, enquanto a identificação de cada canteiro continua disponível em texto. A direção registrada no primeiro comentário de `index.html` é o candidato 4, seed `a43a1f6c`, implementado diretamente em HTML, CSS e JavaScript nesta sessão; isso não estabelece uma preferência permanente do usuário.

**Key Characteristics:**

- Quadro claro com superfícies brancas e separadores finos.
- Títulos em Atkinson e controles na fonte do sistema.
- Planta geométrica com centros livres de texto e lista associada.
- Cor, contorno e texto combinados para identificar seleção e canteiros.
- Mudança direta de estado, foco visível e controles nativos.

Este documento registra o código final, não uma imagem de referência aprovada. As capturas de referência estão em [editor desktop](docs/editor-desktop.jpg) e [editor mobile](docs/editor-mobile.jpg). O veredito final foi `ship` apenas para F1–F3: centros desobstruídos com legenda externa no SVG, menu de arquivo contido em telas estreitas e link da LOFRANO somente textual. Não houve nova aprovação integral da superfície, comp de imagem aprovada nem QUALITY BAR de catálogo. A única execução do detector ficou `DEGRADED` por módulos ausentes; a transição de largura foi removida. Isso não equivale a uma aprovação completa pelo detector. O sidecar local `.impeccable/design.json`, ignorado pelo Git, amplia este registro com exemplos e metadados.

## Colors

A paleta combina azuis muito claros e verdes profundos no editor; a planta usa uma folha de tom mais quente e seis pares próprios de preenchimento e traço. O frontmatter é a referência normativa dos valores; `src/styles.css` e `src/engine.js` são as fontes da implementação.

### Primary

- **Tinta verde profunda** (`ink`): texto principal, contorno da seleção na planta e identidade do cabeçalho.
- **Verde de ação** (`accent`): ação principal, links e cursor de texto; `accent-hover` escurece o botão ao apontar.
- **Verde suave** (`soft`, `control-hover`, `row-selected`, `selection`): amostra Folha, resposta dos controles, linha selecionada e seleção de texto, respectivamente.

### Secondary

As amostras da lista usam `soft` e os tokens `swatch-plum`, `swatch-sun`, `swatch-sky`, `swatch-clay` e `swatch-slate`. São etiquetas de identificação; a lista também informa nome, cultura, medidas e origem.

A planta e o SVG exportado usam os pares `plot-leaf-*`, `plot-plum-*`, `plot-sun-*`, `plot-sky-*`, `plot-clay-*` e `plot-slate-*`. Cada par combina preenchimento claro com traço e pontos mais escuros. As amostras HTML e os preenchimentos SVG são valores distintos na implementação; não os trate como aliases.

### Neutral

- **Fundo azul claro** (`ground`): fundo contínuo da página.
- **Folha branca** (`sheet`): ficha de edição, campos, menu e superfície em torno da planta.
- **Texto auxiliar** (`sub`): unidades, explicações, coordenadas e metadados.
- **Linhas frias** (`line`, `control-line`): divisões da página e limites dos campos e botões.
- **Folha da planta** (`plot-ground`, `plot-line`, `plot-text`): terreno, cotas e textos fora dos canteiros.

O erro usa `error` com fundo rosa claro e borda própria. O foco usa `focus`, um violeta reservado à navegação por teclado.

**The Identification Rule.** A cor acompanha a identificação textual; selecionar um canteiro também muda sua linha e seu contorno na planta.

## Typography

**Display Font:** Atkinson Hyperlegible Next, registrada no CSS como `Atkinson`, com fallback `sans-serif`.

**Body Font:** pilha de fontes do sistema definida no frontmatter. O tamanho base permanece no padrão do navegador; o CSS não fixa um tamanho global.

A fonte Atkinson é servida do próprio projeto em [arquivo TTF](assets/fonts/atkinson-hyperlegible-next-variable.ttf), com pesos variáveis de 200 a 800 e `font-display: swap`. A [SIL Open Font License 1.1](assets/fonts/OFL-Atkinson-Hyperlegible-Next.txt) acompanha o arquivo. Não há serviço externo de fontes. O CSS também define `font-synthesis: none`.

### Hierarchy

- **Display:** nome do produto no cabeçalho, com peso forte, entrelinha compacta e leve aproximação das letras, conforme `display`.
- **Headline:** nome do planejamento na planta, conforme `headline`; em telas até 760px, reduz para 23px.
- **Title:** título da ficha, conforme `title`. A confirmação usa 21px; a explicação final usa 24px com entrelinha 1,2.
- **Body:** texto e controles em fonte do sistema, com entrelinha global 1,5. Explicações operacionais usam 13–14px; os parágrafos do método têm largura máxima de 75ch.
- **Label:** rótulos de campos, com peso 620. Botões usam peso 650; legendas de grupos usam 14px e peso 700.
- **Caption:** ajuda, origens X/Y e contagens compactas. Campos, resumo e contagens usam números tabulares.

## Layout

O cabeçalho, o conteúdo e o rodapé têm largura máxima de 1500px, centralização automática e margens laterais internas de 30px. A barra de ferramentas quebra em linhas quando necessário e mantém a nota de sessão junto às ações. O aviso ocupa uma linha própria antes da área de trabalho.

No desktop, a área de trabalho é uma grade com ficha lateral de 305px, intervalo de 22px e planta ocupando o restante. A partir de 1500px, a ficha cresce para 330px. A ficha tem 19px de preenchimento; os pares de campos usam duas colunas e intervalo de 9px. As ações da ficha quebram em linha, com o botão principal na largura inteira.

Até 760px, as margens laterais caem para 17px e a composição passa para uma coluna. A planta e sua lista vêm antes da ficha. O controle de visualização ocupa uma linha própria, o cabeçalho da planta pode quebrar, o método passa para uma coluna e o rodapé empilha seus itens. A ficha recebe 18px de preenchimento.

A planta ajusta sua largura ao espaço disponível. A ampliação altera imediatamente a largura para 150% ou 200%, com rolagem dentro da região da planta. No desktop, o SVG tem limites de altura de 330–540px multiplicados pelo zoom; no mobile, 260–420px. O menu de arquivo é ancorado à barra no mobile e usa `min(290px, 100%)`, mantendo sua caixa dentro do espaço disponível.

**The Coordinate Rule.** Preserve a escala e a origem superior esquerda: X cresce para a direita, Y para baixo. A lista mantém a origem X/Y junto às medidas de cada canteiro.

## Elevation & Depth

A página usa superfícies planas e divisões de um pixel. A ficha e a área da planta não têm sombra. A única sombra de interface é a do menu de arquivo (`0 5px 22px #153e3e0c`), que distingue o painel temporário sobre o conteúdo. O menu usa empilhamento local; a confirmação permanece no fluxo da página, acima da área de trabalho.

## Shapes

As folhas, a ficha, a planta, as linhas da lista e o painel de confirmação têm cantos retos. Campos e botões têm curva discreta de 6px; o resumo do menu usa 5px e as amostras de cor usam 2px. Os centros de plantio são círculos simbólicos dentro de retângulos em escala, sem ilustrações de plantas.

## Components

### Buttons

Botões são compactos, com altura mínima de 42px, borda de um pixel e preenchimento de 8px por 13px. A ação principal usa verde de ação e texto branco. A secundária usa branco e tinta verde profunda. Excluir canteiro mantém a estrutura secundária com texto de erro. O estado desabilitado usa opacidade 0,52 e cursor `not-allowed`.

O apontador muda o fundo sem animação. No mobile, os botões da barra usam 12px e preenchimento de 7px por 10px. Na ficha, as ações secundárias usam 12px e preenchimento de 6px.

### Inputs / Fields

Campos e seletores usam fundo branco, borda de um pixel, altura mínima de 42px e preenchimento de 8px por 10px. Medidas aparecem em centímetros, com rótulos persistentes acima dos campos e ajuda antes do grupo. O foco não depende de placeholder. A mensagem de edição pendente ocupa espaço abaixo dos campos; erros aparecem em bloco próprio com texto e contraste de superfície.

### Navigation

A barra de ações é horizontal e flexível. `details` e `summary` nativos abrem o menu de arquivo e o grupo de terreno; o seletor de arquivos também é nativo. O menu aberto é uma grade branca de 290px, com borda, sombra discreta, preenchimento de 14px e intervalos de 8px. Os links do cabeçalho e rodapé são texto sublinhado, sem glifo de seta. O link de salto aparece ao receber foco.

### Ficha e confirmação

A ficha é uma folha branca com borda fria. A confirmação de troca ou exclusão usa um painel verde claro, borda mais escura, título Atkinson e ações explícitas. Permanece no fluxo, sem overlay nem modal visual. A ajuda e as mensagens acompanham os controles a que se referem.

### Planta e lista associada

A planta tem terreno retangular, cotas externas, canteiros coloridos e centros de plantio circulares. Os centros ficam livres de rótulos. Na interface, a lista HTML é a legenda interativa: cada linha combina amostra, nome, cultura, dimensões, origem X/Y, contagem e colunas por linhas. A seleção usa fundo verde claro na linha e contorno verde profundo de 3px na planta; o foco do canteiro usa contorno violeta de 4px, ambos sem escalar com o zoom.

No SVG exportado, a legenda externa inclui nome, cultura, medidas, origens X/Y e contagem para todos os canteiros. Ela amplia a altura do documento e quebra textos longos fora da geometria. O círculo é um marcador simbólico, com raio limitado pela camada de apresentação; seu centro continua na coordenada calculada. A legenda não é desenhada dentro dos canteiros.

### Foco, seleção e movimento

Botões, campos, seletores, resumos, links e regiões com `tabindex` recebem contorno violeta de 3px com afastamento de 3px em `:focus-visible`. Os canteiros SVG usam o contorno específico descrito acima. Os controles preservam elementos nativos e a seleção de texto recebe verde claro com tinta verde profunda.

A implementação final não tem transições ou animações. O zoom muda diretamente, sem transição de largura. A regra `prefers-reduced-motion: reduce` também desativa transições e animações e força rolagem automática.

## Do's and Don'ts

### Do:

- **Do** manter Atkinson nos títulos e a fonte do sistema nos controles e textos operacionais.
- **Do** manter nomes, medidas, origens X/Y e contagens disponíveis na lista associada à planta.
- **Do** preservar centros e retângulos em escala e deslocar as anotações para fora da geometria.
- **Do** combinar cor com texto e contorno nos estados de identificação e seleção.
- **Do** manter foco visível, controles nativos e a planta antes da ficha em telas estreitas.

### Don't:

- **Don't** colocar rótulos sobre os centros de plantio.
- **Don't** substituir a lista por amostras de cor sem identificação textual.
- **Don't** ampliar o menu de arquivo além do espaço disponível na barra em telas estreitas.
- **Don't** introduzir animação de largura no zoom ou remover a regra de movimento reduzido.
- **Don't** apresentar círculos simbólicos como tamanho real de plantas ou como recomendação de cultivo.
