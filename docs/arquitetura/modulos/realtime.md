# Notificações e SSE

As notificações permitem que o navegador acompanhe mudanças nas antenas enquanto a página está aberta. A conexão SSE (*Server-Sent Events*) é uma conexão HTTP mantida aberta pela qual o backend envia atualizações ao navegador.

Ao conectar, o navegador recebe uma visão completa do estado atual, chamada de **snapshot**. Depois, recebe as mudanças publicadas para as antenas e os rastreamentos. Na **publicação e assinatura** (*Observer*), um distribuidor de eventos, chamado de **broker**, encaminha essas atualizações às filas de cada conexão. A rota usada é `GET /events`, uma por navegador, aberta enquanto houver um usuário autenticado na interface.

**Localização:** `app/realtime/`. Os eventos de cada domínio ficam em `app/antennas/events.py` e `app/tracking/events.py`.

## Regras operacionais

### Conexão inicial e reconexão

A conexão precisa combinar um estado inicial com as mudanças que ocorrerem em seguida. Para evitar uma lacuna entre esses momentos, o backend primeiro registra a assinatura que receberá os novos eventos e então captura o estado inicial e a sequência correspondente.

Enquanto esse snapshot é enviado, eventos podem se acumular na fila da conexão. O backend usa a sequência capturada para descartar os eventos de estado anteriores ao snapshot (`in_snapshot`). Assim, eventos antigos da fila não sobrescrevem uma informação mais recente. Os demais eventos, como bloqueio e comando, são sempre entregues, porque o snapshot não contém o que eles informam.

Na implementação, `sse_events()` assina o broker e pede o snapshot a `AntennaRuntime.snapshot()`, que captura a sequência e os estados sem `await` entre essas duas capturas. Envia um evento `antenna.snapshot` por antena cadastrada e, depois, os eventos. Os de telemetria, status e comunicação carregam o estado atual (`AntennaLiveState`); os demais trazem só o identificador da antena e indicam o que o navegador deve consultar de novo.

O ID numérico dos eventos ordena as atualizações daquela execução do backend. Em uma reconexão, o navegador recebe um novo snapshot e refaz as consultas em cache, porque os eventos publicados durante a queda não voltam. Os eventos SSE ficam em memória e não formam um histórico reproduzido a partir do banco ou do Redis.

### Filas e frequência de publicação

Cada conexão tem uma fila própria para que um navegador lento não atrase a publicação para os demais. A fila entrega os eventos na ordem de publicação e comporta 128 eventos de transição por padrão. Uma nova telemetria da mesma antena, ou atualização do mesmo rastreamento, substitui a que ainda aguarda na fila.

Eventos que representam transições, como o encerramento de um comando ou uma mudança de falha, precisam ser preservados. Se um desses eventos for perdido por falta de espaço, a conexão é encerrada. Ao reconectar, o navegador recupera o estado novamente.

A publicação periódica de telemetria é limitada a uma atualização por segundo por antena, por padrão. Transições de comando, rastreamento, falha e comunicação são publicadas independentemente desse limite.

### Duração da conexão e sessão de acesso

A conexão envia sinais periódicos de atividade (*heartbeats*) para indicar que continua aberta e verifica se a sessão de acesso permanece válida. Acompanhar o estado é uma atividade passiva e não prolonga o prazo de login do usuário.

