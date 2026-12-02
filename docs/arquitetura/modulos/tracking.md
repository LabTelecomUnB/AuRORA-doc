# Rastreamento e passagens

O rastreamento coordena o movimento de uma antena para acompanhar um satélite durante uma passagem. O módulo calcula a trajetória, verifica as condições de operação e registra o agendamento. Quando chega a hora de preparar a antena, solicita a execução ao módulo de comandos, que envia os pontos ao controlador e acompanha o resultado.

**Localização:** `app/tracking/`.

## Conceitos do rastreamento

Uma passagem é o intervalo em que o satélite pode ser observado a partir da localização da antena, dentro do critério de elevação usado na previsão. A trajetória descreve para onde a antena deve apontar em cada instante desse intervalo.

| Conceito | Significado na operação |
| --- | --- |
| Trajetória | Sequência de pontos com instante, azimute e elevação, calculada para acompanhar a passagem. |
| Época orbital | Instante de referência dos elementos orbitais usados no cálculo; sua idade afeta a validade da previsão. Ver [dados orbitais](satellites.md#conceitos-orbitais). |
| Verificações prévias (*preflight*) | Avaliação da trajetória e das condições da antena antes de reservar ou iniciar a operação. |
| Antecedência de preparação (*lead time*) | Intervalo anterior à passagem usado para preparar os motores, posicionar a antena e carregar os primeiros pontos. |
| Horizonte de carga (*buffer*) | Trecho futuro da trajetória que precisa estar disponível no controlador para que ele continue o movimento enquanto novos pontos são enviados. |
| Continuidade do azimute (*wrap*) | Tratamento da passagem por 0°/360° para manter a sequência de apontamentos compatível com os limites de curso do equipamento. |

A **sessão de rastreamento** guarda a reserva da passagem e seu plano. O **comando de trajetória** executa esse plano no equipamento. O backend combina as informações dos dois para apresentar a fase e o resultado da operação.

## Regras operacionais

### Planejamento e agendamento

O usuário escolhe a antena, o satélite e o início da passagem desejada. O backend encontra a passagem correspondente, determina seu fim e calcula os pontos de apontamento. A prévia apresenta o plano e as condições que precisam ser atendidas, sem criar um agendamento.

Ao agendar, o sistema verifica se a janela está livre e se o plano pode ser reservado. Algumas condições, como a necessidade de calibrar a antena ou sincronizar seu relógio, podem ser resolvidas até a preparação; todas as condições exigidas para iniciar precisam estar atendidas no momento da execução. Essa distinção aparece na API como `can_schedule` e `can_start`. Recusam o agendamento: conflito de janela, passagem fora do alcance de apontamento, passagem que exige velocidade acima do máximo configurado em algum eixo, início próximo demais, elementos orbitais antigos e antena bloqueada. Um satélite desabilitado também não pode ser agendado.

O agendamento é gravado com a janela, a trajetória, a época dos elementos orbitais e o solicitante. A verificação final de sobreposição e bloqueio ocorre com o cadastro da antena protegido por um lock, para coordenar pedidos concorrentes. A trajetória gravada serve à consulta: na preparação, o agendador a recalcula com a localização atual da antena e só cria o comando se a localização não mudar entre o cálculo e o lock. Na implementação, `TrackingService.preview()` produz a prévia e `schedule()` registra a sessão.

A resposta do agendamento é `201` com a sessão criada (`TrackingSessionResponse`) e o cabeçalho `Location` apontando para `/tracking/sessions/{session_id}`. A consulta por período usa `GET /tracking/sessions`; `GET /antennas/{antenna_id}/tracking` retorna a sessão iniciada cujo comando ainda está aberto.

### Preparação e início

Antes da passagem, o agendador recalcula a trajetória com os elementos orbitais armazenados no satélite e verifica novamente as condições de início. Esses elementos são mantidos pela [atualização periódica dos satélites agendados](satellites.md#atualizacao-das-passagens-agendadas); se ainda faltarem elementos quando a janela começar, a sessão falha com `orbital_data_unavailable`. Isso leva em conta a posição e o estado atuais da antena, os limites do controlador, a validade dos elementos orbitais, a calibração, o relógio e o espaço para pontos futuros no controlador.

A calibração é exigida quando houve alarme de driver ou de motor sem uma calibração concluída depois dele; sem alarme registrado, não é exigida. O operador realiza a calibração e o ajuste do relógio por comandos administrativos. O desvio máximo do relógio do controlador é de dois segundos. A trajetória considera a continuidade do azimute, os limites de curso e elevações de 0° a 90°. Como o controlador conta a posição sem dar a volta, `fit_azimuth` desfaz o salto de 360° para 0° e desloca a passagem inteira por voltas completas até caber nos limites de azimute configurados, escolhendo a volta mais próxima da posição atual; uma passagem que cruza o norte só é recusada quando nenhuma volta cabe. Dentro da antecedência de preparação, a margem mínima de início inclui o tempo de deslocamento até o primeiro ponto na velocidade máxima.

O agendador verifica as sessões a cada dois segundos, com antecedência padrão de preparação de 180 segundos. Se a antena estiver ocupada, faltarem elementos orbitais ou alguma condição de início não for atendida, aguarda e tenta de novo no próximo ciclo. Se a janela começar sem que as condições sejam atendidas, a sessão termina com falha e registra o motivo.

Quando a preparação pode começar, a criação do comando de trajetória e sua associação à sessão são confirmadas na mesma transação. No código, `TrackingScheduler` coordena essa etapa, `TrackingPlanner` usa Skyfield para o cálculo e `TrackingValidator` avalia as condições. O comando criado é `follow_trajectory`, submetido por `CommandService.lock_antenna`, sob o lock da antena, com quem agendou a sessão como solicitante; assim, a atividade da antena e o último movimento mostram essa pessoa. A auditoria registra o início como ação do sistema (`antenna.tracking.started`). Os cálculos são executados por `asyncio.to_thread` para não bloquear as demais tarefas.

### Execução, cancelamento e consulta de passagens

O executor de comandos prepara a antena, carrega os pontos e acompanha o movimento até o fim. A sequência está em [seguir trajetória](commands.md#seguir-trajetoria).

Antes da execução, cancelar remove a sessão da agenda ativa. Durante a execução, cancelar solicita uma parada suave para o comando daquela sessão; a operação é encerrada quando o STOP é confirmado. Quando o comando termina, por conclusão, falha ou parada, a sessão libera a janela.

A rota de cancelamento é `DELETE /antennas/{antenna_id}/tracking/{session_id}`. O serviço chama `TrackingSession.cancel()` para uma sessão ainda agendada; para uma sessão com comando aberto, solicita STOP. Uma operação já encerrada recusa um novo cancelamento.

Após um reinício do backend, trajetórias interrompidas recebem o motivo `backend_restart` e uma solicitação de STOP, conforme a [recuperação dos comandos](commands.md#reinicio).

Para consultar previsões sem agendar, as rotas `/passes` devolvem passagens e trajetórias; `/passes/next` devolve a próxima janela nas 24 horas seguintes.

## Máquina de estados

O acompanhamento usa duas representações: o **estado persistido da sessão** registra o agendamento e sua entrega ao executor; a **fase da operação** mostra o progresso e o resultado ao usuário.

### Estado persistido da sessão

Uma sessão começa agendada (`scheduled`). Ao criar o comando de trajetória, passa a `started` e mantém o vínculo com esse comando. Cancelamento e falha anteriores à execução são registrados na própria sessão. Quando o comando termina, o próximo tick do agendador (a cada 2 s) define o estado final da sessão.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Estado persistido da sessão" data-diagram-width="1200px" tabindex="0">

```mermaid
flowchart LR
    scheduled["Agendada<br/>scheduled"] -->|comando criado| started["Execução delegada ao comando<br/>started"]
    scheduled -->|cancelada antes da execução| cancelled["Cancelada<br/>cancelled"]
    scheduled -->|não pôde iniciar| failed["Falhou<br/>failed"]
    started -->|trajetória concluída| completed["Concluída<br/>completed"]
    started -->|parada confirmada| cancelled
    started -->|comando falhou| failed
```

</div>

Em `started`, o progresso é obtido do comando associado. Quando o comando termina, inclusive no reinício ou no encerramento do backend, o tick seguinte do `TrackingScheduler` (`TrackingRepository.close_finished()`) grava na sessão `completed`, `failed` ou `cancelled`; o módulo de antenas não chama o tracking. No banco, `scheduled` e `started` reservam a janela; `completed`, `cancelled` e `failed` preenchem o encerramento da sessão em `finished_at`.

### Fase da operação

A fase apresentada pela API combina a sessão e seu comando. A preparação inclui posicionar a antena e carregar os pontos; a execução começa quando o percurso é iniciado no controlador.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Fase da operação" data-diagram-width="1200px" tabindex="0">

```mermaid
stateDiagram-v2
    state "Agendada (scheduled)" as scheduled
    state "Em preparação (preparing)" as preparing
    state "Em execução (running)" as running
    state "Concluída (completed)" as completed
    state "Falhou (failed)" as failed
    state "Cancelada (cancelled)" as cancelled
    [*] --> scheduled
    scheduled --> preparing: comando criado
    scheduled --> cancelled: cancelamento
    scheduled --> failed: não pôde iniciar
    preparing --> running: percurso iniciado
    preparing --> cancelled: parada confirmada
    preparing --> failed: falha na preparação
    running --> completed: trajetória concluída
    running --> cancelled: parada confirmada
    running --> failed: falha na execução
    completed --> [*]
    cancelled --> [*]
    failed --> [*]
```

</div>

No código, `TrackingStatus` representa o estado persistido e `TrackingPhase` representa a fase calculada. Depois de iniciada, a operação fica em `preparing` enquanto o comando não tem `started_at`, passa a `running` quando o percurso começa e apresenta `completed`, `failed` ou `cancelled` ao terminar. Os [índices operacionais](../dados.md#integridade-e-indices-operacionais) protegem a reserva das janelas.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `tracking_sessions` | Janela, GP epoch, trajetória planejada, `command_id` e a falha anterior ao início. |
| PostgreSQL | `antenna_commands` | O comando `follow_trajectory`: pontos enviados, início do percurso e resultado. |
| Processo | `TrackingRuntime` | Planner, validator e scheduler compartilhados. |
| Controlador | `Percurso em buffer e estado reportado` | Pontos aceitos, slots livres e estado da execução; SQL não substitui essa evidência. |

Cada agendamento cria uma sessão em `tracking_sessions`, com a janela da passagem, a trajetória e o vínculo com o comando responsável pela execução.

## Diagrama de classes

O planejamento, a validação e o agendamento apresentados acima correspondem às classes abaixo. O executor físico é descrito no [módulo de comandos](commands.md).

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class TrackingService {
        <<service>>
        +preview(antenna_id, window_start, satellite_id) tuple
        +schedule(antenna_id, window_start, satellite_id, actor) TrackingSession
        +cancel(antenna_id, session_id, actor) None
    }
    class TrackingPlanner {
        <<service>>
        +plan_pass(antenna, satellite, window_start) tuple
        +plan_window(elements, antenna, window_start, window_end) TrackingPlan
    }
    class TrackingValidator {
        <<service>>
        +validate(antenna, plan, orbital_epoch, now) TrackingPreview
    }
    class TrackingScheduler {
        <<worker>>
        +run(stop) None
        +start(session_id, now) None
    }
    class TrackingRepository {
        <<repository>>
        +add(tracking) TrackingSession
        +find_conflict(antenna_id, start, end) Optional~TrackingSession~
    }
    class TrackingSession {
        <<SQLAlchemy>>
        +start(command, orbital_epoch) None
        +fail(failure, at) None
    }
    class AntennaPassService {
        <<service>>
        +predict(antenna_id, start, end, satellite_id, minimum_elevation_deg) tuple
        +next_window(antenna_id, start, satellite_id, minimum_elevation_deg) Optional~PassWindow~
    }
    TrackingService ..> TrackingPlanner
    TrackingService ..> TrackingValidator
    TrackingService ..> TrackingRepository
    TrackingScheduler ..> TrackingPlanner
    TrackingScheduler ..> TrackingValidator
    TrackingScheduler ..> TrackingRepository
    TrackingRepository --> TrackingSession
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `TrackingService` | `async preview(antenna_id: int, window_start: datetime, satellite_id: int) -> tuple[Satellite, TrackingPreview]`<br>`async schedule(antenna_id: int, window_start: datetime, satellite_id: int, actor: User) -> TrackingSession`<br>`async get_active(antenna_id: int) -> TrackingSession \| None`<br>`async list_between(start: datetime, end: datetime) -> list[TrackingSession]`<br>`async get_detail(session_id: UUID) -> TrackingSession`<br>`async cancel(antenna_id: int, session_id: UUID, actor: User) -> None` | Prévia, agendamento, consulta e cancelamento de sessões. |
| `TrackingPlanner` | `async plan_pass(antenna: Antenna, satellite: Satellite, window_start: datetime) -> tuple[OrbitalElements, TrackingPlan]`<br>`async plan_window(elements: OrbitalElements, antenna: Antenna, window_start: datetime, window_end: datetime) -> TrackingPlan` | Encontra o passe e calcula sua trajetória. |
| `TrackingValidator` | `async validate(antenna: Antenna, plan: TrackingPlan, *, orbital_epoch: datetime, now: datetime) -> TrackingPreview` | Ajusta o azimute à faixa do controlador e consolida as pendências de preflight. |
| `TrackingScheduler` | `async run(stop: asyncio.Event) -> None`<br>`async tick() -> None`<br>`async start(session_id: UUID, *, now: datetime) -> None` | A partir do lead time, replaneja, valida e cria o comando `follow_trajectory`; no início da janela, faz falhar a sessão que não conseguiu começar. |
| `TrackingRepository` | `async add(tracking: TrackingSession) -> TrackingSession`<br>`async get(session_id: UUID, *, lock: bool=False) -> TrackingSession \| None`<br>`async find_active(antenna_id: int) -> TrackingSession \| None`<br>`async find_with_requester(session_id: UUID) -> TrackingSession \| None`<br>`async list_between(start: datetime, end: datetime) -> list[TrackingSession]`<br>`async find_conflict(*, antenna_id: int, start: datetime, end: datetime) -> TrackingSession \| None`<br>`async list_due_ids(*, now: datetime, lead_time: timedelta) -> list[UUID]`<br>`async list_scheduled_satellites() -> list[Satellite]` | Persistência, conflitos, sessões ativas e trabalhos devidos. |
| `TrackingSession` | `points: tuple[TrajectoryPoint, ...]`<br>`phase: TrackingPhase`<br>`failure: CommandEndReason \| TrackingFailure \| None`<br>`start(command: AntennaCommand, *, orbital_epoch: datetime) -> None`<br>`cancel(*, at: datetime) -> None`<br>`fail(failure: TrackingFailure, *, at: datetime) -> None` | Janela, plano e vínculo com o comando; pontos, fase e motivo vêm do comando depois do início. O método `cancel()` da entidade é usado antes da execução; o serviço solicita STOP quando o comando da sessão está aberto. |
| `AntennaPassService` | `async predict(antenna_id: int, start: datetime, end: datetime, *, satellite_id: int, minimum_elevation_deg: float) -> tuple[Satellite, OrbitalElements, list[SatellitePass]]`<br>`async next_window(antenna_id: int, start: datetime, *, satellite_id: int, minimum_elevation_deg: float) -> PassWindow \| None` | Previsão das passagens e da próxima janela. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `build_trajectory` | `build_trajectory(satellite: EarthSatellite, location: GeoLocation, start: datetime, end: datetime, *, interval: timedelta) -> tuple[TrajectoryPoint, ...]` | Amostra a janela, incluindo o instante final, e produz pontos tipados. |
| `fit_azimuth` | `fit_azimuth(points: tuple[TrajectoryPoint, ...], configuration: Configuration \| None, *, current_azimuth: Decimal \| None) -> tuple[TrajectoryPoint, ...] \| None` | Desfaz a passagem por 0°/360° e desloca a trajetória por voltas para caber nos limites de azimute; sem configuração, usa 0° a 360°. Devolve `None` quando nenhuma volta cabe. |
| `plan_issues` | `plan_issues(plan: TrackingPlan, commanded: tuple[TrajectoryPoint, ...] \| None, observed: AntennaState, configuration: Configuration \| None, *, limits: TrackingLimits, calibration_required: bool, now: datetime, orbital_epoch: datetime) -> tuple[TrackingIssue, ...]` | Avalia alcance de apontamento, velocidade média entre pontos contra a velocidade máxima de cada eixo (`axes_over_velocity`), idade orbital, margem de início, estado, RTC, calibração e buffer. |
| `required_slots` | `required_slots(point_count: int, *, interval: timedelta, buffer: timedelta) -> int` | Calcula a quantidade mínima de slots para o horizonte de carga (em `antennas/commands/steps.py`, usado também pela execução). |
| `observer` | `observer(antenna: Antenna) -> GeoLocation` | Converte a localização da antena para o referencial de cálculo orbital. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `TrackingStatus` | [`tracking_sessions.status` no dicionário](../dados.md#valores-dos-campos-categoricos) | `scheduled`, `started`, `completed`, `cancelled`, `failed`. O comando decide como uma sessão `started` termina. |
| `TrackingFailure` | [`tracking_sessions.failure_code` no dicionário](../dados.md#valores-dos-campos-categoricos) | Por que a sessão não começou: `preflight_rejected`, `orbital_data_unavailable`, `antenna_busy`. |
| `TrackingPhase` | `scheduled`, `preparing`, `running`, `completed`, `failed`, `cancelled` | Fase mostrada na API, derivada da sessão e do comando. |
| `TrackingPlan` | `window_start: datetime`<br>`window_end: datetime`<br>`interval: timedelta`<br>`points: tuple[TrajectoryPoint, ...]` | Janela, intervalo de amostragem e pontos futuros de apontamento calculados para uma passagem. |
| `TrackingPreview` | `plan: TrackingPlan`<br>`commanded: tuple[TrajectoryPoint, ...] \| None`<br>`issues: tuple[TrackingIssue, ...]` | Plano, a mesma passagem ajustada à faixa de azimute do controlador (`None` fora do alcance) e as pendências; can_schedule e can_start são projeções calculadas dessas pendências. O comando `follow_trajectory` recebe `commanded`. |
| `TrackingRequest` | `window_start: AwareDatetime`<br>`satellite_id: int` | Seleção do satélite e início de passagem; a janela final e a trajetória são determinadas pelo backend. |
| `TrackingSession` | [Dicionário de `tracking_sessions`](../dados.md#entidade-tracking_sessions) | Agenda e plano; o progresso fica no comando apontado por `command_id`. |
| `TrackingIssue` | `code: TrackingIssueCode`<br>`context: dict[str, ErrorValue]` | Uma pendência de preflight e os dados necessários para explicá-la. |
| `TrackingIssueCode` | Recusam o agendamento: `schedule_conflict`, `out_of_pointing_range`, `exceeds_axis_velocity`, `start_too_soon`, `orbital_data_stale`, `antenna_blocked`.<br>Impedem só o início: `antenna_unavailable`, `antenna_faulted`, `antenna_busy`, `configuration_unavailable`, `clock_skew`, `trajectory_buffer_full`, `calibration_required`. | Código da pendência; `TrackingIssue.blocks_scheduling` separa os dois grupos. |
| `TrackingLimits` | `maximum_orbital_age: timedelta`<br>`minimum_start_lead_time: timedelta`<br>`preparation_lead_time: timedelta`<br>`minimum_buffer: timedelta`<br>`maximum_clock_skew: timedelta` | Limites das verificações, montados em `TrackingRuntime` a partir de `Settings` e das constantes do domínio. |
| `TrajectoryPoint` | `azimuth: Decimal`<br>`elevation: Decimal`<br>`instant: datetime` | Ponto com azimute/elevação em graus e instante com fuso. |
| `PassWindow` | `window_start: datetime`<br>`window_end: datetime`<br>`culmination: datetime`<br>`max_elevation_deg: Decimal` | Próxima janela de visibilidade, sem trajetória completa. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/tracking/service.py` | `TrackingService` |
| `app/tracking/planner.py` | `TrackingPlanner`, `build_trajectory` |
| `app/tracking/validator.py` | `TrackingValidator` |
| `app/tracking/scheduler.py` | `TrackingScheduler` |
| `app/tracking/repository.py` | `TrackingRepository` |
| `app/tracking/models.py` | `TrackingSession`, `TrackingStatus`, `TrackingFailure`, `TrackingPhase` |
| `app/tracking/passes/service.py` | `AntennaPassService` |
| `app/tracking/observer.py` | `observer` |
| `app/tracking/policies.py` | `fit_azimuth`, `plan_issues` |
| `app/tracking/domain.py` | `TrackingPlan`, `TrackingPreview`, `TrackingIssue`, `TrackingIssueCode`, `TrackingLimits` |
| `app/tracking/schemas.py` | `TrackingRequest`, respostas |
| `app/tracking/router.py`, `app/tracking/passes/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |

[Fluxos de operação](../fluxos-comandos.md#rastreamento-agendado) e [hardware e barramento MODBUS](hardware.md).
