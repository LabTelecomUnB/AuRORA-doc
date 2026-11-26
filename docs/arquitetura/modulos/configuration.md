# Configuração do controlador

O módulo `app/antennas/configuration/` permite consultar os parâmetros do controlador, verificar um endereço MODBUS e solicitar alterações. O controlador é a fonte da configuração; o backend mantém uma cópia temporária para evitar leituras repetidas no barramento.

A alteração passa pelo mesmo fluxo de comandos usado no controle das antenas. Este módulo valida o pedido e registra a intenção; o executor de comandos escreve no equipamento e verifica o resultado. Para realizar essas operações pela interface, consulte o [procedimento de configuração e manutenção](../../manual/configuracao-controlador.md).

## Consultar a configuração

`GET /antennas/{antenna_id}/configuration` exige administrador e retorna os parâmetros gerais do controlador e dos dois eixos. O serviço usa uma entrada válida do cache ou consulta os Holding Registers pelo `AntennaGateway`.

A configuração inclui endereço MODBUS, baud rate, calibração de tensão e parâmetros mecânicos dos eixos. `Configuration` e `AxisConfiguration` representam esses valores em memória; não são tabelas SQL. Posições são expressas em graus, velocidades em graus por segundo e acelerações em graus por segundo ao quadrado. Os formatos dos registradores estão na [especificação do protocolo](../../guilhermo/doc_hardware.md).

### Verificar um endereço

`POST /antennas/probe` também exige administrador, mas recebe um `slave_id` e pode consultar um controlador ainda não cadastrado. A sonda lê diretamente pelo gateway, sem depender do cache de uma antena.

O resultado informa se houve resposta (`reachable`), o baud rate informado pelo controlador e a antena cadastrada naquele endereço, quando houver. Uma falha de comunicação aparece no corpo da resposta como `reachable=false`, acompanhada de `reason`; ela não significa, por si só, que o endereço esteja livre.

## Alterar e confirmar a configuração

`PATCH /antennas/{antenna_id}/configuration` exige administrador. O pedido pode alterar os parâmetros de azimute e elevação e o fator de calibração da tensão. A API não oferece alteração de endereço MODBUS ou baud rate.

O serviço executa a admissão nesta ordem:

1. Obtém a configuração atual pelo cache e confere se o endereço informado pelo controlador corresponde ao cadastro. Uma divergência impede a alteração enquanto houver mudança de endereço pendente.
2. Combina os campos enviados com os valores atuais, preservando os campos omitidos, inclusive dentro de cada eixo.
3. Valida o conjunto: o limite mínimo de posição deve ser menor que o máximo, a velocidade mínima não pode exceder a máxima e os fatores mecânicos devem ser positivos. Os schemas também verificam os limites e a precisão dos registradores.
4. Encaminha um pedido `WriteConfiguration` ao `CommandService`, que verifica as condições de admissão e registra o comando e a auditoria na mesma transação.

O pedido deve conter ao menos uma alteração e não aceita `null` nos campos de atualização do nível principal. A rota não aceita `Idempotency-Key`: regravar os mesmos parâmetros produz o mesmo resultado nos registradores, e um segundo pedido enquanto o primeiro está aberto é recusado como antena ocupada.

A resposta `202` contém o comando e um cabeçalho `Location` para consultá-lo. Ela confirma a admissão, não a aplicação dos novos parâmetros.

### Como a escrita é confirmada

O executor escreve a configuração e depois a relê diretamente pelo gateway, sem usar o cache. O comando termina como `succeeded` quando os valores lidos correspondem aos solicitados. Se os valores diferirem, termina como `failed`, com motivo `not_confirmed`; se a releitura falhar, o motivo registra a falha de comunicação.

Endereço MODBUS e baud rate ficam fora dessa comparação porque mudanças nesses parâmetros só entram em vigor após reinício do controlador. Embora não sejam editáveis por essa rota, eles integram a configuração completa enviada ao gateway.

