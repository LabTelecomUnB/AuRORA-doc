# Fluxos de operação

Uma operação de controle passa por três momentos: o backend verifica e registra o pedido, envia a operação ao controlador e acompanha as leituras para determinar o resultado. Uma resposta HTTP de aceitação informa que o pedido foi registrado; a confirmação do equipamento ocorre depois.

Os diagramas mostram a colaboração entre os componentes ao longo desse percurso. **API** representa o atendimento do pedido; **executor** é a tarefa em segundo plano que acompanha cada antena; **barramento** é o acesso compartilhado aos controladores. As referências ao código aparecem após os fluxos e nas páginas dos módulos.

## Admissão de comandos

A admissão verifica se o usuário pode realizar a operação e se a antena atende às condições necessárias. O sistema também trata repetições do mesmo pedido e coordena solicitações concorrentes antes de registrar um comando.

A chave `Idempotency-Key`, quando fornecida, é verificada antes do registro, conforme as [regras de idempotência](modulos/commands.md#funcionamento).

<div class="architecture-diagram" markdown="1" role="region" aria-label="Admissão de comandos" data-diagram-width="1800px" tabindex="0">

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário
    participant API as API
    participant Estado as Estado atual da antena
    participant PG as PostgreSQL
    participant Executor as Executor da antena

    Usuario->>API: Solicita uma operação de controle
    API->>API: Verifica autenticação e perfil
    API->>PG: Consulta pedido pela chave, quando fornecida
    alt Repetição compatível
        PG-->>API: Comando já registrado
        API-->>Usuario: Retorna o mesmo comando
    else Novo pedido
        API->>Estado: Verifica condições da antena e alvo
        API->>PG: Protege a antena e revalida exclusividade
        API->>PG: Registra comando pendente e auditoria
        PG-->>API: Transação confirmada
        API->>Executor: Avisa que há um novo comando
        API-->>Usuario: Pedido aceito para execução
    end
```

</div>

`CommandService` registra o pedido no banco e avisa `CommandRunner` para iniciar o acompanhamento. As [regras de admissão](modulos/commands.md#funcionamento) detalham concorrência, repetição de pedidos e respostas da API.

As rotas ficam em `/antennas/{antenna_id}/commands/`. Movimento polar, absoluto, incremental, STOP e operações de motores exigem usuário autenticado (`move-polar`, `move-absolute`, `move-incremental`, `stop`, `enable-motors`, `disable-motors`, `reset-motors`). Calibração, relógio, reset do controlador e restauração de fábrica exigem administrador (`calibrate-position`, `set-clock`, `reset-controller`, `restore-factory-defaults`). As [regras de comandos](modulos/commands.md#funcoes-e-regras) detalham as condições de admissão.

## Despacho e confirmação

Depois de registrado, o comando é acompanhado pelo executor da antena. Antes do envio, o executor repete as condições de admissão: se a antena foi bloqueada, o comando é cancelado; se outra condição deixou de ser atendida, ele falha sem chegar ao controlador. Em seguida, o executor usa a última leitura para decidir o próximo passo e solicita a escrita pelo barramento. A leitura que confirma o resultado precisa ter começado depois do fim da escrita (`written_at`), para representar um estado posterior à operação.

Quando um movimento excede o prazo, deixa de avançar, a antena entra em falha ou uma escrita da trajetória falha, o comando passa a `aborting` e o executor registra um STOP do sistema. O comando termina com falha quando esse STOP é confirmado.

O diagrama mostra o caminho de um comando confirmado por leitura e a interrupção de um movimento. A evidência necessária para cada tipo de operação está em [confirmação por leitura](modulos/commands.md#confirmacao-por-leitura).

<div class="architecture-diagram" markdown="1" role="region" aria-label="Despacho e confirmação" data-diagram-width="1800px" tabindex="0">

```mermaid
sequenceDiagram
    autonumber
    participant Executor as Executor da antena
    participant PG as PostgreSQL
    participant Barramento as Fila MODBUS
    participant Controlador as Controlador
    participant Monitoramento as Aquisição de telemetria

    Executor->>PG: Consulta e protege os comandos abertos
    Executor->>Executor: Decide o próximo passo, com prioridade para STOP
    opt Comando pendente
        Executor->>Executor: Repete as condições de admissão
        alt Antena bloqueada ou condição não atendida
            Executor->>PG: Cancela ou encerra com falha, sem envio
        end
    end
    Executor->>PG: Registra início da tentativa e prazo
    Executor->>Barramento: Solicita escrita
    Barramento->>Controlador: Envia o comando MODBUS
    Executor->>PG: Registra o fim da escrita
    alt Erro garante que nada foi enviado
        Executor->>PG: Encerra o comando com falha
    else Pedido enviado ou envio incerto
        Monitoramento->>Controlador: Consulta o estado após o fim da escrita
        Controlador-->>Monitoramento: Leitura do equipamento
        Monitoramento->>Executor: Disponibiliza a leitura e avisa o executor
        Executor->>Executor: Avalia a confirmação e os prazos
        alt Estado esperado confirmado
            Executor->>PG: Registra a conclusão
        else Prazo excedido, movimento travado ou antena em falha
            Executor->>PG: Marca o comando como aborting e registra STOP do sistema
            Note over Executor,PG: O comando termina com falha quando o STOP é confirmado
        else Operação ainda em andamento
            Executor->>Executor: Aguarda nova leitura ou reavaliação do prazo
        end
    end
```

</div>

`CommandRunner` aciona `CommandHandler.advance`, que coordena a escrita e a avaliação das leituras. Os instantes de envio, os prazos e o tratamento de escritas sem resposta estão nas [regras de confirmação](modulos/commands.md#confirmacao-por-leitura).

O resultado pode ser consultado em `GET /antennas/{antenna_id}/commands/{command_id}` e suas mudanças publicam `antenna.command.updated`. A [máquina de estados](modulos/commands.md#maquina-de-estados) apresenta conclusão, falha e interrupção; as [prioridades do barramento](modulos/hardware.md#fila-e-prioridades) definem a ordem das transações.

## Configuração do controlador

Uma alteração de configuração combina os campos solicitados com os parâmetros atuais e valida o conjunto. A execução passa pelo mesmo mecanismo dos comandos: o backend registra o pedido, escreve no controlador e relê os parâmetros para conferir o resultado.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Alteração da configuração" data-diagram-width="1800px" tabindex="0">

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrador
    participant API as API de configuração
    participant Cache as Cópia temporária dos parâmetros
    participant Executor as Executor de comandos
    participant Controlador as Controlador

    Admin->>API: Solicita alteração dos parâmetros
    API->>Cache: Obtém a configuração atual
    opt Cópia ausente ou vencida
        Cache->>Controlador: Consulta os parâmetros
        Controlador-->>Cache: Configuração atual
    end
    Cache-->>API: Parâmetros disponíveis
    API->>API: Combina os campos e valida o conjunto
    API->>Executor: Registra pedido de escrita
    API-->>Admin: Pedido aceito para execução
    Executor->>Controlador: Escreve a configuração
    Executor->>Cache: Invalida a cópia anterior, inclusive em envio incerto
    Executor->>Controlador: Relê os parâmetros diretamente
    Controlador-->>Executor: Valores observados
    Executor->>Executor: Compara valores e determina o resultado
    Admin->>API: Consulta a configuração novamente
    API->>Cache: Obtém parâmetros por uma nova leitura
```

</div>

A rota `PATCH /antennas/{antenna_id}/configuration` é atendida por `AntennaConfigurationService`, que reúne o cache de parâmetros e o serviço de comandos. O reset do controlador e a restauração de fábrica também invalidam a cópia logo após a escrita. A [referência de configuração](modulos/configuration.md#alterar-e-confirmar-a-configuracao) detalha campos editáveis, confirmação da escrita e invalidação do cache.

## Rastreamento agendado

Agendar reserva a janela de uma passagem e registra sua trajetória. A preparação acontece mais tarde: o agendador recalcula o plano com os elementos orbitais armazenados no satélite, ajusta o azimute à faixa do controlador e verifica se a antena pode começar. Enquanto faltar alguma condição, tenta de novo; se ela ainda faltar no início da janela, a sessão falha. A execução física é entregue ao mesmo módulo que acompanha os comandos manuais.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Rastreamento agendado" data-diagram-width="1800px" tabindex="0">

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário
    participant API as API de rastreamento
    participant PG as PostgreSQL
    participant Agendador as Agendador de passagens
    participant Executor as Executor da antena
    participant Controlador as Controlador

    Usuario->>API: Seleciona antena, satélite e passagem
    API->>API: Calcula trajetória e verifica condições
    API->>PG: Confere janela e registra agendamento com auditoria
    API-->>Usuario: Agendamento aceito
    Agendador->>PG: Seleciona passagens próximas
    Agendador->>Agendador: Recalcula o plano com os elementos armazenados e verifica as condições de início
    alt Antena disponível a tempo
        Agendador->>PG: Registra comando e associa à sessão
        Agendador->>Executor: Solicita execução da trajetória
        Executor->>Controlador: Prepara a antena, carrega pontos e inicia
        loop Durante a passagem
            Controlador-->>Executor: Estado e espaço para novos pontos, via telemetria
            Executor->>Controlador: Envia mais pontos quando há espaço
        end
        Executor->>PG: Registra resultado do comando
    else Condições não atendidas até o início da janela
        Agendador->>PG: Registra falha anterior à execução
    end
```

</div>

`TrackingService` registra a sessão; `TrackingScheduler` coordena sua preparação e entrega a trajetória ao executor de comandos. As [regras de rastreamento](modulos/tracking.md#regras-operacionais) definem as condições de reserva e início. A [fase da operação](modulos/tracking.md#fase-da-operacao) combina a sessão e o comando, cuja execução está em [seguir trajetória](modulos/commands.md#seguir-trajetoria).

## Parada e bloqueio

A parada interrompe a operação física. O bloqueio administrativo impede novas operações e, se houver movimento em andamento, também solicita uma parada. O cancelamento de um rastreamento solicita parada quando o comando da sessão ainda está aberto; uma sessão apenas agendada é cancelada sem STOP. Registrar o pedido e confirmar que os motores pararam são momentos distintos.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Parada e bloqueio" data-diagram-width="1800px" tabindex="0">

```mermaid
sequenceDiagram
    autonumber
    actor Usuario as Usuário ou administrador
    participant API as API de controle
    participant PG as PostgreSQL
    participant Executor as Executor da antena
    participant Controlador as Controlador

    Usuario->>API: Solicita STOP, bloqueio ou cancelamento de rastreamento
    API->>PG: Protege o cadastro da antena
    opt Bloqueio administrativo
        API->>PG: Registra bloqueio e auditoria
    end
    alt A operação exige parada
        API->>PG: Cancela pedido pendente e STOP anterior em aberto, e registra STOP
    else Rastreamento apenas agendado
        API->>PG: Cancela a sessão e registra auditoria
    end
    PG-->>API: Transação confirmada
    API->>Executor: Avisa que há uma parada solicitada
    API-->>Usuario: Pedido aceito
    Note over API,Usuario: STOP e bloqueio retornam o identificador do STOP criado, e o cancelamento de rastreamento responde 204
    Executor->>Controlador: Solicita frenagem e limpeza da trajetória
    loop Até a leitura confirmar a parada
        Controlador-->>Executor: Estado recebido pela telemetria
        Executor->>Controlador: Reenvia STOP no intervalo configurado, se necessário
    end
    Executor->>PG: Registra parada e resultado da operação interrompida
```

</div>

A API coordena o bloqueio por `AntennaBlockService` e a parada por `request_stop()`. Os efeitos administrativos estão nas [regras de bloqueio](modulos/antennas.md#bloqueio-administrativo); a confirmação física e o reenvio do STOP, nas [regras de comandos](modulos/commands.md#confirmacao-por-leitura).

## Telemetria, histórico e SSE

Uma leitura atende a vários objetivos: atualizar o estado mostrado na interface, confirmar comandos, acompanhar falhas e registrar posições. A ingestão coordena esse processamento antes de publicar as mudanças aos navegadores. A perda de comunicação não depende de uma leitura: a cada varredura, o frescor da última leitura de todas as antenas é avaliado, e é essa avaliação que detecta a falta de leituras.

<div class="architecture-diagram" markdown="1" role="region" aria-label="Processamento da telemetria" data-diagram-width="1200px" tabindex="0">

```mermaid
flowchart TB
    leitura["Receber leitura datada do controlador"] --> estado["Atualizar o estado da antena em memória"]
    estado --> executor["Avisar o executor para avaliar o comando"]
    estado --> falhas["Avaliar falhas observadas"]
    falhas --> historico["Registrar mudanças significativas de posição"]
    historico --> publicar["Publicar atualização de telemetria"]
    publicar --> status["Avaliar mudanças de estado e comunicação"]
    varredura["Início de cada varredura, com ou sem leitura"] --> frescor["Avaliar o frescor da última leitura de cada antena"]
    frescor --> status
    status --> cache["Invalidar configuração se a comunicação retornou"]
    status --> broker
    publicar --> broker["Distribuir atualizações às conexões SSE"]
    broker --> navegador["Atualizar o estado exibido no navegador"]
```

</div>

A ingestão conecta aquisição, execução e publicação. Os componentes e a ordem de processamento estão nas [regras de telemetria](modulos/telemetry.md#regras-operacionais); o estado inicial e o acompanhamento de cada conexão, em [notificações e SSE](modulos/realtime.md#regras-operacionais).

## Reinício e encerramento

O [ciclo de vida do backend](backend.md#partida-e-encerramento) apresenta a abertura dos recursos, a recuperação e o encerramento das tarefas. A [recuperação dos comandos](modulos/commands.md#reinicio) define o resultado das operações interrompidas; o módulo de rastreamento explica sua relação com a [fase da operação](modulos/tracking.md#fase-da-operacao).

## Referências no código

| Responsabilidade | Arquivos |
| --- | --- |
| Admissão e validação de comandos | `app/antennas/commands/service.py`, `validator.py`, `policies.py`. |
| Execução e decisão do próximo passo | `app/antennas/commands/runner.py`, `handler.py`, `steps.py`, `policies.py`. |
| Recuperação dos comandos no reinício | `app/antennas/commands/recovery.py`. |
| Bloqueio e configuração | `app/antennas/blocks/service.py`, `app/antennas/configuration/service.py`. |
| Agendamento e preparação das passagens | `app/tracking/service.py`, `scheduler.py`. |
| Processamento das leituras e frescor | `app/antennas/telemetry/ingestion.py`, `poller.py`, `status.py`. |
| Transmissão SSE | `app/antennas/realtime/stream.py`. |
| Partida, recuperação e supervisão | `app/bootstrap/runtime.py`. |
