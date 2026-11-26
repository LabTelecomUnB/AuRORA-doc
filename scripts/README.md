# Capturas do manual

`capture-manual.mjs` abre o frontend real do repositório vizinho `AuRORA` em Playwright e fotografa as telas em `docs/assets/images/manual/`. As respostas da API vêm de um servidor local com os dados fictícios de `manual-fixtures.mjs`. O roteiro não conecta ao backend nem a equipamentos e não publica o site.

Os exemplos usam 9 de novembro de 2026, idioma português, tema claro e fuso `America/Belem`. As trajetórias, posições, meteorologia, eventos e contas são demonstrativos; não representam previsões orbitais ou medições reais. Isso também é informado na abertura do manual.

## Preparar a interface

Os repositórios devem estar lado a lado:

```text
aurora/
  AuRORA/
  AuRORA-doc/
```

Use a imagem de desenvolvimento do frontend. Se ela ainda não existir, execute `make build` em `AuRORA/`, conforme as instruções desse projeto. Inicie uma instância temporária, com a API apontando exclusivamente para o servidor fictício:

```bash
cd ../AuRORA
docker run --rm -d --name aurora-manual-frontend \
  -p 127.0.0.1:3300:3000 \
  -v "$PWD/frontend:/app" \
  -v /app/node_modules \
  -e VITE_API_URL=http://127.0.0.1:8800 \
  aurora-dev-frontend
```

Aguarde o Vite ficar disponível em `http://127.0.0.1:3300`. As portas 3300 e 8800 devem estar livres. O servidor fictício é aberto somente em `127.0.0.1` e é encerrado ao final do roteiro.

## Capturar

Use Node.js 22 ou superior e as dependências Playwright do diretório `AuRORA/tests-e2e/`, incluindo seu Chromium instalado. Se necessário, prepare-as nesse diretório com `npm ci` e `npx playwright install chromium`, seguindo o ambiente de testes ponta a ponta do projeto.

Na raiz de `AuRORA-doc/`:

```bash
node scripts/capture-manual.mjs
```

Para refazer somente determinadas capturas, passe seus nomes sem `.png`:

```bash
node scripts/capture-manual.mjs controle-confirmacao rastreamento-agendamento
```

O roteiro sobrescreve somente as imagens selecionadas e encerra o navegador ao terminar. Uma rota não prevista ou erro de renderização faz a execução falhar; a captura de diagnóstico é gravada em `/tmp/aurora-manual-capture-error.png`. Corrija os exemplos conforme os contratos atuais da aplicação, sem substituir ou esconder controles da interface.

Ao terminar, encerre a instância temporária:

```bash
docker stop aurora-manual-frontend
```

## Revisar antes de entregar

Confira visualmente as imagens, em especial textos, gráficos, mensagens e botões de confirmação. Atualize os procedimentos quando os rótulos ou comportamentos mudarem. As imagens têm texto alternativo e legendas nas páginas do manual.

Gere a prévia em um diretório separado para preservar qualquer saída local já existente:

```bash
mkdocs build --strict --site-dir /tmp/aurora-manual-site
```

Confira a aba **Manual do usuário**, os links entre páginas e a legibilidade das imagens no tema claro e no escuro. Os arquivos de origem são o material a versionar; o comando de build acima não altera `site/`.
