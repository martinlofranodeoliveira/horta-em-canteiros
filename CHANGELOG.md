# Histórico de mudanças

As versões registram mudanças de comportamento do Horta em Canteiros. A presença de uma versão neste arquivo não atesta publicação, deploy ou resultado de CI.

## Próxima versão

- Novo módulo `src/plate.js`, com `renderSvgPlate(plan)` para a planta do aplicativo e a exportação SVG.
- Centros sem rótulos dentro dos canteiros e legenda externa com nomes, culturas, origem X/Y, dimensões e contagens; quebras de linha sem truncamento e altura adaptativa.
- Lista HTML equivalente à legenda na interface; o SVG baixado mantém a legenda completa.
- `renderSvg` compacto, demais exports do motor e documento JSON v1 preservados por compatibilidade.

## 1.0.0 — 2026-11-08

Primeira implementação do planejador geométrico:

- Terreno e canteiros retangulares com medidas informadas em centímetros e motor em milímetros inteiros.
- Grade de centros, contagem de posições e corredor por separação horizontal ou vertical.
- Documento JSON v1, validação de limites e exportações vetoriais SVG e de resumo CSV.
- Editor em português, seleção pela planta ou lista, rascunhos aplicados de forma atômica e histórico de até 20 estados na sessão.
- Importação de JSON com prévia e confirmação; persistência manual por download, sem salvamento automático.
- Exemplo fictício, recursos locais, código MIT e atribuições de terceiros documentadas.
- Procedimento de verificação e construção em sandbox Linux, separado da revisão no navegador.
