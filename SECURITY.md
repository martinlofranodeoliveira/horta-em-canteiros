# Segurança

O Horta em Canteiros é um aplicativo estático. O planejamento permanece na memória da aba e é guardado manualmente em JSON. Não há conta, backend, sincronização ou envio do documento pelo aplicativo. O servidor que hospeda os arquivos possui seu próprio funcionamento e sua própria política de logs.

## Relatar uma vulnerabilidade

Se a opção **Report a vulnerability** estiver disponível na [área de segurança do repositório](https://github.com/martinlofranodeoliveira/horta-em-canteiros/security), use-a para um relato privado. Se ela não estiver habilitada, abra uma issue solicitando um canal privado de contato, sem publicar a exploração, arquivos sensíveis ou dados pessoais.

Inclua a revisão afetada, o ambiente, o impacto observado e passos mínimos para reproduzir com dados fictícios. Aguarde a combinação de um canal privado antes de enviar um arquivo de exploração. Não há prazo de resposta ou suporte a versões antigas prometido neste documento; correções devem ser avaliadas na versão atual do código.

## Fronteiras do aplicativo

- JSON importado é tratado como entrada não confiável. O motor limita tamanho, profundidade, nós, chaves, tipos, medidas, quantidade de canteiros e posições; chaves duplicadas e conteúdo adicional são recusados.
- A importação mostra uma prévia e exige confirmação antes de substituir o plano. Uma leitura antiga não deve substituir uma edição mais recente.
- Exportações SVG escapam textos e não incluem scripts, URLs ou conteúdo externo. O CSV protege textos contra interpretação como fórmulas.
- A verificação offline monta a fonte e as dependências somente para leitura, sem rede, pasta pessoal ou credenciais, e confere hashes antes e depois. Ela requer os mecanismos de isolamento do Linux e não oferece fallback sem sandbox.

Essas medidas descrevem o comportamento esperado do projeto e não constituem uma auditoria de segurança independente. O JSON completo, o SVG e o CSV podem conter os nomes e identificações digitados pela pessoa usuária; revise esses arquivos antes de compartilhá-los. Uma aba fechada ou recarregada não recupera o plano: conserve seu JSON em um local apropriado.