Uma escrita sem resposta pode ter chegado ao equipamento. Nesse caso, o executor ainda tenta confirmar o resultado pela releitura. Quando o erro garante que nada foi enviado, o comando falha sem essa verificação. O [fluxo de escrita de configuração](../fluxos-comandos.md) mostra a colaboração entre API, executor e controlador; as [regras de confirmação dos comandos](commands.md#confirmacao-por-leitura) detalham o tratamento da incerteza.

## Validade do cache

O `ControllerConfigurationCache` mantém uma entrada por antena no processo, com expiração baseada em relógio monotônico. O prazo é de 30 segundos (`CONFIGURATION_TTL_SECONDS` em `app/antennas/runtime.py`). Uma entrada expirada é substituída na próxima consulta ao controlador.

A entrada também é descartada quando:

- uma escrita de configuração, reset ou restauração de fábrica termina com sucesso na comunicação ou com resultado que pode ter chegado ao equipamento;
- o monitoramento detecta a retomada da comunicação com a antena.

A próxima consulta após a invalidação lê o controlador. A releitura usada para confirmar uma escrita é independente desse cache. Ao reiniciar o backend, as entradas em memória são perdidas; os pedidos e resultados dos comandos permanecem no PostgreSQL.

## Falhas de consulta e admissão

As consultas distinguem um valor que o protocolo não representa de uma falha de comunicação. No segundo caso, o motivo informa se o controlador não respondeu (`no_response`), respondeu com erro (`invalid_response`) ou se o barramento estava indisponível (`bus_unavailable`).

| Condição | Resultado |
| --- | --- |
| Antena não cadastrada | O serviço recusa a operação com `AntennaNotFoundError`. |
| Valor incompatível com o protocolo durante a leitura | O serviço informa `ConfigurationInvalidError`. |
| Outra falha do gateway durante a consulta | O serviço informa `ConfigurationUnavailableError`, com o motivo. |
| Endereço lido diferente do cadastro ao alterar | O serviço informa `AntennaAddressChangePendingError`. |

Na sonda, falhas do gateway são apresentadas no resultado, como descrito em [Verificar um endereço](#verificar-um-endereco). Uma alteração também está sujeita às [regras de admissão dos comandos](commands.md#funcoes-e-regras), como bloqueio, comunicação e ocupação da antena. Depois da admissão, falhas de execução ficam no resultado do comando.

## Componentes e dependências

O `AntennaConfigurationService` coordena as três operações. Ele usa o `ControllerConfigurationCache` para consultas por antena, o [`AntennaGateway`](hardware.md#classes-e-contratos) para acesso ao controlador e o [`CommandService`](commands.md#classes-e-contratos) para admitir alterações.

O diagrama reúne os componentes e seus contratos. Consulte a [legenda dos diagramas](index.md#como-ler-os-diagramas); o botão **Ampliar diagrama** permite examinar os detalhes.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Diagrama de classes" tabindex="0">

```mermaid
classDiagram
    direction TB
    class AntennaConfigurationService {
        <<service>>
        +read(antenna_id) Configuration
        +probe(slave_id) ProbeResult
        +update(antenna_id, payload, actor) AntennaCommand
    }
    class ControllerConfigurationCache {
        <<cache>>
        +get(antenna) Configuration
        +invalidate(antenna_id) None
    }
    class Configuration {
        <<value>>
        +axis(axis) AxisConfiguration
    }
    class AxisConfiguration {
        <<value>>
    }
    class AntennaGateway {
        <<external>>
        +read_configuration(slave_id) Configuration
    }
    class CommandService {
        <<external>>
        +submit(antenna_id, request, requested_by, idempotency_key, audit_event) tuple
    }
    AntennaConfigurationService ..> ControllerConfigurationCache
    AntennaConfigurationService ..> AntennaGateway
    AntennaConfigurationService ..> CommandService
    ControllerConfigurationCache ..> AntennaGateway
    Configuration --> AxisConfiguration
```

</div>

## Modelos e parâmetros

Os valores usados na consulta e na escrita são representados pelos tipos abaixo. As unidades e os formatos dos registradores estão na [especificação MODBUS-RTU](../../guilhermo/doc_hardware.md).

| Tipo | Campos | Finalidade |
| --- | --- | --- |
| `Configuration` | `slave_id: int`<br>`baud_rate: BaudRate`<br>`azimuth: AxisConfiguration`<br>`elevation: AxisConfiguration`<br>`voltage_calibration: Decimal` | Parâmetros gerais e configuração dos dois eixos. |
| `AxisConfiguration` | `minimum_position: Decimal`<br>`maximum_position: Decimal`<br>`minimum_velocity: Decimal`<br>`maximum_velocity: Decimal`<br>`acceleration: Decimal`<br>`deceleration: Decimal`<br>`pulses_per_revolution: int`<br>`gear_ratio: int` | Limites de posição e velocidade, rampas e fatores mecânicos de um eixo. |

## Onde alterar o código

- **Admissão e validação:** `app/antennas/configuration/service.py` coordena leitura, sonda e alteração; `schemas.py` define a entrada HTTP. As regras da configuração completa ficam em `check_configuration`, em `app/antennas/domain.py`.
- **Cache:** `app/antennas/configuration/cache.py` controla validade e invalidação. A montagem da instância fica em `app/antennas/runtime.py`.
- **Execução e confirmação:** `app/antennas/commands/handler.py` escreve e relê os parâmetros. O [módulo de comandos](commands.md) explica a persistência e o ciclo de vida do pedido.
- **Tradução do protocolo:** `app/antennas/hardware/modbus.py` converte a configuração para os registradores. Consulte [hardware e barramento MODBUS](hardware.md) antes de alterar essa fronteira.
