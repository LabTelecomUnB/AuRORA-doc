# Comandos e execução

Um comando representa um pedido para alterar o estado da antena, como mover os eixos, calibrar a posição ou ajustar o relógio. O backend registra o pedido, verifica quando ele pode ser executado e acompanha a resposta do equipamento até determinar o resultado.

O recebimento do pedido, o envio ao controlador e a conclusão do movimento são etapas diferentes. Por exemplo, o controlador pode aceitar uma posição de destino enquanto os motores ainda estão em movimento. A telemetria permite acompanhar essa execução.

**Localização:** `app/antennas/commands/`.

## Funcionamento

Cada antena tem um executor que analisa o comando aberto e a leitura mais recente do controlador. Ele decide se deve aguardar, enviar uma operação ou encerrar o comando. As escritas de todas as antenas passam pela fila compartilhada do barramento.

- **Exclusividade:** uma antena executa um comando comum por vez. A parada, chamada de STOP, possui um registro separado para poder interromper uma operação em curso.
- **Prioridade de parada:** um STOP cancela pedidos pendentes e é atendido no próximo passo, depois de terminar o lote de escritas já iniciado. Uma falha do sistema preserva a parada admitida.
- **Acompanhamento:** novas leituras e novos pedidos acordam o executor; prazos também são reavaliados periodicamente.
- **Tratamento da incerteza:** uma escrita sem resposta pode ter chegado ao controlador. Movimentos não são reenviados automaticamente; a parada é reenviada até que o estado esperado seja confirmado.

