# Horta em Canteiros

Planeje canteiros retangulares em escala, confira corredores e conte posições de plantio a partir das medidas que você informar. Leve o plano em JSON, a planta vetorial em SVG ou um resumo em CSV.

Projeto da **LOFRANO TECNOLOGIA**, com código sob a [licença MIT](LICENSE), interface em português e funcionamento no navegador, sem dependências de execução, conta ou backend.

[Abrir o editor no navegador](https://martinlofranodeoliveira.github.io/horta-em-canteiros/) · [Código e contribuições](https://github.com/martinlofranodeoliveira/horta-em-canteiros) · [Testes e publicação](https://github.com/martinlofranodeoliveira/horta-em-canteiros/actions)

![Editor com três canteiros e centros de plantio em um exemplo fictício](docs/editor-desktop.jpg)

[Ver a interface no celular](docs/editor-mobile.jpg). As capturas usam somente dados fictícios.

## Leia primeiro

Esta é uma ferramenta de **geometria**, sem aconselhamento agronômico. Ela não recomenda espécies, espaçamentos, épocas, irrigação, produtividade ou condições de cultivo. As culturas e medidas do exemplo são fictícias. Um ponto na planta representa um centro de plantio, sem representar o tamanho final de uma planta ou garantir seu desenvolvimento.

O planejamento fica **somente na memória da aba**. Não há salvamento automático, IndexedDB, sincronização ou recuperação após recarregar ou fechar a página. Use **Guardar JSON** e confira se o navegador concluiu o download antes de sair. O aplicativo não envia o planejamento a um servidor; a hospedagem serve os arquivos estáticos da página.

## Abrir localmente

Não é preciso instalar pacotes para usar o aplicativo. Na pasta do código-fonte, inicie um servidor estático com Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra [http://127.0.0.1:8000](http://127.0.0.1:8000) em um navegador atual. Pare o servidor com `Ctrl+C`. Use o endereço servido em HTTP; os módulos JavaScript não devem ser abertos diretamente com `file://`.

A fonte tipográfica e os demais recursos visuais estão incluídos no projeto. A página carregada não precisa de serviços externos para calcular ou exportar. A primeira carga e cada recarga dependem do servidor estático; o aplicativo não é uma PWA e não instala um service worker.

## Usar o editor

1. Explore o **exemplo fictício** ou abra **Arquivo e exportações → Começar plano vazio** e confirme a substituição.
2. Em **Terreno e nome do plano**, informe largura, comprimento e corredor mínimo. Todas as medidas da interface são em **centímetros**, com ponto ou vírgula e no máximo uma casa decimal. Clique em **Aplicar terreno**.
3. Use **Novo canteiro**. Preencha nome, identificação, posição X/Y, dimensões, espaçamentos e recuo dos centros à borda; depois aplique as medidas. A origem `(0, 0)` fica no canto superior esquerdo: X cresce para a direita e Y para baixo.
4. Selecione canteiros pela planta ou pela lista equivalente. Na planta, `Tab` alcança cada canteiro; `Enter` ou espaço o seleciona. A ampliação altera a visualização, sem alterar as medidas.
5. Use **Guardar JSON** para conservar o plano completo. **Exportar planta SVG** gera o desenho vetorial com legenda externa completa e **Exportar resumo CSV** gera uma linha por canteiro.

Uma edição só passa à planta depois de validada e aplicada. Se uma medida for recusada, o plano anterior continua válido e o formulário permanece preenchido para correção. Aplique ou descarte o rascunho antes de mudar de seleção ou trocar o planejamento. As exportações contêm o plano já aplicado; um rascunho ainda não aplicado fica fora do arquivo.

**Desfazer** e **Refazer** mantêm até 20 estados nesta sessão. A exclusão de um canteiro e a troca por um plano vazio, pelo exemplo ou por um JSON pedem confirmação. Ao abrir JSON, a interface primeiro valida e mostra uma prévia com nome, canteiros e posições. Só **Confirmar substituição** troca o plano; cancelar conserva o atual.

Para experimentar a importação, baixe o [JSON de exemplo fictício](examples/horta-ficticia.json) e use **Arquivo e exportações → Abrir JSON**. O arquivo contém três canteiros e 36 posições demonstrativas, sem dados reais de cultivo.

## Como o cálculo funciona

O motor usa **milímetros inteiros**. Os centros começam no recuo informado, avançam pelo espaçamento de colunas em X e pelo espaçamento de linhas em Y, e deixam a sobra na borda final. A grade não é centralizada automaticamente. Recuo zero é permitido; nesse caso, centros podem ficar sobre as bordas. Espaçamentos são de pelo menos **10 mm (1 cm)**.

Os corredores usam separação horizontal **ou** vertical entre retângulos, segundo os eixos do terreno. A regra é conservadora: não calcula a menor distância euclidiana entre cantos. Não há exigência de corredor contra a borda externa. Com corredor zero, dois canteiros podem tocar bordas, sem sobrepor área.

| Limite                    | Valor                   |
| ------------------------- | ----------------------- |
| Canteiros por plano       | 40                      |
| Posições por plano        | 20.000                  |
| Lado do terreno           | 10 a 10.000 cm          |
| Lado do canteiro          | 10 a 5.000 cm           |
| Corredor entre canteiros  | 0 a 500 cm              |
| Espaçamento entre centros | 1 a 1.000 cm            |
| Recuo                     | 0 a 2.500 cm            |
| Arquivo JSON              | 262.144 bytes (256 KiB) |

Todo canteiro deve caber no terreno. Um recuo que não deixa espaço para centros é válido e resulta em zero posições. A área fora dos canteiros é a área do terreno menos a soma das áreas dos canteiros; ela não é uma medição da área útil de corredores. Veja as fórmulas e exemplos no [método](METODO.md).

## Arquivos e portabilidade

| Formato | Conteúdo                                                           | Uso                                      |
| ------- | ------------------------------------------------------------------ | ---------------------------------------- |
| JSON    | Documento completo e versionado, em milímetros                     | Guardar e reabrir o planejamento         |
| SVG     | Terreno, canteiros e centros, com cotas e legenda externa completa | Imprimir ou editar como desenho vetorial |
| CSV     | Uma linha de resumo por canteiro, com medidas em centímetros       | Conferir em uma planilha                 |

O CSV não contém as coordenadas de cada centro e não substitui o backup JSON. Os números decimais do CSV usam ponto; os textos ficam entre aspas, com proteção contra fórmulas.

O SVG é autossuficiente, sem scripts ou recursos remotos. Os centros ficam livres de rótulos dentro dos canteiros; uma legenda após o terreno registra nomes, culturas, origem X/Y em centímetros, dimensões e contagens. O texto quebra em linhas sem truncamento e a altura do arquivo se adapta à legenda. No editor, a lista HTML apresenta a informação equivalente; o SVG baixado conserva a legenda completa.

O aplicativo e sua exportação usam `renderSvgPlate`, do módulo `src/plate.js`. O `renderSvg` compacto do motor v1 continua disponível por compatibilidade. A [API](API.md) descreve ambos os renderizadores, os formatos e as regras de validação.

## Desenvolvimento e verificação

O desenvolvimento usa **Node.js 22 ou superior** e as dependências de desenvolvimento fixadas no `package-lock.json`. Nenhum desses pacotes é necessário para servir a fonte no navegador. Para preparar as ferramentas, na raiz do projeto:

```sh
npm ci --ignore-scripts
```

A instalação pode acessar o registro de pacotes. A verificação seguinte usa as dependências já existentes e não instala nada. Em Linux, com Python 3, `bubblewrap` (`bwrap`) e `setpriv` disponíveis, passe **caminhos absolutos** para o executável Node e o diretório `node_modules`:

```sh
python3 scripts/check-offline.py \
  --node /caminho/absoluto/para/node \
  --deps /caminho/absoluto/para/horta-em-canteiros/node_modules
```

O verificador executa os checks e a construção em uma sandbox sem rede, sem a pasta pessoal nem credenciais, com fonte e dependências somente para leitura. Confere hashes antes e depois; apenas um resultado bem-sucedido substitui `dist/` pelo site estático construído. Se a sandbox não estiver disponível, ele falha sem executar uma alternativa fora dela. Este procedimento não substitui a revisão visual e por teclado no navegador.

As instruções de contribuição, verificação e publicação estão em [CONTRIBUTING.md](CONTRIBUTING.md). Resultados de CI devem ser conferidos na execução correspondente; não há contagem de testes ou selo de aprovação presumido nesta documentação.

## Documentação e licença

- [Método e limites geométricos](METODO.md)
- [API e formato JSON v1](API.md)
- [Contribuir](CONTRIBUTING.md)
- [Histórico de mudanças](CHANGELOG.md)
- [Segurança](SECURITY.md)
- [Licenças e atribuições de terceiros](THIRD_PARTY_NOTICES.md)

Copyright © 2026 Martin Lofrano — LOFRANO TECNOLOGIA. O código é MIT; a fonte Atkinson Hyperlegible Next conserva sua licença SIL OFL 1.1.
