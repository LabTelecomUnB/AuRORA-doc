# Notificações e SSE

As notificações permitem que o navegador acompanhe mudanças nas antenas enquanto a página está aberta. A conexão SSE (*Server-Sent Events*) é uma conexão HTTP mantida aberta pela qual o backend envia atualizações ao navegador.

Ao conectar, o navegador recebe uma visão completa do estado atual, chamada de **snapshot**. Depois, recebe as mudanças publicadas para as antenas que acompanha. Na **publicação e assinatura** (*Observer*), um distribuidor de eventos, chamado de **broker**, encaminha essas atualizações às filas de cada conexão. A rota usada é `GET /antennas/events`.

**Localização:** `app/antennas/realtime/`.

## Regras operacionais

### Conexão inicial e reconexão

A conexão precisa combinar um estado inicial com as mudanças que ocorrerem em seguida. Para evitar uma lacuna entre esses momentos, o backend primeiro registra a assinatura que receberá os novos eventos e então captura o estado inicial e a sequência correspondente.

Enquanto esse snapshot é enviado, eventos podem se acumular na fila da conexão. O backend usa a sequência capturada para transmitir somente as atualizações posteriores ao estado inicial. Assim, eventos antigos da fila não sobrescrevem uma informação mais recente entregue no snapshot.

Na implementação, `antenna_sse_events()` assina o broker e captura a sequência e o snapshot sem `await` entre essas duas capturas. Envia um evento `antenna.snapshot` por antena incluída e, depois, eventos com um `AntennaResponse` completo. O filtro opcional `antenna_id` limita o acompanhamento; sem ele, o fluxo inclui as antenas cadastradas.

O ID numérico dos eventos ordena as atualizações daquela execução do backend. Em uma reconexão, o navegador recebe um novo snapshot para recuperar o estado atual. Os eventos SSE ficam em memória e não formam um histórico reproduzido a partir do banco ou do Redis.

### Filas e frequência de publicação

Cada conexão tem uma fila própria para que um navegador lento não atrase a publicação para os demais. A fila comporta 100 eventos por padrão. Quando precisa de espaço, descarta atualizações antigas de telemetria, que serão substituídas por leituras mais recentes.

Eventos que representam transições, como o encerramento de um comando ou uma mudança de falha, precisam ser preservados. Se um desses eventos for perdido por falta de espaço, a conexão é encerrada depois de drenar a fila. Ao reconectar, o navegador recebe o estado completo novamente.

A publicação periódica de telemetria é limitada a uma atualização por segundo por antena, por padrão. Transições de comando, rastreamento, falha e comunicação são publicadas independentemente desse limite.

### Duração da conexão e sessão de acesso

A conexão envia sinais periódicos de atividade (*heartbeats*) para indicar que continua aberta e verifica se a sessão de acesso permanece válida. Acompanhar o estado é uma atividade passiva e não prolonga o prazo de login do usuário.

