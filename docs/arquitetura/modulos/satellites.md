# Satélites e dados orbitais

O módulo de satélites mantém o catálogo interno e consulta o CelesTrak para buscar objetos no SATCAT e obter dados orbitais GP. Esses dados alimentam a previsão de passagens e o planejamento dos rastreamentos.

**Localização:** `app/satellites/`.

## Conceitos orbitais

O catálogo identifica os objetos; os elementos orbitais permitem calcular seu movimento. O AuRORA usa o catálogo SATCAT e os dados GP (*General Perturbations*) fornecidos pelo CelesTrak. Esses elementos são usados na previsão de passagens e na geração das trajetórias. A [documentação do CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php) descreve o formato dos dados GP.

Cada conjunto de elementos tem uma **época orbital**, o instante de referência ao qual seus valores correspondem. Esse instante é diferente do horário em que o backend baixou os dados. Um download feito agora pode trazer elementos cuja época é anterior; a validade para rastreamento é avaliada pela idade da época orbital.

No código, `gp` guarda os elementos, `gp_epoch` guarda a época orbital e `gp_fetched_at` guarda o instante de aquisição. O número de catálogo NORAD identifica o objeto no provedor; `Satellite.id` identifica seu cadastro interno no AuRORA.

## Regras operacionais

### Cadastro e conjunto orbital atual

Administradores buscam objetos no SATCAT por número NORAD ou nome. Ao cadastrar um objeto, o backend adquire seus elementos orbitais e usa esses dados para preencher o nome e a classificação orbital. O satélite pode ser habilitado ou desabilitado para novos agendamentos.

O conjunto orbital armazenado é substituído quando uma aquisição fornece elementos de época mais recente. Se uma consulta falhar, os elementos anteriores continuam disponíveis; antes de usá-los em um rastreamento, o sistema verifica sua idade. Satélites vinculados a sessões de rastreamento permanecem protegidos contra exclusão pelo vínculo no banco.

Na implementação, `norad_catalog_id` identifica o objeto a cadastrar, `enabled` controla novos agendamentos e `orbit_type` assume `LEO`, `MEO` ou `GEO`. Os campos `gp`, `gp_epoch` e `gp_fetched_at` são preenchidos ou ficam vazios em conjunto. O cadastro registra a aquisição como `downloaded`, junto com a auditoria.

### Busca e aquisição de dados

Resultados de busca no catálogo são guardados temporariamente no Redis por duas horas. Uma busca ajuda a selecionar um objeto e não cria uma tentativa de atualização orbital no banco. A resposta mostra até 20 resultados (`CATALOG_SEARCH_LIMIT`) e indica quando há mais; cada candidato informa se já está cadastrado (`registered`), se reentrou na atmosfera (`decayed`) ou se não tem elementos orbitais (`no_elements`), casos em que não pode ser adicionado.

A aquisição dos elementos de um satélite cadastrado é acompanhada como uma operação própria. O sistema registra a tentativa e seu resultado e controla os intervalos entre chamadas para limitar o uso do provedor. Uma consulta bem-sucedida permite nova aquisição daquele satélite após duas horas; ausência de dados impõe um dia de espera.

Erros do provedor aplicam uma pausa global exponencial de duas horas até um dia. Falhas de rede aplicam pausas de cinco minutos até duas horas. A falha de rede não acrescenta uma espera própria ao satélite além da pausa global.

No código, `CatalogSearchRepository` mantém as buscas no Redis e `OrbitalDataService` coordena uma aquisição por vez com `asyncio.Lock`. As tentativas em `orbital_requests` começam como `pending` e terminam em `downloaded`, `no_data`, `failed` ou `unreachable`.

### Atualização das passagens agendadas

Os satélites com rastreamentos agendados são consultados periodicamente para manter os elementos orbitais disponíveis para a preparação. O intervalo padrão dessa tarefa é de uma hora. O planejamento usa esses elementos para recalcular a trajetória antes da execução.

Essa tarefa é executada por `OrbitalRefreshWorker`. Os cálculos Skyfield e a previsão de passagens ficam em `orbital/` e são usados pelo módulo de rastreamento.

## Máquina de estados

Cada tentativa de baixar os elementos de um satélite cadastrado cria uma linha em `orbital_requests` com `outcome = pending`. O resultado da tentativa é registrado nessa mesma linha. O cadastro de um satélite grava o download que acabou de fazer como uma linha `downloaded`; as buscas no catálogo SATCAT não criam linhas.

