# Arquitetura do frontend

O frontend é uma aplicação de página única em React e TypeScript, construída com Vite. Em produção, o nginx serve os arquivos estáticos e encaminha `/api/` ao backend na mesma origem, sem buffer de resposta para o SSE. O frontend usa a API para consultar os dados e solicitar as operações das antenas.

## Estilo arquitetural

### Aplicação de página única

Numa **SPA** (*Single-Page Application*), o navegador carrega o HTML e o JavaScript e passa a montar as telas localmente. Assim, a navegação entre rotas não exige recarregar a página. Os dados chegam pela API, e o acompanhamento ao vivo recebe atualizações por SSE.

### Organização por feature

O código é agrupado por **feature**, isto é, por assunto do produto (antenas, rastreamento, usuários…), e não por tipo de arquivo. Tudo o que uma tela de antenas usa — chamadas, hooks, componentes, regras e traduções — fica em `features/antennas/`. Os componentes genéricos ficam fora das features e não podem depender delas.

### Estado do servidor e estado da interface

O frontend separa dois tipos de estado:

- **Estado do servidor:** dados que pertencem ao backend, como antenas, sessões e usuários. O frontend guarda apenas uma cópia em cache, que pode ficar desatualizada, e o TanStack Query decide quando buscá-la de novo.
- **Estado da interface:** o que só existe no navegador, como um modal aberto ou um campo sendo digitado. Fica nos componentes, com `useState`, ou na URL, no caso de filtros e páginas.

Essa separação mantém os dados do servidor no cache e as interações locais nos componentes ou na URL, sem reunir os dois em um store global.

## Tecnologias

| Necessidade | Biblioteca | Uso |
| --- | --- | --- |
| Roteamento | TanStack Router | Rotas definidas por arquivos em `routes/`; `routeTree.gen.ts` é gerado pelo plugin do Vite. |
| Dados do servidor | TanStack Query | Cache, recarga e invalidação de todas as respostas da API. |
| Cliente HTTP | `openapi-fetch` e `openapi-typescript` | `npm run generate:api` gera `api/schema.d.ts` a partir do OpenAPI do backend; o cliente usa esses tipos nas rotas e respostas. |
| Estilo | Tailwind CSS, `class-variance-authority`, `tailwind-merge` | Classes utilitárias e variantes dos componentes visuais. |
| Gráficos e mapas | ECharts, MapLibre GL, `world-atlas` | Séries de telemetria, gráfico do céu e trajetória do satélite sobre o mapa. |
| Idiomas | i18next | Português, padrão, e inglês. |
| Testes | Vitest e Testing Library | Testes de componentes, hooks e regras em `model/`. |

## Organização do código

O código de produto fica em `features/`, com uma pasta por domínio que acompanha os módulos do backend: `antennas`, `audit`, `auth`, `satellites`, `tracking`, `users` e `weather`. Nesse arranjo, as rotas ligam cada endereço à página da feature responsável.

```mermaid
flowchart LR
    routes["routes/"] --> features["features/&lt;domínio&gt;/"]
    features --> shared["components/shared/"]
    features --> ui["components/ui/"]
    shared --> ui
    features --> api["api/"]
    features --> lib["lib/, hooks/, i18n/"]
```

| Pasta | Conteúdo |
| --- | --- |
| `routes/` | Uma rota por arquivo. Valida os parâmetros de busca e aponta para a página da feature. |
| `features/<domínio>/api/` | Chamadas HTTP, chaves de cache (`antennaKeys`, `authKeys`…) e `queryOptions`. |
| `features/<domínio>/hooks/` | Consultas e mutações usadas pelas páginas. |
| `features/<domínio>/model/` | Regras puras, validação de formulários e conversões, sem React. |
| `features/<domínio>/components/`, `pages/` | Componentes da feature e páginas montadas pelas rotas. |
| `features/<domínio>/locales/` | Traduções da feature em `pt.json` e `en.json`. |
| `components/ui/` | Primitivas visuais: botão, campo, tabela, modal, gráfico. O ESLint proíbe importar `features/` ou `routes/` daqui. |
| `components/shared/` | Composições reutilizadas entre features, como cabeçalho de página e barra de filtros. |
| `api/` | Cliente `openapi-fetch`, tipos gerados e `ApiError`. |
| `lib/`, `hooks/`, `i18n/`, `contexts/` | Utilitários, `queryClient`, configuração de idiomas e tema. |

## Rotas e autorização

As rotas associam os endereços do navegador às páginas da aplicação. Antes de abrir uma página protegida, o frontend verifica se existe uma sessão válida e se o usuário possui o perfil necessário. O backend verifica a autorização ao atender cada requisição da API.

| Rota | Acesso |
| --- | --- |
| `/login`, `/password-reset/request`, `/password-reset/confirm` | Pública. |
| `/antennas`, `/antennas/$id`, `/satellites`, `/tracking`, `/tracking/$sessionId`, `/forbidden` | Usuário autenticado. `/` redireciona para `/antennas`. |
| `/admin/users`, `/admin/audit` | Administrador. |

