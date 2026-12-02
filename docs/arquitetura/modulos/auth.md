# Autenticação e sessões

A autenticação verifica quem está acessando o sistema. Após validar e-mail e senha, o backend cria uma sessão no Redis e entrega ao navegador um cookie com seu identificador. Nas requisições seguintes, esse identificador permite verificar a sessão e consultar a conta e o perfil atuais no PostgreSQL.

Uma sessão tem prazos de validade e pode ser revogada, por exemplo, ao sair do sistema ou desativar a conta. O módulo também coordena a recuperação de senha por um token temporário enviado por e-mail.

**Localização:** `app/auth/`.

## Regras operacionais

### Credenciais e autorização

Conta inexistente, senha incorreta e conta inativa produzem o mesmo erro de credenciais. O custo da verificação da senha é mantido mesmo sem uma conta correspondente, usando um hash fictício. Na implementação, `AuthService.authenticate()` consulta a conta e usa `PasswordHasher` para verificar a senha.

A autorização consulta o perfil atual da conta. Se a conta for removida ou desativada, as sessões são revogadas e o acesso é recusado. `require_role` verifica o perfil permitido pela rota.

### Validade e renovação da sessão

A sessão tem dois limites: o **prazo de inatividade**, que pode ser renovado por uma atividade elegível, e a **duração máxima**, contada desde o login. Por padrão, são 30 minutos de inatividade e oito horas de duração máxima. Ler o estado das antenas, manter o SSE aberto ou consultar a sessão são atividades passivas e não prolongam o acesso.

O Redis mantém o registro somente pelo tempo de vida restante, chamado de **TTL** (*time to live*). Esse tempo corresponde ao menor entre o prazo de inatividade e o que falta para a duração máxima. Um conjunto de sessões por usuário permite revogar todas quando necessário.

No código, `get_current_user` verifica a sessão sem renovar e `get_refreshing_user` permite renovar o prazo de inatividade. Cada renovação grava o novo prazo no Redis; o frontend já limita a renovação por atividade a uma a cada cinco minutos. O uso de `SET XX` só atualiza um registro existente, evitando recriar uma sessão que tenha sido revogada.

O identificador é enviado no cookie `session_id` em desenvolvimento e `__Host-session_id` em produção. `HttpOnly` impede sua leitura pelo JavaScript; `SameSite=Lax` define o envio em contextos entre sites; `Path=/` define seu alcance; e `Secure` exige HTTPS em produção. A origem de frontend permitida com credenciais é configurada em `FRONTEND_URL`.

### Recuperação de senha

O token de redefinição tem validade padrão de 15 minutos e pode ser usado uma única vez. Cada conta tem no máximo um token válido: um novo pedido invalida o anterior. Ao confirmar a nova senha, o backend consome o token, grava a senha com auditoria e revoga as sessões da conta.

Na implementação, `request_reset()` registra `password_reset:{sha256}` no Redis e aponta `active_password_reset:{user_id}` para ele; ao emitir outro token, `issue()` apaga o anterior. As chaves recebem o prefixo `{REDIS_KEY_PREFIX}:{ENVIRONMENT}:v1`. `resolve()` usa `GETDEL` para ler e remover o token em uma única operação. `confirm_reset()` recebe `token` e `new_password` e coordena a alteração de `password_hash` com a auditoria e a chamada de revogação.

