# Hardware e barramento MODBUS

O backend envia comandos e consulta os controladores usando MODBUS-RTU. Nesse protocolo, cada controlador é identificado por um endereço e responde às requisições destinadas a ele. A [especificação de hardware](../../guilhermo/doc_hardware.md) descreve a comunicação RS-485 entre o conversor Ethernet/RS-485 e os controladores das antenas.

A integração tem duas responsabilidades: traduzir as operações da aplicação para os registradores e comandos MODBUS e ordenar o acesso ao barramento compartilhado. Assim, o restante do backend pode solicitar uma leitura ou um movimento sem montar os quadros do protocolo.

**Localização:** `app/antennas/hardware/`, `aurora_protocol/`.

## Transporte e acesso

No backend, `MODBUS_URL` declara explicitamente o transporte e o enquadramento (*framer*) usados até o conversor Ethernet/RS-485 ou adaptador serial local. Por trás do conversor, os controladores continuam se comunicando por MODBUS-RTU sobre o barramento RS-485 compartilhado.

A configuração atual corresponde aos parâmetros abaixo:

| Elemento | Implementação |
| --- | --- |
| Conexão | `MODBUS_URL` com um dos três esquemas obrigatórios: `modbus+tcp://<ip>:<porta>` (gateway MODBUS-TCP ↔ RTU), `modbus+rtu://<ip>:<porta>` (RTU sobre TCP em conversor transparente) ou `serial:///<dispositivo>` (adaptador serial local, padrão `serial:///dev/ttyUSB0`). No Docker de desenvolvimento, `modbus+rtu://modbus-simulator:1502` conecta ao simulador pela rede. |
| Comunicação | `AsyncModbusTcpClient` com `FramerType.SOCKET` (`modbus+tcp://`) ou `FramerType.RTU` (`modbus+rtu://`), e `AsyncModbusSerialClient` com `FramerType.RTU` (`serial:///`). Timeout padrão de um segundo; `MODBUS_BAUD_RATE` (padrão `115200`) aplica-se apenas ao modo serial, pois em modos TCP o baud rate do RS-485 é configurado no conversor. |
| Cliente | `ModbusBaseClient` sem retry nem reconexão automática (`retries=0`, `reconnect_delay=0`) em todos os modos; o poller aplica recuos no nível da aquisição. |
| Endereço | `slave_id` do cadastro, entre 1 e 254, passado como `device_id` ao PyModbus (endereço de escravo em RTU ou *Unit ID* do cabeçalho MBAP em MODBUS-TCP). |

O bootstrap valida `MODBUS_URL` na partida, instancia o cliente correspondente e compartilha o `ModbusBus` entre os componentes de controle e monitoramento. Mesmo em MODBUS-TCP, o barramento mantém uma transação por vez na fila de prioridades porque o meio físico atrás do conversor continua sendo RS-485 *half-duplex*.

## Fila e prioridades

A fila segue o padrão **produtor-consumidor**: comandos e leituras de várias antenas submetem transações à mesma conexão, atendida por um consumidor. As operações de parada têm prioridade, seguidas pelos comandos de controle e pelas leituras periódicas.

Uma prioridade maior permite passar à frente de pedidos que ainda aguardam; uma transação já iniciada termina antes da próxima. Dentro de cada antena, o executor também atende o STOP antes das demais escritas pendentes, depois de concluir o lote em curso.

Na implementação, `ModbusBus` mantém a fila e `BusPriority` define as classes abaixo. O menor número é atendido primeiro; pedidos da mesma classe respeitam a ordem de chegada.

| Prioridade | Valor | Operações |
| --- | --- | --- |
| `SAFETY` | `0` | Frenagem e limpeza da trajetória. |
| `CONTROL` | `10` | Demais escritas de controle e configuração e a leitura da configuração (Holding Registers). |
| `POLL` | `20` | Leituras periódicas do estado dos controladores (Input Registers). |

A fila não tem limite de tamanho: com um poller e um laço por antena, cada um fazendo um passo de cada vez, os pedidos aguardando ficam limitados pelo número de antenas. Barramento encerrado recusa qualquer submissão.

## Confirmação e incerteza

