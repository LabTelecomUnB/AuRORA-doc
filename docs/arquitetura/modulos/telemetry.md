# Telemetria, falhas e posições

A telemetria é o conjunto de leituras que o controlador fornece sobre a antena: posição, movimento, alarmes e condições de funcionamento. O backend consulta essas informações periodicamente para apresentar o estado atual, verificar o resultado dos comandos e registrar falhas e posições ao longo do tempo.

Cada leitura tem um instante de aquisição. Isso permite distinguir uma antena que acabou de responder de outra cuja última resposta já está antiga, mesmo que ambas tenham informado a mesma posição.

**Localização:** `app/antennas/telemetry/`, `app/antennas/faults/`, `app/antennas/history/`.

## Regras operacionais

### Aquisição e distribuição das leituras

O monitoramento consulta os controladores em sequência e associa cada resposta aos instantes em que a consulta começou e terminou. A nova leitura atualiza o estado em memória e avisa ao executor de comandos que há informação disponível para decidir o próximo passo.

A mesma leitura alimenta o histórico de posições, gravado em segundo plano, e a avaliação de falhas. Depois desse processamento, o sistema publica as atualizações de telemetria e avalia as mudanças de estado que precisam ser notificadas. Esses componentes são chamados diretamente pela ingestão; o broker distribui as notificações aos navegadores.

Na implementação, `TelemetryPoller.scan_once()` lê a lista de antenas do banco a cada varredura (sem o banco, segue com a última lista lida, para que a telemetria continue ao vivo), e avalia a validade das leituras antes da varredura. Se um controlador não responder, aplica um intervalo de espera individual antes de consultá-lo novamente; uma falha de conexão afeta o ciclo do barramento.

`TelemetryMonitor.ingest()` atualiza `ObservationStore`, acorda o laço de comandos (`CommandRunner.notify_telemetry`), enfileira a posição (`PositionRecorder.enqueue`), grava as transições de falha e comunicação em uma transação (`FaultMonitor.apply`) e publica os eventos, nessa ordem. Falhas no histórico ou na publicação são registradas no log e permitem os efeitos seguintes; uma falha ao gravar as transições propaga ao poller, que registra o problema e continua a varredura.

### Estado atual e frescor

O **frescor** indica se uma leitura é recente o suficiente para representar o estado atual da antena. O prazo padrão é de dez segundos. Por exemplo, uma posição recebida há um minuto continua sendo uma observação histórica, mas já não permite afirmar onde a antena está agora.

Quando a leitura vence, o sistema preserva seu horário e as evidências de falha, mas deixa de apresentar a telemetria como atual. A passagem do tempo é avaliada mesmo sem novas respostas. A validade usa os instantes de aquisição registrados pelo backend; uma resposta em que o relógio do controlador retrocedeu também é recebida para processamento.

