# Antenas, cadastro e bloqueio

O domínio de antenas reúne o cadastro, a consulta do estado operacional e os bloqueios administrativos. Para compor a resposta de uma antena, combina os dados cadastrais com a telemetria. Os subpacotes tratam comandos, configuração, hardware, falhas, posições e SSE.

**Localização:** `app/antennas/`.

## Regras operacionais

### Cadastro e estado observado

O cadastro identifica a antena por nome, localização e endereço do controlador. Esse endereço direciona as requisições no barramento; a posição e o estado de funcionamento são obtidos pela telemetria. Por isso, uma antena recém-cadastrada aparece indisponível até que o controlador responda.

O nome é único, sem diferenciar maiúsculas e minúsculas. A criação recebe o endereço MODBUS, enquanto a atualização permite alterar nome e localização. As coordenadas não podem ser alteradas enquanto houver um comando `follow_trajectory` aberto, pois fazem parte do cálculo da passagem em execução. Uma sessão apenas agendada não impede a alteração: o agendador recalcula a trajetória com a nova localização na preparação.

No código, `Antenna.id` identifica o cadastro e `slave_id` identifica o controlador, com valor único entre 1 e 254. A listagem combina os registros do banco com as leituras de `ObservationStore`, aplica o filtro de estado e a paginação. Limites mecânicos e velocidades são parâmetros do controlador, descritos em [configuração](configuration.md).

### Bloqueio administrativo

O bloqueio impede que novos comandos sejam admitidos para a antena e registra o motivo, o administrador e o instante da ação. Se houver um comando aberto que move a antena, como um movimento ou uma trajetória de rastreamento, o backend também solicita uma parada e acompanha sua confirmação.

O registro do bloqueio e a solicitação de parada pertencem à mesma transação, protegida pelo lock do cadastro da antena. A parada física é confirmada depois, pela leitura do controlador. O bloqueio permanece até uma liberação administrativa.

Na implementação, `block()` grava o bloqueio, chama `request_stop()` quando necessário e devolve `stop_command_id`. Após o commit, publica o estado e chama `CommandService.announce()`, que acorda o laço da antena. Um comando pendente que move a antena já foi cancelado pelo STOP (`superseded`); os demais pendentes são cancelados pelo laço com `antenna_blocked`. O bloqueio atual usa `blocked_reason`, `blocked_by_user_id` e `blocked_at`; `is_blocked` é calculado pela presença do motivo. A auditoria mantém o histórico dessas alterações.

## Máquina de estados

O diagrama representa a restrição administrativa: ela começa por uma ação de bloqueio e termina por uma ação de liberação. Na liberação, os campos do bloqueio atual são limpos; o histórico permanece na auditoria.

```mermaid
stateDiagram-v2
    [*] --> unblocked
    unblocked --> blocked: administrador bloqueia a antena
    blocked --> unblocked: administrador libera a antena
```

### Estado exibido

`available`, `busy`, `unavailable` e `fault` não são estados persistidos de uma única máquina. O backend os **calcula** ao consultar a antena: comunicação ausente ou desatualizada produz `unavailable`; com comunicação atual, uma falha produz `fault`; sem falha, movimento ou rastreamento produz `busy`; os demais casos produzem `available`. Um bloqueio ativo faz `AntennaState.display_status` valer `blocked` antes desse resultado operacional; a API expõe os dois valores (`operational_status` e `display_status`), e a ordenação por situação usa o segundo. As mudanças exibidas podem ocorrer por nova telemetria, perda de frescor ou bloqueio administrativo, sem transição de `antenna_commands` ou `tracking_sessions`.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `antennas` | Cadastro e bloqueio corrente, incluindo motivo, autor e horário. |
| PostgreSQL | `audit_events` | Histórico das alterações, bloqueios e desbloqueios. |
| Processo | `ObservationStore` | Estado observado; não duplica o cadastro. |

## Diagrama de classes

