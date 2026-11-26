# Auditoria

A auditoria registra ações e tentativas em `audit_events`, associando cada evento ao responsável, ao recurso afetado e ao resultado. Quando há uma requisição HTTP, seu contexto também é registrado. Administradores podem consultar esses eventos para investigar o que ocorreu.

**Localização:** `app/audit/`.

## Regras operacionais

### Registro da ação e de recusas

Quando uma ação altera os dados do sistema, a operação confirma essa alteração e seu registro de auditoria na mesma transação. Assim, o histórico acompanha as alterações efetivamente registradas. Tentativas recusadas também podem gerar eventos, em uma transação própria.

No código, `AuditRecorder.record()` adiciona o evento à sessão do banco e associa `request_id`, `ip_address` e `user_agent` quando disponíveis.

Os resultados indicam ação aceita (`success`), falha (`failed`) ou acesso recusado (`denied`), conforme `AuditOutcome`. No controle das antenas, o registro de admissão de um comando acompanha o recebimento do pedido; sua execução física é acompanhada pelo módulo de comandos. A declaração `audited(...)` identifica a ação da rota para que o tratador de erros registre recusas por `record_refusal()`: respostas 401 e 403 viram `denied`; as demais recusas, como 409, 422 e 503, viram `failed`, com o código do erro em `metadata.error`.

Os identificadores `actor_id` e `resource_id` são textuais e não possuem chave estrangeira. Os detalhes ficam nos campos JSONB `changes` e `metadata`; no ORM, a coluna `metadata` corresponde ao atributo `event_metadata`.

### Consulta e alcance do histórico

`AuditService.list_events()` fornece a consulta paginada e a contagem dos eventos, restrita a administradores.

A trilha cobre as ações declaradas nos arquivos `audit.py` dos domínios:

| Ação | Registrada quando |
| --- | --- |
| `auth.login` | Login aceito ou recusado. |
| `auth.password_reset` | Redefinição de senha confirmada ou recusada. |
| `user.created`, `user.updated`, `user.deleted` | Cadastro, alteração ou exclusão de usuário. |
| `antenna.created`, `antenna.updated` | Cadastro ou alteração de antena. |
| `antenna.blocked`, `antenna.unblocked` | Bloqueio ou liberação administrativa. |
| `antenna.command.requested` | Admissão de um comando, inclusive o STOP criado pelo sistema. |
| `antenna.hardware_config.update_requested` | Admissão de uma escrita de configuração do controlador. |
| `antenna.tracking.scheduled`, `antenna.tracking.started`, `antenna.tracking.cancelled` | Agendamento, entrega ao executor e cancelamento de um rastreamento. |
| `satellite.created`, `satellite.updated`, `satellite.deleted` | Cadastro, alteração ou exclusão de satélite. |