Na implementação, a rota responde com `EventSourceResponse`, e `antenna_sse_events()` envia um comentário de heartbeat a cada 15 segundos. A sessão é consultada no Redis a cada 30 segundos, a conexão dura até cinco minutos e o intervalo de reconexão informado ao navegador é de três segundos. A política de expiração da sessão está em [autenticação](auth.md#regras-operacionais).

O broker e as filas pertencem ao processo FastAPI. A [auditoria](audit.md) registra ações e tentativas em um histórico próprio, enquanto o SSE acompanha as mudanças do estado atual.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| Processo | `AntennaEventBroker` | Sequência local e conjunto de assinantes. |
| Por assinante | `AntennaEventSubscription` | Fila limitada e filtro opcional por antena; não bloqueia o produtor. |
| Por conexão | `antenna_sse_events` | Snapshot inicial, heartbeat, prazo da conexão e verificação passiva da sessão. |

## Diagrama de classes

O broker administra as assinaturas, cada assinatura mantém sua fila e o gerador SSE entrega as atualizações pela conexão HTTP.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class AntennaRealtimeNotifier {
        <<service>>
        +publish_current(event_type, antenna, evaluated_at) None
        +publish_telemetry(antenna, observation) None
    }
    class AntennaEventBroker {
        <<service>>
        +publish(name, state) None
        +subscribe(antenna_id) AsyncGenerator~AntennaEventSubscription~
    }
    class AntennaEventSubscription {
        <<service>>
        +offer(event) None
        +receive() AntennaEvent
    }
    class AntennaEvent {
        <<value>>
    }
    class ObservationStore {
        <<external>>
        +get(antenna, evaluated_at) AntennaState
        +get_many(antennas, evaluated_at) list~AntennaState~
    }
    AntennaRealtimeNotifier ..> ObservationStore
    AntennaRealtimeNotifier ..> AntennaEventBroker
    AntennaEventBroker --> AntennaEventSubscription
    AntennaEventSubscription ..> AntennaEvent
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `AntennaRealtimeNotifier` | `publish_current(event_type: AntennaEventType, antenna: Antenna, *, evaluated_at: datetime \| None=None) -> None`<br>`publish_telemetry(antenna: Antenna, observation: Observation) -> None` | Projeta o estado atual e publica eventos no broker. |
| `AntennaEventBroker` | `publish(name: AntennaEventType, state: AntennaState) -> None`<br>`async subscribe(antenna_id: int \| None=None) -> AsyncGenerator[AntennaEventSubscription]`<br>`sequence: int`<br>`subscriber_count: int` | Sequência de eventos, assinaturas e limitação de telemetria. |
| `AntennaEventSubscription` | `offer(event: AntennaEvent) -> None`<br>`async receive() -> AntennaEvent` | Fila por assinante, filtro de antena e detecção de perda obrigatória. |
| `AntennaEvent` | `antenna_id: int`<br>`is_droppable: bool` | Sequência, nome do evento e estado completo da antena. |

### Dependências

| Contrato do componente responsável | Uso neste componente |
| --- | --- |
| [`ObservationStore`](telemetry.md#classes-e-contratos) | Fornece o snapshot inicial e as projeções de estado. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `antenna_sse_events` | `async antenna_sse_events(broker: AntennaEventBroker, status: ObservationStore, antennas: Sequence[Antenna], antenna_id: int \| None, *, session_is_active: Callable[[], Awaitable[bool]]) -> AsyncGenerator[ServerSentEvent]` | Assina, captura snapshot e transmite eventos completos com heartbeat e validação passiva da sessão. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `AntennaEventType` | `antenna.snapshot`, `antenna.registered`, `antenna.updated`, `antenna.telemetry`, `antenna.status_changed`, `antenna.blocked`, `antenna.unblocked`, `antenna.communication_lost`, `antenna.communication_restored`, `antenna.fault_started`, `antenna.fault_cleared`, `antenna.command.updated`, `antenna.tracking.updated` | Nome público dos eventos SSE de snapshot, cadastro, telemetria, estado, bloqueio, comunicação, falha, comando e tracking. |
| `AntennaEvent` | `sequence: int`<br>`name: AntennaEventType`<br>`state: AntennaState` | Envelope local de sequência, nome e estado completo de antena. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/antennas/realtime/publisher.py` | `AntennaRealtimeNotifier` |
| `app/antennas/realtime/broker.py` | `AntennaEventBroker`, `AntennaEventSubscription`, `AntennaEvent`, `AntennaEventType` |
| `app/antennas/telemetry/observations.py` | `ObservationStore` |
| `app/antennas/realtime/stream.py` | `antenna_sse_events` |
| `app/antennas/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |
| `app/auth/dependencies.py` | Construção dos serviços e injeção das dependências FastAPI. |

[Telemetria](telemetry.md) e [autenticação](auth.md).
