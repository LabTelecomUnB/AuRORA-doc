# Usuários e perfis

O módulo administra as contas que acessam o AuRORA e seus perfis de autorização. O perfil administrativo permite gerir usuários e configurações restritas; o perfil comum permite as operações autorizadas aos usuários autenticados.

Alterar ou desativar uma conta afeta seus próximos acessos. As regras também preservam a existência de um administrador ativo e os vínculos entre os usuários e as operações registradas no histórico.

**Localização:** `app/users/`.

## Regras operacionais

### Cadastro e alteração

As rotas administrativas exigem administrador, enquanto `GET /users/me` retorna os dados do usuário autenticado. Em ambos os casos, as consultas usam o perfil atual da conta.

Ao criar uma conta, o e-mail chega normalizado pelo schema de entrada, e o serviço remove espaços externos do nome e calcula o hash da senha. A conta começa ativa e o e-mail precisa ser único, sem distinguir maiúsculas de minúsculas. As respostas contêm os dados públicos da conta.

No código, os schemas `UserCreate` e `UserUpdate` normalizam o e-mail com `strip().casefold()`, e sua unicidade é protegida pelo índice `uq_users_email_lower`. O `PasswordHasher`, de `app/core/security.py`, calcula `password_hash`, campo omitido nas respostas. Os perfis são representados pelos valores `admin` e `normal`.

A alteração permite mudar nome, e-mail, perfil e ativação. Para preservar o acesso administrativo, o sistema impede que um administrador desative ou exclua a própria conta ou altere o próprio perfil. Também recusa remover, desativar ou rebaixar o último administrador ativo.

### Sessões, auditoria e vínculos históricos

Criação, alteração e exclusão registram auditoria na transação correspondente. Quando a conta é desativada ou excluída, suas sessões no Redis são revogadas.

A exclusão física depende dos vínculos existentes: referências de comandos, rastreamentos e bloqueios são protegidas por chaves estrangeiras e produzem erro de dependências. Já os identificadores textuais da auditoria não são chaves estrangeiras.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `users` | Alteração e evento de auditoria usam a sessão SQL do caso de uso. |
| Redis | `Sessões da conta` | Desativação, exclusão e troca de senha revogam as sessões pelos fluxos correspondentes. |

## Diagrama de classes

O serviço aplica as regras de administração, o repositório consulta e grava as contas e os componentes externos cuidam de sessões, senhas e auditoria.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class UserService {
        <<service>>
        +create_user(name, email, password_raw, role, actor) User
        +update_user(user_id, current_user, name, email, role, is_active) User
    }
    class UserRepository {
        <<repository>>
        +get(user_id) Optional~User~
        +add(user) User
    }
    class User {
        <<SQLAlchemy>>
    }
    class LoginSessionRepository {
        <<external>>
        +revoke_all_for_user(user_id) None
    }
    class AuditRecorder {
        <<external>>
        +record(event) None
    }
    UserService ..> UserRepository
    UserService ..> LoginSessionRepository
    UserService ..> AuditRecorder
    UserRepository --> User
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `UserService` | `async get_user(user_id: int) -> User`<br>`async list_users(criteria: UserQuery) -> tuple[list[User], int]`<br>`async create_user(name: str, email: str, password_raw: str, role: UserRole, actor: User) -> User`<br>`async update_user(user_id: int, current_user: User, *, name: str \| None=None, email: str \| None=None, role: UserRole \| None=None, is_active: bool \| None=None) -> User`<br>`async delete_user(user_id: int, current_user: User) -> None` | Consulta, cria, altera e exclui contas com regras administrativas. |
| `UserRepository` | `async get(user_id: int, *, lock: bool=False) -> User \| None`<br>`async list_by_ids(user_ids: set[int]) -> list[User]`<br>`async find_by_email(email: str) -> User \| None`<br>`async list_all(criteria: UserQuery) -> tuple[list[User], int]`<br>`async add(user: User) -> User`<br>`async delete(user: User) -> None`<br>`async lock_and_count_active_admins() -> int` | Consulta contas, protege o último administrador e persiste alterações. |

### Dependências

| Contrato do componente responsável | Uso neste componente |
| --- | --- |
| [`LoginSessionRepository`](auth.md#classes-e-contratos) | Revoga sessões de contas desativadas ou excluídas. |
| [`AuditRecorder`](audit.md#classes-e-contratos) | Registra ações administrativas na transação. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `user_snapshot` | `user_snapshot(user: User) -> dict[str, object]` | Seleciona os dados cadastrais que podem entrar na auditoria. |
| `user_event` | `user_event(action: UserAuditAction, actor: Actor, user_id: int, *, changes: dict[str, Any] \| None=None, metadata: dict[str, Any] \| None=None) -> AuditEvent` | Constrói o evento administrativo da conta. |
| `changes_between` | `changes_between(before: dict[str, Any], after: dict[str, Any]) -> dict[str, dict[str, Any]]` | Compara os campos auditáveis antes e depois, excluindo o ID. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `UserRole` | [`users.role` no dicionário](../dados.md#valores-dos-campos-categoricos) | Perfis de autorização: admin para administração e normal para as operações liberadas ao usuário autenticado. |
| `UserCreate` | `name: str`<br>`email: EmailStr`<br>`password: str`<br>`role: UserRole` | Entrada administrativa de criação de conta; o serviço normaliza nome/e-mail e calcula o hash da senha. |
| `UserUpdate` | `name: str \| None`<br>`email: EmailStr \| None`<br>`role: UserRole \| None`<br>`is_active: bool \| None` | Alteração parcial da conta, submetida às regras do próprio usuário e do último administrador ativo. |
| `UserResponse` | `id: int`<br>`name: str`<br>`email: EmailStr`<br>`role: UserRole`<br>`is_active: bool` | Dados públicos da conta devolvidos pela API; o hash da senha é omitido. |
| `User` | [Dicionário de `users`](../dados.md#entidade-users) | Conta SQL; senha fica armazenada como hash e não é incluída na resposta. |
| `UserQuery` | `search: str \| None`<br>`role: UserRole \| None`<br>`is_active: bool \| None`<br>`offset: int`<br>`limit: int` | Critérios tipados de filtro, ordenação e paginação de contas. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/users/service.py` | `UserService` |
| `app/users/repository.py` | `UserRepository`, `UserQuery` |
| `app/users/models.py` | `User`, `UserRole` |
| `app/auth/sessions.py` | `LoginSessionRepository` |
| `app/audit/service.py` | `AuditRecorder` |
| `app/users/audit.py` | `user_snapshot`, `user_event` |
| `app/audit/domain.py` | `changes_between` |
| `app/users/schemas.py` | `UserCreate`, `UserUpdate`, `UserResponse` |
| `app/users/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |
| `app/core/security.py` | Contrato e implementação do hash de senha; geração de identificadores opacos. |

[Autenticação](auth.md) e [modelo de dados](../dados.md#entidade-users).