O serviço de cadastro reúne os dados da antena e o estado observado. O serviço de bloqueio coordena a restrição administrativa com a parada quando necessária.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class AntennaService {
        <<service>>
        +list_antennas(filters) tuple
        +create_antenna(data, actor) Antenna
    }
    class AntennaBlockService {
        <<service>>
        +block(antenna_id, reason, actor) BlockAdmission
        +unblock(antenna_id, actor) Antenna
    }
    class AntennaRepository {
        <<repository>>
        +get(antenna_id, lock) Optional~Antenna~
        +add(antenna) None
    }
    class Antenna {
        <<SQLAlchemy>>
    }
    class ObservationStore {
        <<external>>
        +get(antenna, evaluated_at) AntennaState
        +get_many(antennas, evaluated_at) list~AntennaState~
    }
    class CommandRepository {
        <<external>>
        +list_open(antenna_id, lock) list~AntennaCommand~
    }
    class CommandService {
        <<external>>
        +announce(antenna) None
    }
    AntennaService ..> AntennaRepository
    AntennaService ..> ObservationStore
    AntennaService ..> CommandRepository
    AntennaRepository --> Antenna
    AntennaBlockService ..> AntennaRepository
    AntennaBlockService ..> CommandService
    AntennaBlockService ..> CommandRepository
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `AntennaService` | `async get_antenna(antenna_id: int) -> Antenna`<br>`async list_antennas(filters: AntennaFilters) -> tuple[list[AntennaState], int]`<br>`async create_antenna(data: AntennaCreate, actor: User) -> Antenna`<br>`async update_antenna(antenna_id: int, data: AntennaUpdate, actor: User) -> Antenna` | Consulta, cadastra e atualiza antenas; pagina e filtra estados. |
| `AntennaBlockService` | `async block(antenna_id: int, reason: str, actor: User) -> BlockAdmission`<br>`async unblock(antenna_id: int, actor: User) -> Antenna`<br>`async active_block(antenna_id: int) -> tuple[Antenna, User \| None] \| None` | Bloqueia, desbloqueia e consulta o bloqueio; solicita STOP quando há operação que move a antena. |
| `AntennaRepository` | `async get(antenna_id: int, *, lock: bool=False) -> Antenna \| None`<br>`async find_by_slave_id(slave_id: int) -> Antenna \| None`<br>`async list_all(criteria: AntennaQuery \| None=None) -> list[Antenna]`<br>`async add(antenna: Antenna) -> None`<br>`async find_blocker(antenna: Antenna) -> User \| None` | Persistência do cadastro. |
| `Antenna` | `is_blocked: bool` | Entidade SQLAlchemy; is_blocked é propriedade derivada. |

### Dependências

| Contrato do componente responsável | Uso neste componente |
| --- | --- |
| [`ObservationStore`](telemetry.md#classes-e-contratos) | Fornece a projeção atual do estado. |
| [`CommandRepository`](commands.md#classes-e-contratos) | Lista os comandos abertos: mudança de local com trajetória aberta e bloqueio de antena em movimento. |
| [`request_stop`](commands.md#funcoes-e-regras) | Cria o STOP associado ao bloqueio, na mesma transação. |
| [`CommandService`](commands.md#classes-e-contratos) | Anuncia a mudança ao laço da antena depois do commit. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `antenna_snapshot` | `antenna_snapshot(antenna: Antenna) -> dict[str, Any]` | Seleciona os campos cadastrais para auditoria. |
| `block_snapshot` | `block_snapshot(antenna: Antenna) -> dict[str, Any]` | Captura motivo, autor e instante do bloqueio corrente. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `BlockAdmission` | `antenna: Antenna`<br>`blocked_by: User`<br>`stop_command_id: UUID \| None` | Resultado da admissão de bloqueio, com autor e ID opcional do STOP; não confirma a parada física. |
| `Antenna` | [Dicionário de `antennas`](../dados.md#entidade-antennas) | Cadastro SQL, com os campos do bloqueio corrente na própria linha. |
| `AntennaCreate` | `name: AntennaName`<br>`slave_id: int`<br>`latitude: Decimal`<br>`longitude: Decimal`<br>`altitude_m: Decimal` | Entrada administrativa para cadastrar nome, endereço MODBUS e localização. |
| `AntennaUpdate` | `name: AntennaName \| None`<br>`latitude: Decimal \| None`<br>`longitude: Decimal \| None`<br>`altitude_m: Decimal \| None` | Atualização parcial de nome e localização; endereço MODBUS não é editável aqui. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/antennas/service.py` | `AntennaService` |
| `app/antennas/blocks/service.py` | `AntennaBlockService`, `BlockAdmission` |
| `app/antennas/repository.py` | `AntennaRepository` |
| `app/antennas/models.py` | `Antenna` |
| `app/antennas/telemetry/observations.py` | `ObservationStore` |
| `app/antennas/commands/service.py` | `CommandService` |
| `app/antennas/audit.py` | `antenna_snapshot`, `block_snapshot` |
| `app/antennas/schemas.py` | `AntennaCreate`, `AntennaUpdate` |
| `app/antennas/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |
| `app/antennas/blocks/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |

[Comandos e coordenação](commands.md), [telemetria](telemetry.md) e [tempo real](realtime.md).
