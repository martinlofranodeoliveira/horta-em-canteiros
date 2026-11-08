# Contribuir

Obrigado por ajudar a tornar o Horta em Canteiros claro e verificável. O escopo é planejamento geométrico com medidas fornecidas pela pessoa usuária. Propostas de aconselhamento agronômico, contas, telemetria ou persistência automática precisam ser discutidas como mudanças de produto antes da implementação.

## Preparar o ambiente

Para usar ou revisar a interface, sirva a raiz com Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra [http://127.0.0.1:8000](http://127.0.0.1:8000). Não é preciso instalar dependências para esse uso.

As ferramentas de desenvolvimento requerem Node.js 22 ou superior. Instale as versões do lockfile sem executar scripts de instalação:

```sh
npm ci --ignore-scripts
```

## Verificar uma alteração

Em Linux, a verificação isolada requer Python 3, `bubblewrap` (`bwrap`), `setpriv`, um executável Node e `node_modules` já preparado. Use caminhos absolutos:

```sh
python3 scripts/check-offline.py \
  --node /caminho/absoluto/para/node \
  --deps /caminho/absoluto/para/horta-em-canteiros/node_modules
```

O script seleciona somente os arquivos públicos previstos, copia a fonte para uma área temporária e monta fonte e dependências como somente leitura na sandbox. Executa sem rede, pasta pessoal, credenciais ou capacidades efetivas; verifica hashes da fonte, dependências e Node antes e depois. O processo filho realiza as verificações e a construção, e só o sucesso publica o resultado local em `dist/`.

O verificador não instala pacotes nem oferece execução sem isolamento quando faltam recursos de sandbox. Registre a saída real e os eventuais impedimentos de ambiente; não trate uma tentativa que não executou os checks como aprovação.

Revise também no navegador, no tamanho de tela afetado pela mudança. Para alterações da interface, confira teclado, lista equivalente à planta, mensagens de erro, rascunhos preservados, confirmação de importação e downloads. A sandbox automatizada não atesta essa revisão visual.

## Regras do projeto

- Preserve a separação entre o motor ESM sem DOM e a interface. Geometria usa milímetros inteiros; pixels servem apenas à visualização.
- Valide uma alteração inteira antes de trocar o plano aplicado. Não ajuste medidas ou descarte rascunhos silenciosamente.
- Preserve o documento JSON v1 e suas chaves exatas. Mudanças incompatíveis exigem uma estratégia explícita de versão e migração.
- Mantenha importação com validação, prévia e confirmação. JSON é o meio de persistência manual; qualquer outra persistência precisa ser uma decisão explícita.
- Não acrescente recursos remotos ao runtime. Preserve exports SVG sem conteúdo ativo e CSV com proteção contra fórmulas.
- Use exemplos fictícios e não inclua dados pessoais, credenciais, arquivos locais privados ou resultados privados de aceitação.
- Inclua atribuição e licença compatível para qualquer recurso incorporado. A fonte tipográfica conserva a SIL OFL 1.1.
- Atualize [API.md](API.md), [METODO.md](METODO.md) e [CHANGELOG.md](CHANGELOG.md) quando o comportamento documentado mudar.

## Enviar uma contribuição

Abra uma issue ou pull request no [repositório do projeto](https://github.com/martinlofranodeoliveira/horta-em-canteiros). Descreva o problema concreto, o comportamento esperado, a alteração e a verificação realmente executada. Para bugs, prefira um JSON fictício mínimo que reproduza o problema. Para vulnerabilidades, siga [SECURITY.md](SECURITY.md).

As contribuições ao código e à documentação são recebidas sob a [licença MIT](LICENSE). Ao redistribuir a fonte Atkinson Hyperlegible Next, preserve sua licença própria e os avisos correspondentes.

## Construção e publicação

O construtor em `scripts/build.mjs` copia os arquivos estáticos necessários para um diretório novo. A verificação offline administra sua própria saída e substitui `dist/` somente após sucesso. Uma construção local, uma verificação automatizada ou uma revisão de navegador são evidências distintas; registre cada uma sem presumir as outras.

O destino previsto é GitHub Pages em [martinlofranodeoliveira.github.io/horta-em-canteiros/](https://martinlofranodeoliveira.github.io/horta-em-canteiros/). Antes de uma publicação, confira o conteúdo efetivamente incluído, os avisos de licença, a execução atual da CI e os recursos relativos sob esse subcaminho. Nenhum arquivo de controle, dado privado ou dependência de desenvolvimento deve acompanhar o site estático.