A resposta de uma escrita MODBUS, chamada de ACK, indica que o controlador respondeu à requisição. O equipamento ainda pode estar executando o movimento solicitado. A conclusão física é avaliada pelas leituras posteriores, conforme o tipo de operação. Os [estados dos comandos](commands.md#maquina-de-estados) mostram como a leitura decide o resultado; o [fluxo de despacho](../fluxos-comandos.md#despacho-e-confirmacao) mostra onde cada evidência é obtida.

Os critérios de validade e frescor das leituras ficam em [telemetria](telemetry.md#regras-operacionais). Limites de trajetória, verificações prévias e tolerância do relógio do controlador (RTC) ficam em [rastreamento](tracking.md#regras-operacionais). A aplicação não faz homing automático nem mede uma referência física independente de posição.

Um erro do gateway que garante que nada saiu encerra o comando; os demais deixam a decisão para a leitura seguinte. O barramento não devolve um resultado de conclusão física.

## Protocolo

Registradores são as posições de leitura e escrita pelas quais o protocolo expõe os dados do controlador. Os *Input Registers* fornecem o estado, e os *Holding Registers* recebem configuração e comandos. O adaptador converte posições, velocidades e horários entre os valores da aplicação e os formatos definidos na [especificação MODBUS-RTU](../../guilhermo/doc_hardware.md).

No código, `ModbusAntennaGateway` implementa o contrato `AntennaGateway` e usa `ModbusBus` para acessar o cliente `ModbusBaseClient` (`AsyncModbusTcpClient` ou `AsyncModbusSerialClient`). Cada chamada recebe o `slave_id` cadastrado para selecionar o controlador. O pacote `aurora_protocol/` concentra formatos, registradores, comandos e flags e é compartilhado com o simulador. Os testes de protocolo verificam a codificação e a interpretação dos valores.

As operações seguem estas regras:

- a leitura periódica usa um bloco de Input Registers com o estado do controlador e dos dois eixos; a configuração é lida e escrita como um bloco de Holding Registers, preservando endereço e baud rate;
- cada comando é enviado numa única escrita `0x10` com o registrador Comando e Dado0…Dado7, com as palavras não usadas preenchidas com zero;
- `FixedPoint.encode()` rejeita precisão excedente, valores não finitos e valores fora da faixa, em vez de arredondar;
- `AntennaGateway` não lê a lista de pontos da trajetória; o comando `follow_trajectory` acompanha os slots livres e o estado reportados na telemetria.

## Persistência e ciclo de vida

| Escopo | Dados ou instâncias | Atualização e recuperação |
| --- | --- | --- |
| Processo | `ModbusBus` | Fila, sequência, cliente serial e Futures dos pedidos pendentes. |
| Configuração | `Settings` | Endereço (`MODBUS_URL`), baud rate e timeout carregados no bootstrap. |
| Controlador | `Registradores e firmware` | Estado físico e parâmetros; cada chamada escolhe o slave_id do cadastro. |

## Diagrama de classes

O gateway traduz as operações, o barramento ordena as transações e o cliente realiza o transporte. Os formatos do protocolo ficam em `aurora_protocol/`.

Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas). Use **Ampliar diagrama** para ler os membros com rolagem horizontal.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class AntennaGateway {
        <<Protocol>>
        +read_telemetry(slave_id) Telemetry
        +read_configuration(slave_id) Configuration
        +move_polar(slave_id, azimuth, elevation, azimuth_velocity, elevation_velocity) None
    }
    class ModbusAntennaGateway {
        <<adapter>>
        +read_telemetry(slave_id) Telemetry
        +read_configuration(slave_id) Configuration
        +move_polar(slave_id, azimuth, elevation, azimuth_velocity, elevation_velocity) None
    }
    class ModbusBus {
        <<service>>
        +read_input_registers(slave_id, address, count) list~int~
        +write_registers(slave_id, address, values, priority) None
        +run() None
    }
    ModbusAntennaGateway ..|> AntennaGateway
    ModbusAntennaGateway --> ModbusBus
```

</div>

## Classes e contratos

| Componente | Contrato público | Responsabilidade |
| --- | --- | --- |
| `AntennaGateway` | `async read_telemetry(slave_id: int) -> Telemetry`<br>`async read_configuration(slave_id: int) -> Configuration`<br>`async write_configuration(slave_id: int, configuration: Configuration) -> None`<br>`async brake(slave_id: int, selection: AxisSelection, *, immediate: bool) -> None`<br>`async move_absolute(slave_id: int, selection: AxisSelection, *, position: Decimal, velocity: Decimal) -> None`<br>`async move_incremental(slave_id: int, selection: AxisSelection, *, delta: Decimal, velocity: Decimal) -> None`<br>`async move_polar(slave_id: int, *, azimuth: Decimal, elevation: Decimal, azimuth_velocity: Decimal, elevation_velocity: Decimal) -> None`<br>`async set_motor_enabled(slave_id: int, selection: AxisSelection, *, enabled: bool) -> None`<br>`async calibrate_position(slave_id: int, *, azimuth: Decimal, elevation: Decimal) -> None`<br>`async set_clock(slave_id: int, instant: datetime) -> None`<br>`async reset_controller(slave_id: int) -> None`<br>`async restore_factory_defaults(slave_id: int) -> None`<br>`async append_trajectory_point(slave_id: int, point: TrajectoryPoint) -> None`<br>`async start_trajectory(slave_id: int) -> None`<br>`async clear_trajectory(slave_id: int) -> None` | Protocol único das operações de hardware consumidas pela aplicação. |
| `ModbusAntennaGateway` | Todos os métodos de `AntennaGateway`. | Traduz valores tipados em blocos e comandos do protocolo. |
| `ModbusBus` | `async read_input_registers(slave_id: int, address: int, count: int) -> list[int]`<br>`async read_holding_registers(slave_id: int, address: int, count: int) -> list[int]`<br>`async write_registers(slave_id: int, address: int, values: list[int], *, priority: BusPriority) -> None`<br>`async run() -> None` | Serializa transações na fila de prioridades e gerencia o cliente serial. |

## Funções e regras

| Função | Contrato | Finalidade |
| --- | --- | --- |
| `tcp_client` | `tcp_client(*, host: str, port: int, framer: Literal["tcp", "rtu"], timeout_seconds: float) -> AsyncModbusTcpClient` | Configura o cliente TCP (MODBUS-TCP ou RTU sobre TCP) sem retry ou reconexão automática. |
| `serial_client` | `serial_client(*, device: str, baud_rate: int, timeout_seconds: float) -> AsyncModbusSerialClient` | Configura o cliente RTU serial sem retry ou reconexão automática. |
| `encode_command` | `encode_command(command: Command) -> list[int]` | Serializa a operação e preenche o bloco de nove palavras. |
| `decode_command` | `decode_command(words: Sequence[int]) -> Command` | Valida e interpreta um bloco de comando. |
| `_milliseconds` | `_milliseconds(instant: datetime) -> int` | Converte um datetime com fuso em epoch UTC em milissegundos. |

## Modelos e tipos

| Tipo | Campos e valores | Papel no componente |
| --- | --- | --- |
| `BusPriority` | `0`, `10`, `20` | Prioridade da fila serial; menor valor numérico é atendido primeiro: SAFETY, CONTROL e POLL. |
| `Telemetry` | [Definição em telemetry](telemetry.md#modelos-e-tipos) | Leitura decodificada do RTC, controlador, dois eixos, alimentação e versão de firmware. |
| `Configuration` | [Definição em configuration](configuration.md#modelos-e-parametros) | Valor integral dos Holding Registers, com parâmetros gerais e dos dois eixos. |
| `TrajectoryPoint` | [Definição em tracking](tracking.md#modelos-e-tipos) | Apontamento com azimute/elevação em graus e instante UTC a enviar ao percurso. |
| `AxisSelection` | `both`, `azimuth`, `elevation` | Seleção de ambos os eixos, azimute ou elevação. |
| `AppendTrajectoryPoint` | `azimuth: Decimal`<br>`elevation: Decimal`<br>`timestamp_ms: int` | Payload de azimute/elevação e timestamp de 64 bits do percurso. |
| `FixedPoint` | `integer_digits: int`<br>`decimal_places: int`<br>`words: int`<br>`signed: bool` | Formato numérico que valida precisão, sinal e faixa antes de codificar. |
| `_Exchange[ResultT]` | `Callable[[], Awaitable[ResultT]]` | Transação adiada; o consumidor da fila executa a chamada e resolve seu resultado. |
| `_Request` | `tuple[BusPriority, int, _Exchange[Any], asyncio.Future[Any]]` | Pedido interno da fila: prioridade, sequência, operação e Future de resposta. A sequência desempata requisições da mesma prioridade. |

## Organização do código

| Arquivo | Conteúdo |
| --- | --- |
| `app/antennas/hardware/port.py` | `AntennaGateway` |
| `app/antennas/hardware/modbus.py` | `ModbusAntennaGateway`, `_milliseconds` |
| `app/antennas/hardware/bus.py` | `ModbusBus`, `tcp_client`, `serial_client`, `BusPriority` |
| `aurora_protocol/commands.py` | `encode_command`, `decode_command`, `AppendTrajectoryPoint` |
| `app/antennas/domain.py` | `Telemetry`, `Configuration`, `TrajectoryPoint`, `AxisSelection` |
| `aurora_protocol/formats.py` | `FixedPoint` |
| `aurora_protocol/input_registers.py` | Mapa de registradores, formatos e offsets do contrato correspondente. |
| `aurora_protocol/holding_registers.py` | Mapa de registradores, formatos e offsets do contrato correspondente. |
| `tests/unit/architecture/test_import_rules.py` | Verificações de fronteiras de pacotes, camadas e isolamento do protocolo. |
| `tests/unit/protocol/test_commands.py` | Vetores de referência dos comandos da Tabela 10. |
| `tests/unit/protocol/test_formats.py` | Vetores de referência dos formatos numéricos. |
| `tests/unit/protocol/test_input_registers.py` | Vetores de referência dos Input Registers (Tabela 6). |
| `tests/unit/protocol/test_holding_registers.py` | Vetores de referência dos Holding Registers (Tabela 9). |
| `tests/unit/protocol/test_status.py` | Vetores de referência dos bits de estado (Tabelas 7 e 8). |

[Comandos e coordenação](commands.md) e [configuração do controlador](configuration.md).