O [fluxo de redefinição](#redefinicao-de-senha) apresenta a ordem dessas operações e o tratamento de falhas.

## Máquina de estados

A sessão autenticada existe no Redis, sem coluna `status`. Seu ciclo lógico depende da presença do registro e dos prazos de inatividade e duração máxima.

```mermaid
stateDiagram-v2
    [*] --> active: login
    active --> expired: prazo termina
    active --> revoked: sessão revogada
```

Enquanto a sessão está `active`, uma atividade elegível pode renovar o prazo ocioso, sempre dentro do prazo absoluto. Ao atingir qualquer um desses limites, a sessão expira. Ela também pode ser revogada por logout, desativação da conta ou redefinição da senha. Depois de expirada ou revogada, o acesso exige um novo login, que cria outro identificador. Os [fluxos](#fluxos) mostram as chamadas entre navegador, API, PostgreSQL e Redis.

## Fluxos

O AuRORA autentica usuários com email e senha e mantém a sessão por meio de um identificador opaco em cookie `HttpOnly`. O backend consulta os usuários no PostgreSQL e guarda as sessões e os tokens temporários de redefinição de senha no Redis. O cookie acompanha as chamadas à API e permite recuperar a sessão ao abrir novamente a aplicação.

### Entrada e recuperação da sessão no navegador

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário
    participant Web as Frontend
    participant API as Backend
    participant PG as PostgreSQL
    participant Redis as Redis

    Usuario->>Web: Informa email e senha
    Web->>API: POST /auth/login
    API->>PG: Busca usuário pelo email
    PG-->>API: Conta e hash da senha, se existir
    API->>API: Verifica a senha e se a conta está ativa
    alt Credenciais válidas e conta ativa
        API->>Redis: Cria sessão com prazos de expiração
        Redis-->>API: Sessão criada
        API-->>Web: 200 e cookie de sessão HttpOnly
        Web->>API: GET /users/me com cookie
        API->>Redis: Valida a sessão sem renovar o prazo
        Redis-->>API: Identificador do usuário
        API->>PG: Consulta usuário e verifica conta ativa
        PG-->>API: Perfil do usuário
        API-->>Web: 200 com id, nome, email e papel
        Web-->>Usuario: Exibe a área autenticada
    else Credenciais inválidas ou conta inativa
        API-->>Web: 401 com erro genérico de credenciais
        Web-->>Usuario: Exibe falha de autenticação
    end
```

Ao carregar a aplicação, o frontend também consulta `GET /users/me` para recuperar uma sessão que já esteja no navegador. O cookie é enviado automaticamente nas chamadas à API; seus nomes e atributos por ambiente estão nas [regras operacionais](#regras-operacionais).

### Uso, renovação e expiração

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário
    participant Web as Frontend
    participant API as Backend
    participant Redis as Redis
    participant PG as PostgreSQL

    Web->>API: GET /auth/session com cookie
    API->>Redis: Lê a sessão sem renová-la
    Redis-->>API: Prazos de inatividade e duração máxima
    API->>PG: Verifica se a conta permanece ativa
    PG-->>API: Conta ativa
    API-->>Web: 200 com os tempos restantes
    Note over Web: Consulta ao autenticar, ao voltar à aba e antes do aviso

    alt Atividade elegível ou botão Continuar
        Usuario->>Web: Interage com a página
        Web->>API: POST /auth/session/extend com cookie
        API->>Redis: Registra atividade e renova o prazo ocioso
        Redis-->>API: Prazos atualizados
        API->>PG: Verifica se a conta permanece ativa
        PG-->>API: Conta ativa
        API-->>Web: 200 com prazos e cookie atualizado
    else Sessão expirada ou revogada
        Web->>API: Requisição autenticada com cookie
        API->>Redis: Consulta a sessão
        Redis-->>API: Sessão ausente ou inválida
        API-->>Web: 401
        Web-->>Usuario: Limpa dados privados e retorna ao login
    end
```

Consultar a sessão e acompanhar SSE são atividades passivas e, portanto, não renovam o acesso. A renovação depende de uma atividade elegível, conforme a política de prazos e as dependências FastAPI descritas nas [regras operacionais](#regras-operacionais).

A autorização usa a conta atual no PostgreSQL. Se ela for desativada ou removida, o backend revoga as sessões e responde `401`. A [máquina de estados](#maquina-de-estados) descreve expiração e revogação.

### Saída

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário
    participant Web as Frontend
    participant API as Backend
    participant Redis as Redis

    Usuario->>Web: Solicita sair
    Web->>API: POST /auth/logout com cookie, se houver
    opt Cookie de sessão presente
        API->>Redis: Revoga a sessão correspondente
        Redis-->>API: Revogação concluída
    end
    API-->>Web: 204 e remoção do cookie
    Web->>Web: Limpa usuário e dados privados em cache
    Web-->>Usuario: Volta à tela de login
```

O logout aceita a ausência de sessão e ainda remove o cookie. Se a chamada falhar, a revogação da sessão no Redis não está confirmada.

### Redefinição de senha

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário
    participant Web as Frontend
    participant API as Backend
    participant PG as PostgreSQL
    participant Redis as Redis
    participant Email as Servidor SMTP

    Usuario->>Web: Solicita redefinição com email
    Web->>API: POST /auth/password-reset/request
    API->>PG: Busca conta pelo email
    PG-->>API: Conta, se existir
    opt Conta existente e ativa
        API->>Redis: Emite token temporário de uso único
        Redis-->>API: Token para o link
        API->>Email: Envia link de redefinição
        Email-->>API: Mensagem enviada
        Email-->>Usuario: Entrega o link
    end
    API-->>Web: 202 sem revelar se a conta existe
    Usuario->>Web: Abre link e informa nova senha
    Web->>API: POST /auth/password-reset/confirm
    API->>API: Calcula hash da nova senha validada pelo schema
    API->>Redis: resolve() marca token como consumido
    alt Token válido
        Redis-->>API: Identificador do usuário
        API->>PG: Busca o usuário pelo identificador
        alt Usuário encontrado
            PG-->>API: Conta encontrada
            API->>PG: Atualiza hash da senha e registra auditoria
            API->>Redis: Revoga todas as sessões do usuário
            API->>PG: Confirma a transação SQL
            API-->>Web: 204
            Web-->>Usuario: Informa sucesso e volta ao login
        else Usuário ausente
            PG-->>API: Conta ausente
            API-->>Web: Erro de token inválido
            Web-->>Usuario: Exibe o erro
        end
    else Token inválido ou expirado
        Redis-->>API: Token não aceito
        API-->>Web: Erro de token inválido
        Web-->>Usuario: Exibe o erro
    end
```

O consumo do token e a revogação no Redis são confirmados separadamente do commit SQL. Por isso, se a transação de redefinição falhar após o consumo do token, o usuário precisa solicitar outro e-mail.

Validade, armazenamento e consumo dos tokens estão nas [regras operacionais](#regras-operacionais). O envio do e-mail depende da disponibilidade do servidor SMTP.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `User` | Dados atuais da conta; autorização e ativação são consultadas durante o uso da sessão. |
| Redis | `Sessões e tokens` | Prazos e consumo são controlados pelo Redis; cada revogação tem confirmação separada do SQL. |
| Por requisição | `AuthService, PasswordResetService` | Usam as dependências de conta, sessão, hash e e-mail; não possuem uma tabela de sessões SQL. |

## Diagrama de classes

As classes organizam a validação de credenciais, o armazenamento das sessões e a recuperação de senha descritos nos fluxos acima.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class AuthService {
        <<service>>
        +login(email, password) tuple
        +logout(session_id) None
    }
    class LoginSessionRepository {
        <<repository>>
        +create(user_id) LoginSession
        +revoke_all_for_user(user_id) None
    }
    class LoginSession {
        <<value>>
        +idle_expires_in(now) int
        +absolute_expires_in(now) int
    }
    class PasswordResetService {
        <<service>>
        +request_reset(email) None
        +confirm_reset(token, new_password) None
    }
    class PasswordResetTokenStore {
        <<adapter>>
        +issue(user_id) str
        +resolve(token) Optional~int~
    }
    AuthService ..> LoginSessionRepository
    LoginSessionRepository ..> LoginSession
    PasswordResetService ..> LoginSessionRepository
    PasswordResetService ..> PasswordResetTokenStore
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `AuthService` | `async authenticate(email: str, password: str) -> User`<br>`async login(email: str, password: str) -> tuple[User, LoginSession]`<br>`async logout(session_id: str) -> None` | Valida credenciais, abre sessão e registra o login; revoga a sessão no logout. |
| `LoginSessionRepository` | `async create(user_id: int) -> LoginSession`<br>`async refresh(session_id: str) -> LoginSession \| None`<br>`async get(session_id: str) -> LoginSession \| None`<br>`async revoke(session_id: str) -> None`<br>`async revoke_all_for_user(user_id: int) -> None` | Cria, consulta, renova e revoga sessões no Redis. |
| `LoginSession` | `idle_expires_in(now: datetime) -> int`<br>`absolute_expires_in(now: datetime) -> int` | Identificador, usuário, criação, última atividade e prazos ocioso/absoluto. |
| `PasswordResetService` | `async request_reset(email: str) -> None`<br>`async confirm_reset(token: str, new_password: str) -> None` | Emite o link e confirma a troca de senha, com auditoria e revogação de sessões. |
| `PasswordResetTokenStore` | `async issue(user_id: int) -> str`<br>`async resolve(token: str) -> int \| None` | Emite e consome tokens de uso único, guardados pelo hash. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `get_current_user` | `async get_current_user(request: Request, session: Annotated[LoginSession, Depends(get_valid_session)], session_factory: SessionFactoryDep, sessions: LoginSessionsDep) -> User` | Valida a sessão sem renovar o prazo e consulta a conta ativa. |
| `get_refreshing_user` | `async get_refreshing_user(request: Request, session: Annotated[LoginSession, Depends(get_refreshed_session)], session_factory: SessionFactoryDep, sessions: LoginSessionsDep) -> User` | Renova o prazo ocioso e consulta a conta ativa. |
| `require_role` | `require_role(*roles: UserRole, refresh: bool=False) -> Callable[..., Awaitable[User]]` | Constrói uma dependência que autoriza os perfis informados; com `refresh=True`, usa `get_refreshing_user` e renova o prazo ocioso. |
| `set_session_cookie` | `set_session_cookie(response: Response, session_id: str, max_age_seconds: int, settings: Settings) -> None` | Define o cookie com os atributos de segurança do ambiente. |
| `generate_session_id` | `generate_session_id() -> str` | Gera o identificador opaco de uma sessão. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `SessionPolicy` | `idle_ttl: int`<br>`absolute_ttl: int` | Prazos de inatividade e duração máxima, em segundos. |
| `LoginRequest` | `email: EmailStr`<br>`password: str` | Credenciais de entrada: e-mail validado e senha de 8 a 72 caracteres. |
| `PasswordResetConfirm` | `token: str`<br>`new_password: str` | Token recebido e nova senha de 8 a 72 caracteres; a API não recebe um campo separado de confirmação. |
| `LoginSession` | `id: str`<br>`user_id: int`<br>`created_at: datetime`<br>`last_seen_at: datetime`<br>`idle_expires_at: datetime`<br>`absolute_expires_at: datetime` | Sessão em memória e serializada no Redis; os prazos limitam renovação e validade. |
| `SessionUserResponse` | `id: int`<br>`name: str`<br>`email: EmailStr`<br>`role: UserRole` | Identidade retornada pelo login; não contém hash de senha. |
| `SessionStatusResponse` | `idle_expires_in: int`<br>`absolute_expires_in: int` | Tempos restantes expostos pela API, em segundos. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/auth/service.py` | `AuthService` |
| `app/auth/sessions.py` | `LoginSessionRepository`, `LoginSession`, `SessionPolicy` |
| `app/auth/password_reset.py` | `PasswordResetService`, `PasswordResetTokenStore` |
| `app/auth/dependencies.py` | `get_current_user`, `get_refreshing_user`, `require_role` |
| `app/auth/cookies.py` | `set_session_cookie` |
| `app/core/security.py` | `generate_session_id` |
| `app/auth/schemas.py` | `LoginRequest`, `PasswordResetConfirm`, `SessionUserResponse`, `SessionStatusResponse` |
| `app/auth/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |

[Usuários e perfis](users.md) e [frontend](../frontend.md).
