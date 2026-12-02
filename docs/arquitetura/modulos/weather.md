# Meteorologia

O módulo de meteorologia consulta periodicamente o Open-Meteo para a localização de referência da rede. A observação fica em memória e é reutilizada nas consultas, acompanhada das informações de validade e de eventual falha na atualização.

**Localização:** `app/weather/`.

## Regras operacionais

A estação usa uma localização de referência para obter as condições meteorológicas da rede. Como as antenas compartilham o barramento, ficam no mesmo local; o backend adota a localização da primeira antena na ordem da listagem, por nome e depois por identificador. A escolha é refeita a cada atualização. Sem uma antena cadastrada, ainda não há referência para realizar a consulta.

As condições são atualizadas a cada dez minutos por padrão e consideradas desatualizadas após 30 minutos. Entre atualizações, as consultas reutilizam a observação em memória e informam se ela ainda está dentro do prazo de validade.

Se uma atualização falhar, o serviço preserva a observação anterior e informa a falha. Quando ainda não houve uma aquisição bem-sucedida, a consulta retorna indisponibilidade. Esse comportamento permite distinguir dados antigos de ausência de dados.

No código, `reference_weather_location()` obtém a referência, `refresh()` consulta o Open-Meteo e `current()` reúne a observação e os indicadores de validade (`is_stale`) e falha de atualização (`refresh_failed`). A rota `GET /weather/current` exige autenticação. O serviço mantém uma observação para a rede na memória do processo.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| Processo | `WeatherService` | Uma observação para a localização de referência da rede, com validade e resultado da última atualização. |
| Provedor | `Open-Meteo` | Fonte das condições; falhas preservam o valor anterior com refresh_failed. |

## Diagrama de classes

O serviço controla atualização e validade; o provedor traduz a consulta para o Open-Meteo e devolve uma observação normalizada.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class WeatherService {
        <<service>>
        +refresh() None
        +current() CurrentWeather
    }
    class CurrentWeather {
        <<value>>
    }
    class WeatherProvider {
        <<Protocol>>
        +fetch_current(location) WeatherObservation
    }
    class OpenMeteoWeatherProvider {
        <<adapter>>
        +fetch_current(location) WeatherObservation
    }
    class WeatherObservation {
        <<value>>
    }
    WeatherService ..> WeatherProvider
    OpenMeteoWeatherProvider ..|> WeatherProvider
    WeatherService ..> CurrentWeather
    CurrentWeather --> WeatherObservation
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `WeatherService` | `async run(stop: asyncio.Event) -> None`<br>`async refresh() -> None`<br>`current() -> CurrentWeather` | Atualiza o clima e entrega a observação atual com validade. |
| `WeatherProvider` | `async fetch_current(location: WeatherLocation) -> WeatherObservation` | Protocol para adquirir uma observação por localização. |
| `OpenMeteoWeatherProvider` | `async fetch_current(location: WeatherLocation) -> WeatherObservation` | Adaptador HTTP do Open-Meteo. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `reference_weather_location` | `async reference_weather_location(db: AsyncSession) -> WeatherLocation` | Usa a localização da primeira antena de `AntennaRepository.list_all()`, ordenada por nome e identificador, como referência meteorológica da estação; sem antena, levanta `WeatherLocationUnavailableError`. Fica em `app/bootstrap/runtime.py` e é passada ao `WeatherService` como `load_location`. |
| `condition_from_code` | `condition_from_code(code: int \| None) -> WeatherCondition` | Traduz código meteorológico para a condição de domínio. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `WeatherLocation` | `latitude: float`<br>`longitude: float`<br>`altitude_m: float` | Localização da antena de referência usada na consulta do provedor, com altitude em metros. |
| `WeatherCondition` | `clear`, `cloudy`, `fog`, `rain`, `snow`, `storm`, `unknown` | Condição meteorológica normalizada, incluindo unknown para código não reconhecido ou ausente. |
| `WeatherObservation` | `observed_at: datetime`<br>`temperature_c: float`<br>`relative_humidity_percent: float`<br>`surface_pressure_hpa: float`<br>`wind_speed_kmh: float`<br>`wind_direction_deg: float`<br>`wind_gust_kmh: float \| None`<br>`condition: WeatherCondition` | Temperatura em °C, umidade em %, pressão em hPa, vento em km/h e direção em graus. |
| `CurrentWeather` | `observation: WeatherObservation`<br>`reference_location: WeatherLocation`<br>`fetched_at: datetime`<br>`is_stale: bool`<br>`refresh_failed: bool` | Observação com localização de referência, instante de aquisição e indicadores de validade. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/weather/service.py` | `WeatherService`, `CurrentWeather` |
| `app/bootstrap/runtime.py` | `reference_weather_location` |
| `app/weather/provider.py` | `WeatherProvider`, `OpenMeteoWeatherProvider`, `WeatherObservation`, `condition_from_code`, `WeatherLocation`, `WeatherCondition` |
| `app/weather/router.py` | Rotas HTTP, autorização, contratos de resposta e códigos de erro. |
| `app/weather/dependencies.py` | Construção dos serviços e injeção das dependências FastAPI. |

[Fontes da verdade](../dados.md#fontes-da-verdade-e-retencao).