Na implementação, a rota responde com `EventSourceResponse`, e o próprio FastAPI envia o comentário de keep-alive (`: ping`) a cada 15 segundos sem evento. A sessão é consultada no Redis a cada 30 segundos, a conexão dura até oito horas e o intervalo de reconexão informado ao navegador é de três segundos. Quando a sessão expira, o fluxo envia `session.expired` e termina. No encerramento do backend, as conexões abertas são canceladas depois de três segundos (`--timeout-graceful-shutdown`), para que a [frenagem das antenas](../backend.md#partida-e-encerramento) não espere por elas. A política de expiração da sessão está em [autenticação](auth.md#regras-operacionais).

O broker e as filas pertencem ao processo FastAPI. A [auditoria](audit.md) registra ações e tentativas em um histórico próprio, enquanto o SSE acompanha as mudanças do estado atual.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| Processo | `EventBroker` | Sequência local e conjunto de assinantes. |
| Por assinante | `EventSubscription` | Fila limitada e ordenada; não bloqueia o produtor. |
| Por conexão | `sse_events` | Snapshot inicial, prazo da conexão e verificação passiva da sessão; o keep-alive é do FastAPI. |

## Diagrama de classes

O broker administra as assinaturas, cada assinatura mantém sua fila e o gerador SSE entrega as atualizações pela conexão HTTP.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class EventPublisher {
        <<interface>>
        +sequence int
        +publish(event) None
    }
    class EventBroker {
        <<service>>
        +publish(event) None
        +subscribe() AsyncGenerator~EventSubscription~
        +close() None
    }
    class EventSubscription {
        <<service>>
        +offer(envelope) None
        +receive() EventEnvelope
        +close() None
    }
    class EventEnvelope {
        <<value>>
    }
    class RealtimeEvent {
        <<value>>
    }
    EventBroker ..|> EventPublisher
    EventBroker --> EventSubscription
    EventSubscription ..> EventEnvelope
    EventEnvelope --> RealtimeEvent
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `EventPublisher` | `publish(event: RealtimeEvent) -> None`<br>`sequence: int` | Fronteira usada pelos domínios para publicar. |
| `EventBroker` | `publish(event: RealtimeEvent) -> None`<br>`async subscribe() -> AsyncGenerator[EventSubscription]`<br>`sequence: int`<br>`subscriber_count: int`<br>`close() -> None` | Sequência de eventos, assinaturas e limitação de telemetria. |
| `EventSubscription` | `offer(envelope: EventEnvelope) -> None`<br>`async receive() -> EventEnvelope`<br>`close() -> None` | Fila ordenada por assinante e detecção de perda obrigatória. |

### Dependências

| Contrato do componente responsável | Uso neste componente |
| --- | --- |
| [`ObservationStore`](telemetry.md#classes-e-contratos) | Fornece o snapshot inicial e as projeções de estado. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `sse_events` | `async sse_events(broker: EventBroker, *, snapshot_provider: SnapshotProvider, session_is_active: Callable[[], Awaitable[bool]]) -> AsyncGenerator[ServerSentEvent]` | Assina, envia o snapshot e transmite os eventos com heartbeat e validação passiva da sessão. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `RealtimeEvent` | `event_type: str`<br>`throttle: bool`<br>`in_snapshot: bool`<br>`coalesce_key: str \| None` | Base dos eventos: nome público, limite de frequência, presença no snapshot e chave de substituição na fila. |
| Eventos de antena | `antenna.snapshot`, `antenna.registered`, `antenna.updated`, `antenna.telemetry`, `antenna.status.changed`, `antenna.blocked`, `antenna.unblocked`, `antenna.communication.lost`, `antenna.communication.restored`, `antenna.fault.started`, `antenna.fault.cleared`, `antenna.command.updated` | Cadastro, telemetria, estado, bloqueio, comunicação, falha e comando. |
| Demais eventos | `tracking.updated`, `session.expired` | Rastreamento e fim da sessão de acesso. |
| `EventEnvelope` | `id: int`<br>`event: RealtimeEvent` | Sequência local e evento. |
| `Snapshot` | `sequence: int`<br>`events: Sequence[RealtimeEvent]` | Estado inicial e a sequência em que foi capturado. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/realtime/events.py` | `RealtimeEvent`, `EventEnvelope`, `EventPublisher`, `Snapshot`, `SessionExpired` |
| `app/realtime/broker.py` | `EventBroker`, `EventSubscription` |
| `app/realtime/stream.py` | `sse_events` |
| `app/realtime/router.py` | Rota `GET /events`. |
| `app/antennas/events.py` | Eventos de antena. |
| `app/tracking/events.py` | `TrackingUpdated` |
| `app/antennas/runtime.py` | `AntennaRuntime.snapshot` |
| `app/auth/dependencies.py` | Construção dos serviços e injeção das dependências FastAPI. |

[Telemetria](telemetry.md) e [autenticação](auth.md).