Os resultados físicos dos comandos ficam em `antenna_commands`, não na auditoria. Ela não exige um registro SQL de cada ponto calculado ou enviado. A [tarefa de retenção](../dados.md#fontes-da-verdade-e-retencao) remove as categorias de histórico ali descritas, mas preserva a auditoria.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `audit_events` | Ações e tentativas com ator, recurso, resultado e contexto. |

## Diagrama de classes

O gravador adiciona eventos à transação da operação, enquanto o serviço de consulta reúne filtros, paginação e identificação dos responsáveis.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class AuditRecorder {
        <<service>>
        +record(event) None
    }
    class AuditService {
        <<service>>
        +list_events(criteria) tuple
        +actor_names(events) dict
    }
    class AuditRepository {
        <<repository>>
        +add(event) AuditEvent
        +list_all(criteria) tuple
    }
    class AuditEvent {
        <<SQLAlchemy>>
        +of(action, actor, resource_type, resource_id, result, changes, metadata) Self
    }
    class Actor {
        <<value>>
        +user(user_id) Self
        +system(name) Self
    }
    class OperationContext {
        <<value>>
    }
    AuditRecorder ..> AuditRepository
    AuditRecorder ..> OperationContext
    AuditService ..> AuditRepository
    AuditRepository --> AuditEvent
    AuditEvent ..> Actor
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `AuditRecorder` | `async record(event: AuditEvent) -> None` | Acrescenta contexto HTTP ao evento e o adiciona à sessão SQL. |
| `AuditService` | `async list_events(criteria: AuditQuery) -> tuple[list[AuditEvent], int]`<br>`async actor_names(events: list[AuditEvent]) -> dict[str, str]` | Consulta eventos e resolve nomes de atores. |
| `AuditRepository` | `async add(event: AuditEvent) -> AuditEvent`<br>`async list_all(criteria: AuditQuery) -> tuple[list[AuditEvent], int]` | Insere e consulta eventos com filtros e paginação. |
| `AuditEvent` | `of(action: str, actor: Actor, resource_type: str, resource_id: str \| None=None, *, result: AuditOutcome=AuditOutcome.SUCCESS, changes: dict[str, Any] \| None=None, metadata: dict[str, Any] \| None=None) -> Self` | Registro de ação, resultado, ator, recurso, alterações e metadados. |
| `Actor` | `user(user_id: int \| str) -> Self`<br>`system(name: str) -> Self`<br>`anonymous() -> Self` | Ator user, system ou anonymous. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `audited` | `audited(action: str, resource_type: str, *, resource_param: str \| None=None, **metadata: Any) -> DependsParam` | Declara a ação auditável e o parâmetro que identifica seu recurso. |
| `record_refusal` | `async record_refusal(request: Request, status_code: int, error: str) -> None` | Registra a tentativa recusada em uma transação própria. |
| `changes_between` | `changes_between(before: dict[str, Any], after: dict[str, Any]) -> dict[str, dict[str, Any]]` | Constrói diferenças before/after dos campos permitidos. |
| `expire_history` | `async expire_history(session_factory: async_sessionmaker[AsyncSession], settings: Settings, *, now: datetime, batch: int=BATCH_SIZE) -> None` | Apaga, em lotes de `BATCH_SIZE` (1.000), as categorias com retenção implementada e registra contagens no log. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `ActorType` | [`audit_events.actor_type` no dicionário](../dados.md#valores-dos-campos-categoricos) | Categoria de autoria da auditoria: usuário, tarefa do sistema ou acesso anônimo. |
| `AuditOutcome` | [`audit_events.result` no dicionário](../dados.md#valores-dos-campos-categoricos) | Resultado auditado: success, failed ou denied; descreve a ação/tentativa, não a posição física da antena. |
| `AuditQuery` | `action: str \| None`<br>`actor_type: ActorType \| None`<br>`actor_id: str \| None`<br>`resource_type: str \| None`<br>`resource_id: str \| None`<br>`request_id: str \| None`<br>`result: AuditOutcome \| None`<br>`occurred_from: datetime \| None`<br>`occurred_to: datetime \| None`<br>`offset: int`<br>`limit: int` | Filtros de ação, ator, recurso, requisição, resultado e intervalo, com offset/limit para paginação. |
| `AuditEvent` | [Dicionário de `audit_events`](../dados.md#entidade-audit_events) | Registro SQL de ação/tentativa; event_metadata mapeia a coluna metadata. |
| `Actor` | `type: ActorType`<br>`id: str \| None` | Identidade auditável de usuário, tarefa de sistema ou acesso anônimo. |
| `OperationContext` | `request_id: str \| None`<br>`ip_address: str \| None`<br>`user_agent: str \| None` | Contexto HTTP associado pelo gravador, quando disponível. |
| `AuditedAction` | `action: str`<br>`resource_type: str`<br>`resource_param: str \| None`<br>`metadata: dict[str, Any]` | Declaração da ação, recurso e parâmetros usados em tentativas recusadas. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/audit/service.py` | `AuditRecorder`, `AuditService` |
| `app/audit/repository.py` | `AuditRepository`, `AuditQuery` |
| `app/audit/models.py` | `AuditEvent` |
| `app/audit/domain.py` | `Actor`, `OperationContext`, `changes_between`, `ActorType`, `AuditOutcome` |
| `app/audit/attempts.py` | `audited`, `record_refusal`, `AuditedAction` |
| `app/audit/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |
| `app/bootstrap/retention.py` | `expire_history` |
| `app/bootstrap/exception_handlers.py` | Conversão de exceções em resposta HTTP e registro das recusas auditáveis. |

[Banco de dados](../dados.md#entidade-audit_events) e [backend](../backend.md).