Comunicação, movimento e falha são avaliados separadamente, como propriedades de `AntennaState`, para compor o estado exibido: `available`, `busy`, `unavailable` ou `fault`. Um bloqueio administrativo faz o estado de apresentação (`display_status`) valer `blocked`. A [consulta do estado da antena](antennas.md#estado-exibido) detalha essa combinação.

No código, `ObservationStore` mantém uma observação por antena. `read_started_at` identifica o início da leitura e permite verificar se ela ocorreu depois de uma escrita; `received_at` registra seu recebimento. Consultar a API utiliza esse estado em memória, sem provocar uma leitura MODBUS para cada navegador.

### Falhas, histórico e retomada da comunicação

Uma falha é acompanhada desde sua detecção até deixar de ser observada. Se reaparecer depois de encerrada, gera um novo episódio. A perda de comunicação é identificada pela idade da última resposta, enquanto os alarmes do controlador vêm da telemetria.

As posições históricas são gravadas quando há uma mudança significativa em pelo menos um eixo, de 0,1000° por padrão. Quando há evidência suficiente, a amostra é associada ao comando que explica o movimento, inclusive durante um rastreamento. Essa associação pode ficar vazia quando a origem da posição não é conhecida. A consulta `GET /antennas/{antenna_id}/positions` devolve cada amostra com sua origem (`origin`): o comando, seu tipo e quem o solicitou; no rastreamento, quem agendou a sessão. A consulta é paginada em blocos de até 500 amostras, e a interface lê todas as páginas do intervalo antes de montar o gráfico. Como só as mudanças são gravadas, a interface também pede `GET /antennas/{antenna_id}/positions/latest?before=<início>`, a última amostra observada até o início do intervalo, para mostrar a posição mantida desde a borda do período.

Na implementação, `FaultMonitor` mantém os episódios em `antenna_faults`; na partida, recupera esse acompanhamento e encerra episódios antigos de perda de comunicação. `TelemetryMonitor` parte do pressuposto de que toda antena está comunicando; uma antena que não responde até o prazo de frescor, contado desde que o monitor a viu pela primeira vez, abre um novo episódio. `PositionRecorder` recupera a última amostra do banco no primeiro uso, e `attribute_position()` relaciona a amostra, em `AntennaPositionSample.command_id`, ao comando vigente no instante da leitura, porque a gravação ocorre depois dela. Uma posição que não coube na fila ou cuja gravação falhou é tentada de novo na leitura seguinte.

Quando a comunicação retorna, `TelemetryMonitor` invalida a configuração em cache para que a próxima consulta leia os parâmetros do controlador.

## Máquina de estados

Cada episódio tem uma fase ativa, desde a detecção, e uma fase encerrada, quando a falha deixa de ser observada. No registro `antenna_faults`, o código e o eixo identificam a falha da antena; `cleared_at` guarda o instante de encerramento e fica vazio enquanto ela está ativa.

```mermaid
stateDiagram-v2
    [*] --> active: falha detectada
    active --> cleared: observação deixa de indicar a falha
    cleared --> [*]
```

As falhas do controlador são obtidas da telemetria. A perda de comunicação é detectada pelo frescor das leituras; ao iniciar, o backend encerra registros antigos dessa falha, e uma antena que continua sem responder depois do prazo de frescor abre um novo registro. Se a mesma falha reaparecer depois de encerrada, é criada outra linha de histórico. `observed_position` e `expected_position` são dados capturados na abertura quando a falha os fornece, não estados da máquina.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| Processo | `ObservationStore` | Última observação por antena; o frescor é recalculado em cada consulta. |
| PostgreSQL | `antenna_faults` | Episódios de falhas; cleared_at separa ativo de encerrado. |
| PostgreSQL | `antenna_position_history` | Somente mudanças significativas; sem snapshot completo da telemetria. |
| Processo | `PositionRecorder` e `TelemetryMonitor` | Fila e última posição gravada; falhas, comunicação e status já notificados. |

## Diagrama de classes

As classes separam aquisição, estado atual, avaliação de falhas e histórico de posições. Os métodos abaixo implementam o processamento descrito nas regras operacionais.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class TelemetryPoller {
        <<worker>>
        +run(stop) None
        +scan_once() None
        +next_interval() float
    }
    class TelemetryMonitor {
        <<service>>
        +restore(now) None
        +ingest(antenna, observation) None
        +evaluate_freshness(antennas, evaluated_at) None
    }
    class ObservationStore {
        <<service>>
        +put(observation) None
        +get(antenna, evaluated_at) AntennaState
        +get_many(antennas, evaluated_at) list~AntennaState~
    }
    class FaultMonitor {
        <<service>>
        +restore_active(now) dict
        +apply(antenna_id, transitions, at) None
    }
    class PositionRecorder {
        <<service>>
        +enqueue(antenna_id, telemetry, observed_at) None
        +run(stop) None
        +record(antenna_id, telemetry, observed_at) Optional~AntennaPositionSample~
    }
    class PositionHistoryService {
        <<service>>
        +list_positions(antenna_id, start, end, offset, limit) list~AntennaPositionSample~
        +latest_position(antenna_id) Optional~AntennaPositionSample~
    }
    class FaultHistoryService {
        <<service>>
        +list_faults(antenna_id, offset, limit) tuple
    }
    TelemetryPoller ..> TelemetryMonitor
    TelemetryMonitor ..> ObservationStore
    TelemetryMonitor ..> FaultMonitor
    TelemetryMonitor ..> PositionRecorder
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `TelemetryPoller` | `async run(stop: asyncio.Event) -> None`<br>`async scan_once() -> None`<br>`next_interval() -> float` | Varredura serial dos controladores e recuo por falha. |
| `TelemetryMonitor` | `async restore(*, now: datetime) -> None`<br>`async ingest(antenna: Antenna, observation: Observation) -> None`<br>`async evaluate_freshness(antennas: Sequence[Antenna], *, evaluated_at: datetime) -> None` | Ordena a ingestão, chama os efeitos em sequência e detecta mudanças de falha, comunicação e estado. |
| `ObservationStore` | `put(observation: Observation) -> None`<br>`observation(antenna_id: int) -> Observation \| None`<br>`get(antenna: Antenna, *, evaluated_at: datetime \| None=None) -> AntennaState`<br>`get_many(antennas: Sequence[Antenna], *, evaluated_at: datetime \| None=None) -> list[AntennaState]` | Guarda a última observação e projeta o estado com validade. |
| `FaultMonitor` | `async restore_active(*, now: datetime) -> dict[int, frozenset[FaultObservation]]`<br>`async apply(antenna_id: int, transitions: Sequence[FaultTransition], *, at: datetime) -> None` | Abre/encerra episódios de falha e restaura o acompanhamento. |
| `PositionRecorder` | `enqueue(antenna_id: int, telemetry: Telemetry, *, observed_at: datetime) -> None`<br>`async run(stop: asyncio.Event) -> None`<br>`async record(antenna_id: int, telemetry: Telemetry, *, observed_at: datetime) -> AntennaPositionSample \| None` | Persiste amostra quando há mudança significativa. |
| `PositionHistoryService` | `async list_positions(antenna_id: int, start: datetime, end: datetime, *, offset: int=0, limit: int=100) -> list[AntennaPositionSample]`<br>`async latest_position(antenna_id: int, *, before: datetime \| None=None) -> AntennaPositionSample \| None` | Consulta posições por intervalo e a última amostra, opcionalmente até `before`. |
| `FaultHistoryService` | `async list_faults(antenna_id: int, offset: int, limit: int) -> tuple[list[AntennaFault], int]` | Consulta o histórico de falhas. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `fault_observations` | `fault_observations(telemetry: Telemetry) -> tuple[FaultObservation, ...]` | Interpreta os flags do controlador/eixos como evidências de falha. |
| `fault_transitions` | `fault_transitions(previous: frozenset[FaultObservation], current: frozenset[FaultObservation]) -> tuple[FaultTransition, ...]` | Calcula aberturas e encerramentos entre dois conjuntos de falhas. |
| `attribute_position` | `async attribute_position(db: AsyncSession, antenna_id: int, telemetry: Telemetry, *, observed_at: datetime, tolerance: Decimal) -> UUID \| None` | Associa a amostra ao `follow_trajectory` aberto no instante da leitura (em modo de seguimento) ou ao último comando enviado até esse instante entre movimentos manuais e calibração: o movimento, se o alvo informado pelo controlador corresponder ao dele; a calibração, se a posição lida for a calibrada. Uma trajetória encerrada não explica posições posteriores. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `Observation` | `antenna_id: int`<br>`telemetry: Telemetry`<br>`read_started_at: datetime`<br>`received_at: datetime` | Leitura adquirida com início e recebimento UTC; a ordem e o frescor definem se ela pode confirmar uma operação. |
| `AntennaStatus` | `available`, `busy`, `unavailable`, `fault` | Disponibilidade operacional projetada para a API: available, busy, unavailable ou fault. |
| `Telemetry` | `timestamp: datetime`<br>`controller: ControllerState`<br>`azimuth: AxisState`<br>`elevation: AxisState`<br>`supply_voltage: SupplyVoltage`<br>`firmware_version: int` | Leitura física: RTC, controlador, eixos, tensão e firmware. |
| `AxisState` | `position: Decimal`<br>`target_position: Decimal`<br>`braking_position: Decimal`<br>`velocity: Decimal`<br>`target_velocity: Decimal`<br>`state_machine: int`<br>`motor_enabled: bool`<br>`moving: bool`<br>`direction: Rotation`<br>`target_direction: Rotation`<br>`accelerating: bool`<br>`decelerating: bool`<br>`braking_ramp: bool`<br>`out_of_sync: bool`<br>`driver_alarm: bool`<br>`minimum_limit: bool`<br>`maximum_limit: bool` | Posições, velocidades, máquina de estados e flags de um eixo. |
| `ControllerState` | `mode: ControlMode`<br>`trajectory: TrajectoryState`<br>`out_of_sync: bool`<br>`driver_alarm: bool`<br>`limit_switch: bool`<br>`storage_error: bool`<br>`free_trajectory_points: int` | Modo de controle, estado da trajetória, falhas e slots livres. |
| `AntennaState` | `antenna: Antenna`<br>`telemetry: Telemetry \| None`<br>`active_faults: frozenset[FaultObservation]`<br>`last_observed_at: datetime \| None`<br>`read_started_at: datetime \| None` | Projeção datada do cadastro e da leitura. `telemetry` só existe enquanto a leitura está dentro do frescor. Propriedades: `is_communicating` (há telemetria atual), `is_stale` (houve leitura, mas venceu), `is_moving` (eixo em movimento ou percurso em execução), `is_faulted` (há falha ativa, inclusive da última leitura vencida) e `status`, que combina as quatro: sem comunicação, `unavailable`; com falha, `fault`; em movimento, `busy`; senão, `available`. |
| `FaultObservation` | `code: FaultCode`<br>`axis: Axis \| None`<br>`observed_position: Decimal \| None`<br>`expected_position: Decimal \| None` | Evidência de falha por código/eixo com posições opcionais. |
| `AntennaPositionSample` | [Dicionário de `antenna_position_history`](../dados.md#entidade-antenna_position_history) | Amostra histórica persistida; a origem (`origin`) da resposta é derivada de `command_id`. |
| `DisplayStatus` | `AntennaStatus \| Literal["blocked"]` | O bloqueio administrativo altera a apresentação sem substituir as dimensões física e de comunicação. |
## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/antennas/telemetry/poller.py` | `TelemetryPoller` |
| `app/antennas/telemetry/monitor.py` | `TelemetryMonitor` |
| `app/antennas/telemetry/observations.py` | `ObservationStore`, `AntennaStatus`, `AntennaState` |
| `app/antennas/faults/service.py` | `FaultMonitor`, `FaultHistoryService` |
| `app/antennas/history/service.py` | `PositionRecorder`, `PositionHistoryService` |
| `app/antennas/faults/domain.py` | `fault_observations`, `fault_transitions`, `FaultObservation` |
| `app/antennas/history/attribution.py` | `attribute_position` |
| `app/antennas/domain.py` | `Observation`, `Telemetry`, `AxisState`, `ControllerState` |
| `app/antennas/history/models.py` | `AntennaPositionSample` |
| `app/antennas/history/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |
| `app/antennas/faults/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |

[Tempo real](realtime.md) e [banco de dados](../dados.md).