A identificação de um pedido também permite tratar repetições do cliente. A **idempotência** garante que repetir um pedido compatível com a mesma chave recupere o comando já criado. Isso evita criar outro movimento por causa de uma repetição da chamada HTTP. A chave é enviada em `Idempotency-Key` e vale para a antena e o solicitante. Reutilizá-la com outro pedido gera erro `422`. A escrita de configuração não usa a chave, porque repeti-la grava os mesmos valores. Um novo comando retorna `202` com seu identificador e o cabeçalho `Location`; uma repetição compatível retorna `200` com o comando existente. As [funções e regras](#funcoes-e-regras) indicam os componentes responsáveis pelas verificações.

Na admissão, o alvo é validado antes do lock do cadastro; idempotência, estado e exclusividade são revalidados sob o lock antes da gravação. O ajuste de relógio (`set_clock`) dispensa a leitura do estado físico, mas segue essa coordenação.

No código, `CommandService` recebe e registra os pedidos; `CommandRunner` mantém o laço por antena; `CommandHandler` executa cada passo. Os comandos abertos são lidos do banco a cada passo, sem cópia em memória entre um passo e outro. O rastreamento usa esse mesmo caminho por meio de `follow_trajectory`. Os índices do banco protegem a exclusividade e a chave de idempotência mesmo com pedidos concorrentes.

## Confirmação por leitura

Uma leitura usada para confirmar uma operação precisa refletir o estado posterior ao envio. Uma leitura antiga pode mostrar os motores parados porque foi feita antes de o movimento começar; usá-la para encerrar o comando produziria um resultado incorreto.

O backend registra os limites da tentativa de escrita e aguarda uma leitura iniciada depois de ela terminar. Mesmo quando não há resposta à escrita, essa leitura pode revelar que o controlador recebeu e executou o pedido.

| Campo | Significado |
| --- | --- |
| `sent_at` | Gravado antes do envio, permite identificar uma operação que pode ter alcançado o equipamento caso o backend seja interrompido. |
| `written_at` | Gravado ao terminar a tentativa, marca a referência a partir da qual uma nova leitura pode confirmar o resultado. |

O executor não decide outro passo enquanto a escrita está em curso. Leituras iniciadas na espera do barramento ou durante o envio de um lote ficam anteriores a `written_at`; o prazo original de confirmação continua valendo. Um STOP admitido durante o envio aguarda esse lote terminar.

A evidência de conclusão depende da operação:

| Comando | Confirmado quando |
| --- | --- |
| Movimento | Os eixos estão parados no alvo, dentro de `MOTION_POSITION_TOLERANCE_DEGREES`, e a antena não está em falha. O prazo é o tempo de percurso estimado mais `MOTION_TRAVEL_MARGIN_SECONDS`; a falta de avanço é avaliada por `MOTION_STALL_SECONDS`. |
| Habilitar, desabilitar ou resetar motores | A leitura mostra a habilitação esperada; no reset, o alarme de driver também precisa estar desativado. |
| Calibração | A posição lida corresponde à posição informada. |
| Relógio | O relógio do controlador corresponde ao instante enviado mais o tempo decorrido, dentro do desvio permitido. Sem instante solicitado, envia o valor de `sent_at`. |
| Configuração | Uma releitura direta dos parâmetros corresponde aos valores escritos. Endereço e baud rate, aplicados após reinício, ficam fora da comparação. |
| Reset do controlador ou restauração de fábrica | A resposta da escrita MODBUS determina o resultado. |
| STOP | Os eixos estão parados, os motores desabilitados e a lista de percurso vazia. Sem confirmação, a parada é reenviada a cada `STOP_RESEND_SECONDS` (cinco segundos por padrão), sem prazo: só a parada confirmada a encerra. |

Movimento sem confirmação no prazo (`motion_timeout`), sem avanço (`position_stalled`) ou com a antena em falha (`antenna_faulted`) solicita interrupção por `Abort`. A falha vem antes da verificação do alvo: com um alarme ALM, a posição contada pelo controlador deixa de corresponder à real, e chegar ao alvo não confirma o movimento. Um comando que não move a antena termina com `failed` e `not_confirmed` quando seu prazo vence. Erros que garantem que nada foi enviado, como barramento encerrado ou valor incompatível com o protocolo, encerram o comando como falha imediatamente. A [máquina de estados](#maquina-de-estados) mostra como a interrupção aguarda a confirmação do STOP.

## Seguir trajetória

Uma trajetória contém pontos de apontamento associados a instantes futuros. Como o controlador tem espaço limitado, o backend carrega um lote inicial e envia novos pontos à medida que há vagas na lista. A telemetria informa o espaço disponível e o progresso do percurso.

```text
Preparação: habilitar motores → limpar lista → ir ao primeiro ponto
            → aguardar espaço para o lote inicial → carregar pontos e iniciar
Execução:   enviar mais pontos quando houver espaço
Conclusão:  todos os pontos enviados e lista do controlador vazia
```

O comando que acompanha essa sequência é `follow_trajectory`. Seus parâmetros guardam os pontos, `points_sent` registra quantos foram enviados e `started_at` indica o início do percurso no controlador.

Se a antena não puder começar até o instante do primeiro ponto (`preparation_timeout`), o comando falha se nada tiver sido enviado; caso contrário, solicita interrupção. Durante a preparação, uma antena em falha aguarda sem rearmar os motores. Um erro em qualquer escrita da sequência, na preparação ou na execução, solicita interrupção com `trajectory_write_failed`.

Depois do início, uma falha da antena ou do percurso, a falta de pontos antes do fim ou o vencimento da janela, `TRACKING_END_TIMEOUT_SECONDS` após o último ponto (dois minutos por padrão), solicita STOP. Os motivos registrados são `antenna_faulted`, `trajectory_failed`, `trajectory_underrun` e `tracking_timeout`. O [módulo de rastreamento](tracking.md) explica o cálculo e o agendamento que originam esse comando.

## Máquina de estados

```mermaid
stateDiagram-v2
    [*] --> pending: pedido admitido
    pending --> running: primeira escrita
    pending --> cancelled: STOP (superseded) ou bloqueio (antenna_blocked) antes da escrita
    pending --> failed: recusado antes da primeira escrita, preparação vencida sem envio ou reinício

    running --> succeeded: leitura confirma o resultado
    running --> failed: sem confirmação no prazo ou erro sem envio
    running --> aborting: Abort (grava end_reason e cria STOP)
    running --> cancelled: STOP confirmado (stopped)
    aborting --> failed: STOP confirmado

    succeeded --> [*]
    failed --> [*]
    cancelled --> [*]
```

Quando uma falha exige interromper um movimento, o comando passa a `aborting` e preserva o motivo em `end_reason`. O sistema então cria um STOP e aguarda sua confirmação para encerrar o comando. Até essa confirmação, a antena continua ocupada. O [fluxo de comandos](../fluxos-comandos.md) mostra a sequência entre os componentes.

## Reinício

Após uma interrupção do backend, o controlador pode ter continuado um movimento. A recuperação avalia os comandos abertos antes de iniciar os executores, preservando a parada como forma de encerrar operações que podem estar em andamento.

Na implementação, `recover_commands` encerra pedidos ainda `pending` e escritas de configuração em curso como `failed`, com motivo `backend_restart`. Comandos que movem a antena recebem esse motivo e um STOP; os demais seguem para confirmação pela leitura. Um STOP aberto continua sendo reenviado.

No encerramento ordenado, `stop_on_shutdown` registra um STOP para cada antena com comando que move e, antes de o barramento fechar, envia frenagem e limpeza da trajetória às antenas com comunicação. Assim o controlador não segue o percurso carregado enquanto o backend está fora do ar.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `antenna_commands` | Intenções, alvos congelados, idempotência, progresso e resultado. |
| Processo | `CommandRunner` | Um evento de despertar por antena. |
| Processo | `CommandHandler` | Última posição por eixo para o detector de travamento. |

## Diagrama de classes

Os serviços e executores abaixo implementam o recebimento, a decisão do próximo passo e o acompanhamento descritos nesta página.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class CommandService {
        <<service>>
        +submit(antenna_id, request, requested_by, idempotency_key, audit_event) tuple
        +stop(antenna_id, mode, requested_by, idempotency_key) tuple
        +lock_antenna(antenna_id) LockedAntennaScope
    }
    class CommandRunner {
        <<worker>>
        +notify(antenna_id) None
        +run(stop) None
    }
    class CommandHandler {
        <<service>>
        +advance(antenna_id) AdvanceResult
    }
    class CommandValidator {
        <<service>>
        +target(antenna, request) Target
    }
    class CommandRepository {
        <<repository>>
        +add(command) AntennaCommand
        +list_open(antenna_id, lock) list~AntennaCommand~
    }
    class AntennaCommand {
        <<SQLAlchemy>>
        +send(at, deadline_at) None
        +finish(status, at, reason) None
        +abort(reason) None
    }
    CommandService ..> CommandRepository
    CommandService ..> CommandValidator
    CommandRunner ..> CommandHandler
    CommandHandler ..> CommandRepository
    CommandRepository --> AntennaCommand
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `CommandService` | `async submit(antenna_id: int, request: CommandRequest, requested_by: User \| None, idempotency_key: str \| None=None, *, audit_event: AuditEvent \| None=None) -> tuple[AntennaCommand, bool]`<br>`lock_antenna(antenna_id: int) -> AsyncContextManager[LockedAntennaScope]`<br>`async stop(antenna_id: int, *, mode: StopMode, requested_by: User \| None, idempotency_key: str \| None=None) -> tuple[AntennaCommand, bool]`<br>`async get_command(...)`, `list_commands(...)`, `last_movement(...)`, `last_calibration(...)` | Admissão, idempotência, STOP e consultas. `lock_antenna` abre a transação que segura o lock da antena e serve também ao bloqueio e ao rastreamento; a mudança é anunciada depois do commit. |
| `CommandRunner` | `notify(antenna_id: int) -> None`<br>`async run(stop: asyncio.Event) -> None` | Um laço por antena. Acorda por notificação (nova leitura, novo comando) ou a cada `RECHECK_SECONDS` (um segundo). No mesmo intervalo, procura no banco comandos abertos cuja notificação tenha se perdido. |
| `CommandHandler` | `async advance(antenna_id: int) -> AdvanceResult` | Um passo: trava a antena e os comandos abertos, decide, grava e escreve. Devolve `progressed` (roda de novo já, sem esperar leitura), `waiting` (aguarda leitura, pedido ou prazo) ou `idle` (sem comando aberto). |
| `CommandValidator` | `async target(antenna: Antenna, request: Motion) -> Target` | Calcula o alvo absoluto e verifica limites e motores. |
| `CommandRepository` | `list_open(antenna_id: int \| None=None, *, lock: bool=False)` e consultas | Consultas, travas e chaves de idempotência. |
| `AntennaCommand` | `send`, `finish`, `abort`, `end_by_stop` | Ciclo de vida, progresso da trajetória, prazos e resultado. |

Em `AntennaCommand`, a propriedade `is_open` indica se o comando ainda não foi encerrado, e `moves_the_antenna` identifica os tipos que movimentam a antena. Os campos persistidos estão no [dicionário de comandos](../dados.md#entidade-antenna_commands).

## Funções e regras

| Função | Arquivo | Finalidade |
| --- | --- | --- |
| `admission_refusal(state, kind)` | `policies.py` | Regras de estado por tipo de comando: bloqueio, comunicação, falha, movimento. Devolve o motivo da recusa, usado também pelo executor antes da primeira escrita. |
| `check_admission(state, kind)` | `policies.py` | Converte a recusa de `admission_refusal` no erro da API. |
| `confirmed(command, state, *, tolerance)` | `policies.py` | Diz se uma leitura iniciada depois de `written_at` confirma o comando. |
| `at_rest(telemetry)` | `policies.py` | Confirmação do STOP: parado, motores desabilitados, lista vazia. |
| `failure_reason(error)` | `policies.py` | Converte a falha do barramento no motivo de encerramento do comando. |
| `may_have_been_sent(error)` | `app/antennas/hardware/errors.py` | Diz se a escrita pode ter chegado ao controlador. |
| `confirmation_deadline(...)` | `policies.py` | Prazo: percurso mais folga para movimento; folga fixa para os demais. |
| `next_step`, `stop_step`, `trajectory_step` | `steps.py` | Decidem o próximo passo: `Wait`, `Send`, `Finish` ou `Abort`. |
| `required_slots(...)` | `steps.py` | Pontos que precisam caber na lista antes de iniciar a trajetória. |
| `write_stop(db, antenna_id, *, mode, replace, ...)` | `service.py` | Único lugar que grava um STOP; cancela a fila e, com `replace=True` (operador), substitui o STOP aberto; sem `replace`, mantém o aberto. |
| `execute_command(gateway, slave_id, command)` | `handler.py` | Traduz o pedido tipado nas chamadas do gateway. |
| `recover_commands(session_factory)` | `recovery.py` | Reinício: nada é retomado. |
| `stop_on_shutdown(session_factory, gateway, state)` | `recovery.py` | Encerramento: STOP registrado e, antes de o barramento fechar, frenagem suave e limpeza da trajetória do que pode estar em movimento. |
| `last_calibration(db, antenna_id)` | `calibration.py` | Última calibração e necessidade de refazê-la após alarme. |
| `needs_calibration(session_factory, antenna_id)` | `calibration.py` | Necessidade de calibração, consultada pelas verificações do rastreamento. |

## Passos

As decisões do executor são representadas pelos valores abaixo. Eles correspondem a aguardar, enviar, concluir ou interromper uma operação.

| Passo | Efeito |
| --- | --- |
| `Wait` | Aguarda nova leitura, novo pedido ou reavaliação de prazo, sem escrever no equipamento. |
| `Send` | Registra e envia a próxima escrita, conforme as [regras de confirmação](#confirmacao-por-leitura). |
| `Finish` | Encerra o comando com o estado e o motivo. Encerrar o STOP encerra o comando que movia a antena. |
| `Abort` | Passa um comando que move a antena a `aborting`, com o motivo em `end_reason`, e cria um STOP do sistema. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/antennas/commands/service.py` | `CommandService`, `LockedAntennaScope`, `write_stop` |
| `app/antennas/commands/runner.py` | `CommandRunner` |
| `app/antennas/commands/handler.py` | `CommandHandler`, `AdvanceResult`, `execute_command` |
| `app/antennas/commands/steps.py` | `Step`, `ExecutionLimits`, `next_step`, `stop_step`, `trajectory_step`, `required_slots` |
| `app/antennas/commands/policies.py` | `admission_refusal`, `check_admission`, `confirmed`, `at_rest`, `failure_reason`, `confirmation_deadline` |
| `app/antennas/commands/validator.py` | `CommandValidator` |
| `app/antennas/commands/repository.py` | `CommandRepository` |
| `app/antennas/commands/models.py` | `AntennaCommand`, `CommandType`, `CommandStatus`, `CommandEndReason` |
| `app/antennas/commands/parameters.py` | Pedidos tipados, incluindo `FollowTrajectory` |
| `app/antennas/commands/recovery.py` | `recover_commands`, `stop_on_shutdown` |
| `app/antennas/commands/calibration.py` | `last_calibration`, `needs_calibration` |
| `app/antennas/commands/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |

[Fluxos de operação](../fluxos-comandos.md) e [hardware e barramento MODBUS](hardware.md).
