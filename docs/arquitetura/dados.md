# Banco de dados

O AuRORA usa **PostgreSQL** para usuários, antenas, comandos, rastreamentos, dados orbitais e auditoria. O **Redis** guarda sessões de autenticação, tokens temporários de redefinição de senha e cache de buscas SATCAT, com expiração; por isso, não participa do modelo relacional abaixo.

O modelo relaciona três conjuntos de informações:

- **Cadastros:** usuários, antenas e satélites identificam os participantes e recursos das operações.
- **Operações:** comandos registram pedidos de controle, e sessões de rastreamento associam uma antena e um satélite a uma passagem agendada.
- **Históricos:** posições, falhas, consultas orbitais e auditoria permitem acompanhar o que ocorreu ao longo do tempo.

Por exemplo, uma sessão de rastreamento aponta para a antena, o satélite e o comando que executa a trajetória. Uma amostra de posição pertence a uma antena e pode ser associada ao comando observado. O diagrama e o dicionário abaixo detalham esses vínculos e os campos de cada registro.

## Fontes da verdade e retenção

A fonte da verdade é o componente consultado para determinar o valor atual de uma informação. O banco mantém os cadastros e pedidos registrados; o controlador informa o estado físico da antena. Cópias em memória e no Redis atendem consultas ou têm validade limitada, conforme a finalidade do dado.