No código, `_authenticated` reúne as páginas que exigem sessão. Sua verificação `beforeLoad` consulta `GET /users/me` antes de abrir a página. Sem sessão, encaminha para `/login` e preserva o endereço solicitado em `redirect`. Dentro desse grupo, `_admin` exige o perfil administrativo e encaminha os demais usuários para `/forbidden`.

## Estado e comunicação com o backend

Uma consulta guarda no cache os dados recebidos da API. Uma operação de alteração, chamada de **mutação** pelo TanStack Query, pode tornar esses dados desatualizados. Por exemplo, ao editar uma antena, a lista que contém seu nome precisa ser consultada novamente.

Cada consulta é identificada por uma **chave de cache**. A feature usa essas chaves para indicar quais resultados foram afetados pela alteração. **Invalidar** uma consulta significa marcá-la como desatualizada; se ela estiver em uso na tela, o TanStack Query pode buscar uma nova resposta. Consultas inativas serão atualizadas quando voltarem a ser usadas, conforme sua configuração.

O `queryClient` define os padrões desse comportamento: as respostas são consideradas atuais por 30 segundos, erros que não sejam 4xx permitem uma nova tentativa e voltar o foco à janela não provoca uma recarga automática. Os contextos React compartilham autenticação (`AuthProvider`) e tema (`ThemeProvider`); os dados das consultas ficam no TanStack Query.

A sessão é enviada por cookie em cada chamada à API. Quando uma resposta `401` indica que o acesso deixou de ser válido, o frontend remove os dados privados do cache e encaminha o usuário ao login. Na implementação, o cliente HTTP usa `credentials: 'include'`, converte falhas em `ApiError` e emite `API_UNAUTHORIZED_EVENT` fora do login; o `AuthProvider` trata esse evento. O `useSessionLifecycle` acompanha os prazos da sessão e apresenta o aviso de expiração. Os [fluxos de autenticação](modulos/auth.md#fluxos) mostram essas trocas.

## Atualização em tempo real

O acompanhamento ao vivo mantém uma conexão SSE aberta para receber mudanças das antenas. Os eventos de telemetria, status e comunicação contêm o estado atual da antena, que atualiza as cópias exibidas no detalhe e nas listas. Quando a mudança afeta outros dados, como o histórico de falhas ou a atividade de rastreamento, as consultas correspondentes são invalidadas para obter a informação atualizada.

No código, `RealtimeProvider` abre um único `EventSource` em `/events` para toda a área autenticada e entrega cada evento aos tratadores das features. Ao reconectar, refaz as consultas em cache, porque os eventos publicados durante a queda não voltam. Os nomes dos eventos indicam quais consultas precisam ser atualizadas:

| Evento | Consultas invalidadas |
| --- | --- |
| `antenna.registered` | Listas de antenas. |
| `antenna.updated` | Detalhe e listas de antenas. |
| `antenna.status.changed` | Listas filtradas por status, bloqueio ou ordenação. |
| `antenna.communication.lost`, `antenna.communication.restored` | Falhas da antena. |
| `antenna.blocked`, `antenna.unblocked` | Detalhe, listas e bloqueio atual. |
| `antenna.command.updated` | Último movimento, atividade e última calibração. |
| `antenna.fault.started`, `antenna.fault.cleared` | Falhas da antena. |
| `tracking.updated` | Atividade e consultas de rastreamento. |

Se a conexão SSE estiver indisponível, o frontend mantém o monitoramento por consultas periódicas à API (*polling*). Nesse modo, as consultas de antenas e da sessão de rastreamento são refeitas a cada cinco segundos. Depois de três erros seguidos, a interface mostra o estado `fallback`. Independentemente do SSE, a agenda de rastreamentos do período é recarregada a cada cinco segundos, e passagens, próxima passagem e meteorologia, a cada 60 s. Os eventos publicados pelo backend estão em [Notificações e SSE](modulos/realtime.md).

## Idiomas

As traduções são separadas em um namespace comum e um por feature. O idioma é detectado pelo `localStorage` e, na falta dele, pelo navegador; o padrão é português.

## Referências no código

| Arquivo | Conteúdo |
| --- | --- |
| `src/router.ts` | Criação do roteador com o `queryClient` no contexto. |
| `src/routes/_authenticated/route.tsx` | Exigência de sessão. |
| `src/routes/_authenticated/_admin/route.tsx` | Exigência do papel de administrador. |
| `src/api/client.ts` | Cliente HTTP e tratamento de erros. |
| `src/lib/query-client.ts` | Padrões do cache. |
| `src/features/auth/context/AuthProvider.tsx` | Usuário corrente, login, logout e expiração. |
| `src/features/realtime/context/RealtimeProvider.tsx` | Assinatura SSE e reconexão. |
| `src/features/antennas/api/events.ts`, `src/features/tracking/api/events.ts` | Atualização do cache por evento. |
| `src/i18n/config.ts` | Namespaces e detecção de idioma. |
| `eslint.config.js` | Restrição de importação de `components/ui/`. |
| `nginx.conf` | Arquivos estáticos e encaminhamento de `/api/`. |
