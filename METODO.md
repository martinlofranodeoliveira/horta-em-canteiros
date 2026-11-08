# Método geométrico

O Horta em Canteiros representa um terreno retangular, canteiros retangulares alinhados aos eixos e centros em uma grade regular. Todas as medidas e os espaçamentos vêm de quem usa a ferramenta. Os cálculos não expressam recomendações agronômicas.

## Unidade e referência

O documento JSON e o motor usam **milímetros inteiros**; a interface recebe e apresenta **centímetros**. Um décimo de centímetro corresponde a 1 mm. Não há conversão a partir de pixels nem arredondamento de medidas geométricas.

A origem é o canto superior esquerdo do terreno. X cresce para a direita; Y cresce para baixo. Um canteiro começa em `(xMm, yMm)` e termina em `(xMm + widthMm, yMm + heightMm)`.

## Contar colunas e linhas

Para uma dimensão `d`, um recuo `m` e um espaçamento `s`, em milímetros:

```text
se d − 2m < 0: quantidade = 0
caso contrário: quantidade = floor((d − 2m) / s) + 1
```

A largura usa `columnSpacingMm` para obter as colunas. O comprimento usa `rowSpacingMm` para obter as linhas. O total do canteiro é `colunas × linhas`. Se qualquer dimensão comportar zero centros, o total é zero. Um recuo grande é válido, mesmo quando resulta em zero posições.

Exemplo apenas aritmético: largura de 120 cm, comprimento de 200 cm, recuo de 15 cm e espaçamentos de 30 cm em ambos os eixos dão:

```text
colunas = floor((1200 − 2 × 150) / 300) + 1 = 4
linhas  = floor((2000 − 2 × 150) / 300) + 1 = 6
total   = 4 × 6 = 24 posições
```

Essas medidas são fictícias e não sugerem espécie ou técnica de cultivo.

## Posicionar os centros

Para coluna `c` e linha `r`, contadas a partir de zero:

```text
x = xMm + marginMm + c × columnSpacingMm
y = yMm + marginMm + r × rowSpacingMm
```

A primeira posição fica exatamente no recuo informado. A grade avança a partir dessa posição e deixa a sobra na borda final, sem centralização. No exemplo acima, os centros em X ficam a 15, 45, 75 e 105 cm do início do canteiro; em Y, a 15, 45, 75, 105, 135 e 165 cm. A sobra depois do último centro em Y é de 35 cm.

Recuo zero é permitido. Quando o espaçamento divide exatamente a dimensão, a fórmula inclui centros nas duas bordas. O desenho representa centros pontuais, sem diâmetro, copa ou espaço de circulação interno.

O motor devolve pontos em coordenadas globais, percorrendo primeiro cada linha da esquerda para a direita e depois a linha seguinte. Os pontos não são gerados quando o total do canteiro é zero.

## Representação da planta

O aplicativo e o SVG exportado usam `renderSvgPlate`, de `src/plate.js`, sem alterar a geometria do motor. Os círculos representam centros e ficam sem rótulos dentro dos canteiros. Seus tamanhos visuais não representam diâmetro de plantas.

A legenda externa, colocada após o terreno no SVG, contém nome, cultura, origem X/Y em centímetros, dimensões e contagem de cada canteiro. Os textos quebram em linhas sem truncamento; a altura do arquivo se adapta ao conteúdo. A interface apresenta a legenda equivalente na lista HTML e o download conserva a legenda completa no SVG.

O `renderSvg` original de `src/engine.js` continua disponível como apresentação compacta v1, com rótulos nos canteiros. A diferença entre os renderizadores é de apresentação: medidas, validação, contagem e coordenadas seguem o mesmo [contrato de API](API.md).

## Caber no terreno

Cada canteiro precisa satisfazer:

```text
xMm ≥ 0
yMm ≥ 0
xMm + widthMm ≤ site.widthMm
yMm + heightMm ≤ site.heightMm
```

Nenhum recuo de circulação é exigido entre um canteiro e o limite externo do terreno. Se ele for necessário no projeto real, deve ser incorporado às posições e dimensões informadas.

## Corredor entre dois canteiros

Para os canteiros A e B e o corredor mínimo `g`, basta que pelo menos uma destas condições seja verdadeira:

```text
A.x + A.largura + g ≤ B.x
B.x + B.largura + g ≤ A.x
A.y + A.comprimento + g ≤ B.y
B.y + B.comprimento + g ≤ A.y
```

Isso verifica uma separação horizontal ou vertical entre retângulos alinhados aos eixos. Com `g = 0`, bordas podem se tocar; áreas não podem se sobrepor.

A regra não mede a distância euclidiana entre cantos. Por exemplo, duas separações de 30 cm, uma em X e outra em Y, resultam em aproximadamente 42,4 cm na diagonal. Ainda assim, um corredor exigido de 40 cm é recusado: nenhum dos eixos oferece 40 cm. Essa escolha conservadora torna a regra explícita e reproduzível.

## Áreas

```text
área do terreno = largura do terreno × comprimento do terreno
área de canteiros = soma(largura × comprimento de cada canteiro)
área fora dos canteiros = área do terreno − área de canteiros
```

O motor devolve essas áreas em mm²; a interface as apresenta em m². A área fora dos canteiros inclui qualquer espaço não ocupado por seus retângulos. Ela não calcula caminhos conectados, acessibilidade física ou área útil de circulação.

## Limites e erros

O limite é de 40 canteiros, 20.000 posições no total e 100 m por lado do terreno. O espaçamento mínimo é 10 mm; o recuo pode ser zero. A [API](API.md) lista todos os intervalos e os limites do JSON.

Uma proposta inválida é rejeitada inteira, sem reduzir dimensões, deslocar canteiros ou alterar espaçamentos automaticamente. O plano aplicado é preservado e o formulário pode ser corrigido. O limite de posições é verificado antes de alocar os pontos.

## O que conferir fora da ferramenta

A planta não modela relevo, obstáculos, insolação, drenagem, solo, irrigação, crescimento, sazonalidade, produtividade ou normas locais. Confira as medidas e condições do local antes de executar o planejamento. Os nomes de culturas são texto livre e não mudam o cálculo.