| Dado | Fonte e armazenamento | Atualização e recuperação |
| --- | --- | --- |
| Contas e cadastro | PostgreSQL | Alterações SQL com auditoria; dependências de autenticação consultam a conta atual. |
| Bloqueio administrativo | Colunas `blocked_*` de `antennas` | Persiste com a solicitação de STOP quando aplicável; desbloqueio é ação própria. |
| Comandos | `antenna_commands` | Pedido, alvo, progresso e resultado persistidos; [execução e confirmação](modulos/commands.md#confirmacao-por-leitura) no módulo de comandos. |
| Rastreamento | `tracking_sessions` | Agenda e plano; a execução é o comando `follow_trajectory`. |
| Telemetria atual | Controlador; `ObservationStore` em memória | Poller adquire observações datadas; consulta deriva validade pelo tempo. Reinício exige nova aquisição. |
| Configuração | Holding Registers; `ControllerConfigurationCache` em memória | Cópia temporária dos parâmetros do controlador, com [validade e invalidação](modulos/configuration.md#validade-do-cache) próprias. |
| Posições históricas | `antenna_position_history` | Amostragem por mudança significativa, conforme [telemetria](modulos/telemetry.md#regras-operacionais); retenção padrão de 730 dias. |
| Falhas históricas | `antenna_faults` | Episódios derivados das leituras e frescor; expurgo somente dos encerrados, após 730 dias por padrão. |
| Elementos orbitais | CelesTrak; último GP em `satellites` | Download controlado; requisições registradas em `orbital_requests`, com retenção padrão de 30 dias. |
| Busca SATCAT | CelesTrak; cache Redis | Validade por busca conforme [dados orbitais](modulos/satellites.md#regras-operacionais). |
| Sessões e tokens | Redis | Prazos, consumo e revogação; perda dos registros exige novo login/token. |
| Clima | Open-Meteo; memória do processo | Uma localização de referência para a rede; validade e falha de atualização explícitas. |
| Notificações SSE | `EventBroker` e filas em memória | Snapshot em cada conexão; sem armazenamento durável ou replay por ID. |
| Auditoria | `audit_events` | Ações e tentativas; sem expurgo na tarefa de retenção implementada. |

Para limitar o volume dos históricos sujeitos a expurgo, a tarefa de retenção roda diariamente, em lotes de 1.000 por padrão, e registra as contagens no log. Os prazos são configuráveis em `Settings`; o tamanho do lote é a constante `BATCH_SIZE` de `app/bootstrap/retention.py`. A aplicação não mantém um registro SQL de cada ponto calculado/enviado nem exportação geral dos históricos por uma API própria.

## Diagrama entidade-relacionamento

Uma chave primária identifica cada registro, e uma chave estrangeira vincula esse registro a outro. No diagrama, `PK` e `FK` indicam essas chaves; `||` representa uma referência obrigatória, `|o` uma referência opcional e `o{` zero ou muitos registros. Por exemplo, uma antena pode receber vários comandos, e cada comando pertence a uma antena.

```mermaid
erDiagram
    users {
        int id PK
        varchar name
        varchar email
        varchar password_hash
        varchar role
        boolean is_active
    }
    antennas {
        int id PK
        varchar name
        smallint slave_id
        numeric latitude
        numeric longitude
        numeric altitude_m
        text blocked_reason
        int blocked_by_user_id FK
        timestamptz blocked_at
        timestamptz created_at
        timestamptz updated_at
    }
    antenna_commands {
        uuid id PK
        int antenna_id FK
        varchar type
        varchar status
        jsonb parameters
        jsonb target
        int requested_by_user_id FK
        varchar idempotency_key
        varchar end_reason
        timestamptz requested_at
        timestamptz sent_at
        timestamptz written_at
        timestamptz deadline_at
        timestamptz finished_at
        int points_sent
        timestamptz started_at
    }
    antenna_faults {
        bigint id PK
        int antenna_id FK
        varchar code
        varchar axis
        numeric observed_position
        numeric expected_position
        timestamptz detected_at
        timestamptz cleared_at
    }
    antenna_position_history {
        bigint id PK
        int antenna_id FK
        numeric azimuth
        numeric elevation
        timestamptz observed_at
        uuid command_id FK
    }
    satellites {
        int id PK
        int norad_catalog_id
        varchar name
        varchar orbit_type
        boolean enabled
        jsonb gp
        timestamptz gp_epoch
        timestamptz gp_fetched_at
        timestamptz created_at
        timestamptz updated_at
    }
    orbital_requests {
        bigint id PK
        int satellite_id FK
        timestamptz requested_at
        varchar outcome
        text detail
    }
    tracking_sessions {
        uuid id PK
        int antenna_id FK
        int satellite_id FK
        timestamptz orbital_epoch
        int requested_by_user_id FK
        varchar status
        timestamptz window_start
        timestamptz window_end
        jsonb trajectory
        uuid command_id FK
        varchar failure_code
        timestamptz created_at
        timestamptz finished_at
    }
    audit_events {
        bigint id PK
        timestamptz occurred_at
        varchar action
        varchar result
        varchar actor_type
        varchar actor_id
        varchar resource_type
        varchar resource_id
        jsonb changes
        jsonb metadata
        varchar request_id
        varchar ip_address
        text user_agent
    }

    users |o--o{ antenna_commands : solicita
    users |o--o{ antennas : bloqueia
    users |o--o{ tracking_sessions : solicita
    antennas ||--o{ antenna_commands : recebe
    antennas ||--o{ antenna_faults : apresenta
    antennas ||--o{ antenna_position_history : registra
    antennas ||--o{ tracking_sessions : executa
    satellites ||--o{ orbital_requests : consulta
    satellites ||--o{ tracking_sessions : rastreado
    antenna_commands |o--o{ antenna_position_history : origina
    antenna_commands |o--o| tracking_sessions : executa
```

Os identificadores variam conforme o registro: usuários, antenas e satélites usam inteiros; comandos e sessões de rastreamento usam UUIDs; históricos e auditoria usam BIGINT com Identity. `audit_events` usa identificadores textuais para ator e recurso, sem chaves estrangeiras. Os tipos completos, limites e campos opcionais estão no dicionário.

## Dicionário de dados

“Obrigatório” significa que o campo não aceita `NULL`; “opcional”, que aceita. Em **Tamanho**, `VARCHAR` usa o limite de caracteres e `NUMERIC` usa precisão e escala (`9,6`, por exemplo). `—` indica que não há tamanho declarado. `TIMESTAMPTZ` é data e hora com fuso.

### Entidade: `users`

**Descrição:** Guarda as contas dos usuários que acessam o AuRORA.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; obrigatório | INTEGER | — | Identificador da conta. |
| `name` | Obrigatório | VARCHAR | 255 | Nome do usuário. |
| `email` | Obrigatório; único sem diferenciar maiúsculas e minúsculas | VARCHAR | 255 | E-mail de acesso. |
| `password_hash` | Obrigatório | VARCHAR | 255 | Hash da senha. |
| `role` | Obrigatório | VARCHAR | 6 | Papel `admin` ou `normal`; padrão `normal`. |
| `is_active` | Obrigatório | BOOLEAN | — | Indica se a conta está ativa; padrão `true`. |

### Entidade: `antennas`

**Descrição:** Cadastra as antenas e o endereço de cada controlador no barramento MODBUS.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; obrigatório | INTEGER | — | Identificador da antena. |
| `name` | Obrigatório; único sem diferenciar maiúsculas e minúsculas | VARCHAR | 255 | Nome da antena. |
| `slave_id` | Obrigatório; único | SMALLINT | — | Endereço MODBUS, entre 1 e 254. |
| `latitude` | Obrigatório | NUMERIC | 9,6 | Latitude, entre −90 e 90 graus. |
| `longitude` | Obrigatório | NUMERIC | 9,6 | Longitude, entre −180 e 180 graus. |
| `altitude_m` | Obrigatório | NUMERIC | 7,2 | Altitude da antena em metros, entre −500 e 9.000; usada na previsão de passagens e na consulta meteorológica. |
| `blocked_reason` | Opcional | TEXT | — | Motivo do bloqueio administrativo atual; preenchido significa antena bloqueada. |
| `blocked_by_user_id` | Chave estrangeira; opcional | INTEGER | — | Administrador que bloqueou; referencia `users.id`. |
| `blocked_at` | Opcional | TIMESTAMPTZ | — | Data do bloqueio atual. |
| `created_at` | Obrigatório | TIMESTAMPTZ | — | Data de criação. |
| `updated_at` | Obrigatório | TIMESTAMPTZ | — | Data da última atualização. |

`blocked_reason` e `blocked_at` são preenchidos ou vazios juntos, e `blocked_by_user_id` só existe com um bloqueio. O histórico de bloqueios e liberações fica em `audit_events`.

### Entidade: `antenna_commands`

**Descrição:** Registra cada comando físico solicitado à antena e o resultado observado.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; obrigatório | UUID | — | Identificador do comando. |
| `antenna_id` | Chave estrangeira; obrigatório | INTEGER | — | Antena destinatária; referencia `antennas.id`. |
| `type` | Obrigatório | VARCHAR | 24 | Tipo de comando físico. |
| `status` | Obrigatório | VARCHAR | 9 | Estado do comando. |
| `parameters` | Obrigatório | JSONB | — | Pedido da operação, no formato do corpo da rota (`write_configuration` guarda `{"configuration": …}`). |
| `target` | Opcional | JSONB | — | Alvo absoluto calculado e validado para um movimento. |
| `requested_by_user_id` | Chave estrangeira; opcional | INTEGER | — | Usuário solicitante; no `follow_trajectory`, quem agendou a sessão; vazio no STOP criado pelo sistema. Referencia `users.id`. |
| `idempotency_key` | Opcional; único por antena e solicitante quando informado | VARCHAR | 255 | Chave usada para identificar pedidos repetidos do mesmo cliente. |
| `end_reason` | Opcional | VARCHAR | 23 | Motivo do fim quando o comando não termina com sucesso; em `aborting`, o motivo com que ele terminará quando o STOP for confirmado. |
| `requested_at` | Obrigatório | TIMESTAMPTZ | — | Data da solicitação. |
| `sent_at` | Opcional | TIMESTAMPTZ | — | Intenção da última escrita, gravada antes do envio para preservar a intenção num reinício. |
| `written_at` | Opcional | TIMESTAMPTZ | — | Fim da última escrita, inclusive sem resposta; só leituras iniciadas depois desse instante confirmam o resultado. |
| `deadline_at` | Opcional | TIMESTAMPTZ | — | Prazo para a leitura confirmar o resultado; vazio no STOP, que não vence. |
| `finished_at` | Opcional; exigido em estados finais | TIMESTAMPTZ | — | Data de encerramento do comando. |
| `points_sent` | Obrigatório | INTEGER | — | Pontos da trajetória com escrita confirmada (`follow_trajectory`); não negativo, inicialmente zero. |
| `started_at` | Opcional | TIMESTAMPTZ | — | Início do percurso no controlador (`follow_trajectory`). |

Há no máximo um comando não `stop` e um `stop` abertos por antena.

### Entidade: `antenna_faults`

**Descrição:** Registra episódios de falha detectados na telemetria ou na comunicação com a antena.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; identidade; obrigatório | BIGINT | — | Identificador do episódio. |
| `antenna_id` | Chave estrangeira; obrigatório | INTEGER | — | Antena com falha; referencia `antennas.id`. |
| `code` | Obrigatório | VARCHAR | 22 | Código da falha detectada. |
| `axis` | Opcional | VARCHAR | 9 | Eixo `azimuth` ou `elevation`; `NULL` para falha global. |
| `observed_position` | Opcional | NUMERIC | 8,4 | Posição observada no início da falha de eixo. |
| `expected_position` | Opcional | NUMERIC | 8,4 | Posição alvo lida no início da falha de eixo. |
| `detected_at` | Obrigatório | TIMESTAMPTZ | — | Início do episódio. |
| `cleared_at` | Opcional | TIMESTAMPTZ | — | Fim do episódio; `NULL` significa falha ativa. |

### Entidade: `antenna_position_history`

**Descrição:** Guarda amostras relevantes de posição e a operação associada, quando houver.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; identidade; obrigatório | BIGINT | — | Identificador da amostra. |
| `antenna_id` | Chave estrangeira; obrigatório | INTEGER | — | Antena observada; referencia `antennas.id`. |
| `azimuth` | Obrigatório | NUMERIC | 8,4 | Azimute observado, em graus. |
| `elevation` | Obrigatório | NUMERIC | 8,4 | Elevação observada, em graus. |
| `observed_at` | Obrigatório | TIMESTAMPTZ | — | Instante da observação. |
| `command_id` | Chave estrangeira; opcional | UUID | — | Comando que explica a posição; no rastreamento, o `follow_trajectory` aberto. Referencia `antenna_commands.id`. |

Comandos referenciados não podem ser apagados.

### Entidade: `satellites`

**Descrição:** Mantém o catálogo de satélites disponíveis para planejamento de rastreamento. Administradores cadastram cada satélite pelo número NORAD; nome, classe orbital e elementos vêm do CelesTrak.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; obrigatório | INTEGER | — | Identificador interno. |
| `norad_catalog_id` | Obrigatório; único | INTEGER | — | Identificador NORAD do satélite. |
| `name` | Obrigatório | VARCHAR | 255 | Nome do satélite. |
| `orbit_type` | Obrigatório | VARCHAR | 3 | Classe orbital: `LEO`, `MEO` ou `GEO`. |
| `enabled` | Obrigatório | BOOLEAN | — | Indica se o satélite está habilitado; padrão `true`. |
| `gp` | Opcional | JSONB | — | Último conjunto de elementos orbitais (OMM) recebido do CelesTrak. |
| `gp_epoch` | Opcional | TIMESTAMPTZ | — | Época desse conjunto; um conjunto só substitui outro mais antigo. |
| `gp_fetched_at` | Opcional | TIMESTAMPTZ | — | Data da consulta que obteve o conjunto. |
| `created_at` | Obrigatório | TIMESTAMPTZ | — | Data de criação. |
| `updated_at` | Obrigatório | TIMESTAMPTZ | — | Data da última atualização. |

`gp`, `gp_epoch` e `gp_fetched_at` são preenchidos ou vazios juntos.

### Entidade: `orbital_requests`

**Descrição:** Registra as consultas aos dados orbitais do CelesTrak e seus resultados.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; identidade; obrigatório | BIGINT | — | Identificador da consulta. |
| `satellite_id` | Chave estrangeira; obrigatório | INTEGER | — | Satélite consultado; referencia `satellites.id`. |
| `requested_at` | Obrigatório | TIMESTAMPTZ | — | Data da consulta ao CelesTrak. |
| `outcome` | Obrigatório | VARCHAR | 11 | Resultado: `pending`, `downloaded`, `no_data`, `failed` ou `unreachable`. |
| `detail` | Condicional: obrigatório se `outcome` for `failed` ou `unreachable` | TEXT | — | Detalhe da falha; ausente nos demais resultados. |

### Entidade: `tracking_sessions`

**Descrição:** Guarda o agendamento e o plano das sessões de rastreamento. Depois do início, o progresso fica no comando apontado por `command_id`, cujo fim define o estado final da sessão.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; obrigatório | UUID | — | Identificador da sessão. |
| `antenna_id` | Chave estrangeira; obrigatório | INTEGER | — | Antena utilizada; referencia `antennas.id`. |
| `satellite_id` | Chave estrangeira; obrigatório | INTEGER | — | Satélite rastreado; referencia `satellites.id`. |
| `orbital_epoch` | Opcional | TIMESTAMPTZ | — | Época dos elementos orbitais usados no último planejamento. |
| `requested_by_user_id` | Chave estrangeira; opcional | INTEGER | — | Usuário solicitante; referencia `users.id`. |
| `status` | Obrigatório | VARCHAR | 9 | Estado do rastreamento. |
| `window_start` | Obrigatório | TIMESTAMPTZ | — | Início da janela planejada. |
| `window_end` | Obrigatório | TIMESTAMPTZ | — | Fim da janela, obrigatoriamente posterior ao início. |
| `trajectory` | Obrigatório | JSONB | — | Pontos planejados no agendamento (`instant`, `azimuth`, `elevation`, no formato dos pontos de `follow_trajectory`). Fica vazio depois do início: os pontos executados, recalculados na preparação, estão no comando. |
| `command_id` | Chave estrangeira; única; obrigatória em `started` e `completed` | UUID | — | Comando `follow_trajectory` que executa a passagem; referencia `antenna_commands.id`. |
| `failure_code` | Condicional: obrigatório se, e só se, `status = 'failed'` sem comando | VARCHAR | 24 | Por que a sessão não começou. |
| `created_at` | Obrigatório | TIMESTAMPTZ | — | Data de criação. |
| `finished_at` | Opcional; exigido em `completed`, `cancelled` e `failed` | TIMESTAMPTZ | — | Encerramento da sessão. |

Para uma mesma antena, janelas de sessões `scheduled` e `started` não podem se sobrepor.

### Entidade: `audit_events`

**Descrição:** Registra ações e tentativas auditáveis, com ator, recurso e contexto disponível.

| Atributo | Propriedades do atributo | Tipo de dado | Tamanho | Descrição |
| --- | --- | --- | --- | --- |
| `id` | Chave primária; identidade; obrigatório | BIGINT | — | Identificador do evento, também usado para ordenar eventos do mesmo instante. |
| `occurred_at` | Obrigatório | TIMESTAMPTZ | — | Instante da ação ou tentativa. |
| `action` | Obrigatório | VARCHAR | 100 | Ação executada ou tentada. |
| `result` | Obrigatório | VARCHAR | 7 | Resultado da ação ou da tentativa. |
| `actor_type` | Obrigatório | VARCHAR | 9 | Tipo de ator. |
| `actor_id` | Opcional | VARCHAR | 255 | Identificador textual do ator. |
| `resource_type` | Obrigatório | VARCHAR | 50 | Tipo do recurso afetado. |
| `resource_id` | Opcional | VARCHAR | 255 | Identificador textual do recurso. |
| `changes` | Obrigatório | JSONB | — | Alterações registradas. |
| `metadata` | Obrigatório | JSONB | — | Informações adicionais do evento; numa recusa, inclui `error` com o código do erro. |
| `request_id` | Opcional | VARCHAR | 64 | Identificador da requisição HTTP, quando disponível. |
| `ip_address` | Opcional | VARCHAR | 64 | Endereço IP de origem. |
| `user_agent` | Opcional | TEXT | — | Agente HTTP do cliente. |

## Valores dos campos categóricos

Os campos abaixo são armazenados como `VARCHAR` do tamanho do maior valor, e um CHECK `ck_<tabela>_<coluna>` restringe cada um aos valores listados.

| Campo | Valores implementados |
| --- | --- |
| `users.role` | `admin`, `normal` |
| `satellites.orbit_type` | `LEO`, `MEO`, `GEO` |
| `antenna_commands.type` | `move_polar`, `move_absolute`, `move_incremental`, `follow_trajectory`, `stop`, `enable_motors`, `disable_motors`, `reset_motors`, `calibrate_position`, `write_configuration`, `set_clock`, `reset_controller`, `restore_factory_defaults` |
| `antenna_commands.status` | `pending`, `running`, `aborting`, `succeeded`, `failed`, `cancelled` |
| `antenna_commands.end_reason` | `superseded`, `stopped`, `antenna_blocked`, `preflight_rejected`, `no_response`, `invalid_response`, `bus_unavailable`, `not_confirmed`, `backend_restart`, `motion_timeout`, `position_stalled`, `preparation_timeout`, `tracking_timeout`, `trajectory_failed`, `trajectory_underrun`, `trajectory_write_failed`, `antenna_faulted` |
| `antenna_faults.code` | `motor_alarm`, `travel_limit`, `storage_error`, `trajectory_failed`, `trajectory_out_of_sync`, `driver_alarm`, `minimum_limit`, `maximum_limit`, `out_of_sync`, `communication_lost` |
| `antenna_faults.axis` | `azimuth`, `elevation` |
| `orbital_requests.outcome` | `pending`, `downloaded`, `no_data`, `failed`, `unreachable` |
| `tracking_sessions.status` | `scheduled`, `started`, `completed`, `cancelled`, `failed` |
| `tracking_sessions.failure_code` | `preflight_rejected`, `orbital_data_unavailable`, `antenna_busy` |
| `audit_events.actor_type` | `user`, `system`, `anonymous` |
| `audit_events.result` | `success`, `failed`, `denied` |

## Integridade e índices operacionais

| Tabela | Regras implementadas |
| --- | --- |
| `users` | E-mail único por `lower(email)`; enums são `VARCHAR` com CHECK. |
| `antennas` | Nome único por `lower(name)`, `slave_id` único e de 1 a 254; limites de coordenadas e altitude; coerência dos campos de bloqueio. |
| `antenna_commands` | Chave de idempotência única por antena e solicitante quando presente; no máximo um comando não STOP e um STOP com `finished_at IS NULL`; CHECK: estado final se, e só se, `finished_at` preenchido; `points_sent` não negativo. |
| `antenna_faults` | Índices parciais impedem duas falhas ativas com mesmo código/eixo por antena, tratando separadamente `axis IS NULL`; índice por antena e data de detecção. |
| `antenna_position_history` | Índice por antena e data observada. |
| `satellites` | NORAD único, índice por nome e CHECK que exige GP, época e aquisição preenchidos ou vazios juntos. |
| `orbital_requests` | Detalhe preenchido exatamente em `failed`/`unreachable`; índices por satélite/data e data de requisição. A FK para satélite usa CASCADE. |
| `tracking_sessions` | Janela com fim posterior ao início; exclusão GiST de janelas sobrepostas para `scheduled` e `started`; `command_id` único, obrigatório em `started` e `completed` e ausente em `scheduled`; coerência de status e encerramento; `failure_code` presente só em `failed` sem comando. |
| `audit_events` | Índices por instante, recurso, ator, ação e request ID. IDs de ator e recurso são textuais e não possuem FK. |

As FKs de comandos, rastreamentos, posições, falhas e bloqueios usam RESTRICT quando declaradas assim nos modelos. Cada caso de uso abre sua unidade de trabalho com `session_factory.begin()`, que faz commit na saída e rollback em erro; ler fora dela é erro (`autobegin=False`); repositórios acrescentam ou atualizam os objetos na sessão recebida. A exclusão temporal de tracking usa `btree_gist`, instalada pela migração.

`TrackingSession.trajectory` persiste como JSONB os pontos planejados no agendamento. Ao iniciar, o agendador recalcula a trajetória com os elementos orbitais atuais, ajusta o azimute à faixa do controlador e grava esses pontos nos parâmetros do comando `follow_trajectory`, que guarda o progresso em `points_sent`. A coluna `trajectory` é esvaziada nesse momento; a sessão passa a expor os pontos do comando, e `orbital_epoch` recebe a época usada no novo cálculo, sem uma cópia completa dos inputs científicos. `AuditEvent.event_metadata` é o atributo Python correspondente à coluna SQL `metadata`.

## Referências no código

- `app/users/models.py`
- `app/antennas/models.py`
- `app/antennas/commands/models.py`
- `app/antennas/faults/models.py`
- `app/antennas/history/models.py`
- `app/satellites/models.py`
- `app/tracking/models.py`
- `app/audit/models.py`
- `app/persistence/base.py`
- `app/persistence/database.py`
- `app/bootstrap/retention.py`