```mermaid
stateDiagram-v2
    [*] --> pending: consulta reservada
    pending --> downloaded: resposta GP armazenada
    pending --> no_data: satélite sem dados GP
    pending --> failed: CelesTrak recusou ou respondeu com erro
    pending --> unreachable: CelesTrak não alcançado (timeout ou conexão)

    downloaded --> [*]
    no_data --> [*]
    failed --> [*]
    unreachable --> [*]
```

Cada nova consulta cria outra linha, preservando o resultado das tentativas anteriores. `failed` identifica um erro do provedor e `unreachable`, uma falha de conexão. Os efeitos de cada resultado sobre novas aquisições e sobre o conjunto orbital disponível estão nas [regras operacionais](#regras-operacionais).

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| PostgreSQL | `satellites e orbital_requests` | Último GP e histórico das tentativas, com pausas derivadas das falhas. |
| Redis | `CatalogSearchRepository` | Cache de resultados SATCAT por busca, com TTL de duas horas. |
| Processo | `OrbitalDataService` | Cliente HTTP reutilizado e lock que serializa consultas ao provedor. |

## Diagrama de classes

As classes abaixo organizam cadastro, busca no catálogo e aquisição dos elementos orbitais. O planejamento da operação fica no [módulo de rastreamento](tracking.md).

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class SatelliteService {
        <<service>>
        +search_catalog(query) CatalogSearch
        +add_satellite(norad_catalog_id, actor) Satellite
    }
    class OrbitalDataService {
        <<service>>
        +get_current(satellite, now) OrbitalElements
        +download_unregistered(norad_catalog_id, now) dict
    }
    class OrbitalRefreshWorker {
        <<worker>>
        +run(stop) None
        +refresh_once() None
    }
    class SatelliteRepository {
        <<repository>>
        +get(satellite_id, lock) Optional~Satellite~
        +add(satellite) Satellite
    }
    class OrbitalRequestRepository {
        <<repository>>
        +add(request) OrbitalRequest
        +find_latest_for(satellite_id) Optional~OrbitalRequest~
    }
    class CatalogSearchRepository {
        <<repository>>
        +find(query) Optional
        +save(query, entries) None
    }
    class Satellite {
        <<SQLAlchemy>>
    }
    SatelliteService ..> SatelliteRepository
    SatelliteService ..> CatalogSearchRepository
    SatelliteService ..> OrbitalDataService
    OrbitalDataService ..> SatelliteRepository
    OrbitalDataService ..> OrbitalRequestRepository
    OrbitalRefreshWorker ..> OrbitalDataService
    SatelliteRepository --> Satellite
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `SatelliteService` | `async list_satellites(criteria: SatelliteQuery) -> tuple[list[Satellite], int]`<br>`async get_satellite(satellite_id: int) -> Satellite`<br>`async search_catalog(query: CatalogQuery) -> CatalogSearch`<br>`async add_satellite(norad_catalog_id: int, actor: User) -> Satellite`<br>`async set_enabled(satellite_id: int, actor: User, *, enabled: bool) -> Satellite`<br>`async delete_satellite(satellite_id: int, actor: User) -> None` | Consulta, busca, cadastra, habilita e exclui satélites. |
| `OrbitalDataService` | `async get_current(satellite: Satellite, *, now: datetime \| None=None) -> OrbitalElements`<br>`async search_catalog(query: CatalogQuery, *, now: datetime \| None=None) -> list[CatalogEntry]`<br>`async download_unregistered(norad_catalog_id: int, *, now: datetime \| None=None) -> dict[str, Any]` | Serializa acesso ao CelesTrak e aplica intervalos e pausas. |
| `OrbitalRefreshWorker` | `async run(stop: asyncio.Event) -> None`<br>`async refresh_once() -> None` | Atualiza os satélites de sessões agendadas. |
| `SatelliteRepository` | `async get(satellite_id: int, *, lock: bool=False) -> Satellite \| None`<br>`async add(satellite: Satellite) -> Satellite`<br>`async delete(satellite: Satellite) -> None`<br>`async find_by_norad(norad_catalog_id: int) -> Satellite \| None`<br>`async list_by_norad(norad_catalog_ids: Sequence[int]) -> list[Satellite]`<br>`async list_all(criteria: SatelliteQuery) -> tuple[list[Satellite], int]` | Persistência do catálogo e do último GP. |
| `OrbitalRequestRepository` | `async get(request_id: int) -> OrbitalRequest \| None`<br>`async add(request: OrbitalRequest) -> OrbitalRequest`<br>`async find_latest_for(satellite_id: int) -> OrbitalRequest \| None`<br>`async list_failures_since_last_download() -> list[OrbitalRequest]`<br>`async delete_requested_before(cutoff: datetime, *, limit: int) -> int` | Histórico de consultas GP e suas falhas. |
| `CatalogSearchRepository` | `async find(query: CatalogQuery) -> list[CatalogEntry] \| None`<br>`async save(query: CatalogQuery, entries: Sequence[CatalogEntry]) -> None` | Cache das buscas SATCAT no Redis. |
| `Satellite` | `elements: OrbitalElements \| None` | Registro do catálogo e último conjunto orbital. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `next_request_at` | `next_request_at(latest: OrbitalRequest) -> datetime` | Aplica o intervalo da última consulta por satélite. |
| `pause_length` | `pause_length(latest: OrbitalRequestOutcome, consecutive_failures: int) -> timedelta` | Calcula a pausa exponencial conforme erro HTTP ou indisponibilidade de rede. |
| `require_no_pause` | `require_no_pause(failures: Sequence[OrbitalRequest], now: datetime, *, norad_catalog_id: int \| None=None) -> None` | Recusa aquisição enquanto uma pausa global está ativa. |
| `classify_orbit` | `classify_orbit(*, mean_motion: float, eccentricity: float, inclination_deg: float) -> OrbitType` | Classifica os elementos recebidos como LEO, MEO ou GEO. |
| `fetch_gp_record` | `async fetch_gp_record(client: httpx.AsyncClient, norad_catalog_id: int) -> dict[str, Any]` | Adquire e valida um registro GP pelo número NORAD. |
| `search_catalog` | `async search_catalog(client: httpx.AsyncClient, query: CatalogQuery) -> list[CatalogEntry]` | Consulta SATCAT e normaliza as entradas do catálogo. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `OrbitType` | [`satellites.orbit_type` no dicionário](../dados.md#valores-dos-campos-categoricos) | Classificação orbital do catálogo interno derivada dos elementos recebidos: LEO, MEO ou GEO. |
| `OrbitalRequestOutcome` | [`orbital_requests.outcome` no dicionário](../dados.md#valores-dos-campos-categoricos) | Ciclo da tentativa GP: pendente, adquirida, sem dados, erro do provedor ou indisponibilidade de rede. |
| `OrbitalElements` | `epoch: datetime`<br>`fetched_at: datetime`<br>`record: dict[str, Any]` | Último registro GP validado, sua época orbital e o instante de aquisição; a época determina a validade científica. |
| `Satellite` | [Dicionário de `satellites`](../dados.md#entidade-satellites) | Catálogo SQL com o último GP e seus instantes de época/aquisição. |
| `OrbitalRequest` | [Dicionário de `orbital_requests`](../dados.md#entidade-orbital_requests) | Uma tentativa de aquisição GP e seu resultado, persistidos em SQL. |
| `CatalogQuery` | `norad_catalog_id: int \| None`<br>`name: str \| None` | Busca por NORAD ou nome; não é um satélite cadastrado. |
| `CatalogEntry` | `norad_catalog_id: int`<br>`name: str`<br>`object_type: CatalogObjectType`<br>`operational_status: OperationalStatus`<br>`owner: str`<br>`launch_date: date \| None`<br>`decay_date: date \| None`<br>`period_minutes: float \| None`<br>`has_elements: bool` | Entrada normalizada do SATCAT, antes do cadastro interno. |
| `CatalogCandidate` | `entry: CatalogEntry`<br>`registered_satellite_id: int \| None` | Entrada de busca com indicação de cadastro existente e motivo de indisponibilidade. |
| `PointingSolution` | `azimuth_deg: Decimal`<br>`elevation_deg: Decimal`<br>`range_km: float`<br>`instant: datetime` | Apontamento em graus, alcance em quilômetros e instante UTC calculados por Skyfield. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/satellites/service.py` | `SatelliteService` |
| `app/satellites/orbital/service.py` | `OrbitalDataService`, `next_request_at`, `pause_length`, `require_no_pause` |
| `app/satellites/orbital/worker.py` | `OrbitalRefreshWorker` |
| `app/satellites/repository.py` | `SatelliteRepository`, `OrbitalRequestRepository`, `CatalogSearchRepository` |
| `app/satellites/models.py` | `Satellite`, `OrbitType`, `OrbitalRequest` |
| `app/satellites/classification.py` | `classify_orbit` |
| `app/satellites/orbital/provider.py` | `fetch_gp_record`, `search_catalog` |
| `app/satellites/orbital/domain.py` | `OrbitalRequestOutcome`, `OrbitalElements`, `CatalogQuery`, `CatalogEntry`, `CatalogCandidate`, `PointingSolution` |
| `app/satellites/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |

[Rastreamento e passagens](tracking.md) e [modelo de dados](../dados.md).
