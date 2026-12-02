# Arquitetura do backend

O backend do AuRORA é uma aplicação Python organizada como um monolito modular em camadas. O FastAPI expõe a API, o SQLAlchemy dá acesso ao PostgreSQL, o Redis mantém sessões e caches, e o PyModbus faz a comunicação com os controladores das antenas. A API, os serviços e as tarefas em segundo plano executam no mesmo processo.

Um único `ModbusBus` organiza as leituras e escritas no barramento RS-485 compartilhado. Cada controlador é identificado por um endereço MODBUS único, usado pelo backend para direcionar os comandos e consultar o estado da antena correspondente.

## Escopo operacional

A API autentica os usuários, gerencia os cadastros, fornece consultas e recebe pedidos de controle e agendamento. Após a validação e o registro de um pedido, tarefas em segundo plano executam os comandos e acompanham seu resultado. Assim, uma operação pode continuar depois da resposta HTTP e mesmo que o usuário feche a interface. A conexão SSE entrega as atualizações ao navegador, sem determinar a continuidade da operação.

No rastreamento, o backend calcula a trajetória para a passagem selecionada, registra o agendamento e coordena sua execução no horário previsto. Durante a operação, consulta os controladores para atualizar o estado das antenas e acompanhar os movimentos. Essas leituras também alimentam o histórico de posições e o registro de falhas; a auditoria registra as ações dos usuários e seus resultados. A [referência dos módulos](modulos/index.md) detalha a organização dessas responsabilidades no código.

## Estilo arquitetural

### Monolito modular

Um monolito modular reúne as funcionalidades em uma única aplicação e as organiza em módulos com responsabilidades próprias. No AuRORA, esses módulos cuidam de autenticação, usuários, antenas, rastreamento, satélites, meteorologia e auditoria. Eles colaboram por meio de operações e tipos definidos por cada área, conforme as [dependências entre módulos](#dependencias-entre-modulos).

No código, os módulos correspondem aos pacotes de domínio em `app/`. Testes de arquitetura verificam as dependências permitidas entre eles; a [organização do código](#organizacao-do-codigo) indica onde ficam os componentes.

### Arquitetura em camadas

As camadas dividem o trabalho necessário para atender uma operação. A camada HTTP interpreta o pedido; a aplicação coordena sua execução; as regras de domínio decidem o que é permitido; e os componentes de persistência e integração acessam o banco e os serviços externos.

Por exemplo, ao cadastrar um usuário, a rota valida os dados recebidos e chama o serviço responsável. O serviço aplica as regras da conta e coordena a gravação do usuário e da auditoria na mesma transação. O repositório realiza o acesso ao banco. Assim, a regra de cadastro pode ser usada sem depender da forma como o pedido chegou à aplicação.

| Camada | Responsabilidade no AuRORA | Componentes no código |
| --- | --- | --- |
| HTTP e contratos | Validar a entrada, verificar o acesso e produzir a resposta HTTP. | `router.py`, `dependencies.py`, `schemas.py`. |
| Aplicação (*Service Layer*) | Coordenar as regras, as transações e as integrações de uma operação. | `service.py` e serviços específicos. |
| Regras e valores | Avaliar condições, calcular alvos e decidir o próximo passo de uma operação. | `domain.py`, `policies.py`, `steps.py`. |
| Persistência (*Repository*) | Consultar e armazenar os registros usados pela operação. | `models.py`, `repository.py`, `persistence/`. |
| Integração (*Adapter*) | Traduzir as operações da aplicação para os protocolos dos equipamentos e serviços externos. | `hardware/` e provedores HTTP, Redis e SMTP. |
| Composição | Criar os componentes, compartilhar recursos e controlar a duração das tarefas. | `main.py`, `bootstrap/`, `runtime.py`. |

Na composição, os serviços recebem as conexões e integrações que usarão, em vez de criá-las a cada operação. Essa **injeção de dependências** permite compartilhar recursos e fornecer implementações substitutas nos testes.

A chamada abaixo, extraída da rota de criação de usuários, mostra a delegação para a camada de aplicação:

```python
user = await user_service.create_user(
    name=body.name,
    email=body.email,
    password_raw=body.password,
    role=body.role,
    actor=current_user,
)
```

A rota fornece os dados validados e o usuário responsável pela ação. O serviço decide como concluir o cadastro e confirmar a transação. Essa decisão fica no serviço para que a criação da conta e o registro de auditoria sejam confirmados ou desfeitos juntos.

Na implementação, algumas regras recebem entidades SQLAlchemy e alguns serviços recebem schemas de entrada HTTP. As camadas separam responsabilidades, mas ainda compartilham esses tipos. As regras de controle que apenas calculam uma decisão podem ser testadas sem acessar o banco ou o equipamento.

### Processo assíncrono com tarefas em segundo plano

O backend usa `asyncio`: um único laço de eventos alterna entre muitas tarefas, e cada tarefa cede a vez enquanto espera I/O (banco, Redis, rede ou porta serial). Assim, um processo atende várias requisições e acompanha várias antenas sem uma thread por operação.

Além da API, o mesmo processo executa **workers**: tarefas de longa duração que não dependem de uma requisição, como o poller de telemetria, o despachante de comandos e o scheduler de rastreamento. Nas operações físicas assíncronas, a requisição registra a intenção para que o worker execute e acompanhe o trabalho depois da resposta HTTP. A [execução e ciclo de vida](#execucao-e-ciclo-de-vida) lista essas tarefas.

## Decisões de arquitetura

| Decisão | Motivo e consequência |
| --- | --- |
| Organização por domínio | Concentrar as mudanças de uma funcionalidade na área responsável e manter explícitas as dependências entre as áreas. |
| Processo único | Manter uma coordenação comum para os equipamentos e o estado em memória. A implantação precisa preservar um único responsável pelo barramento. |
| Coordenação por antena e barramento | Atender pedidos concorrentes sem permitir operações conflitantes no mesmo equipamento. A parada tem prioridade sobre os comandos pendentes. |
| Registro e confirmação das operações | Acompanhar operações que continuam após a resposta HTTP e distinguir o pedido aceito do resultado observado no equipamento. |
| Estado atual em memória | Atender consultas frequentes sem repetir uma leitura física para cada navegador; o histórico necessário à investigação permanece no banco. |
| Integrações por contrato | Conter mudanças de protocolos e provedores nos adaptadores e permitir substituí-los nos testes das regras. |

## Dependências entre módulos

Uma dependência existe quando um módulo precisa de informações ou operações oferecidas por outro para cumprir sua função. Por exemplo, o rastreamento usa os dados orbitais do módulo de satélites para calcular uma passagem e solicita ao módulo de antenas a execução dos movimentos planejados.

Essa divisão permite que cada módulo se concentre em uma responsabilidade: satélites fornece os dados e cálculos orbitais, rastreamento planeja a operação e antenas coordena o equipamento. Tanto um movimento manual quanto uma trajetória agendada passam pelos mesmos mecanismos de execução e acompanhamento das antenas.

O diagrama mostra as principais relações entre os módulos. Cada seta parte do módulo que utiliza uma funcionalidade e aponta para aquele que a oferece.

```mermaid
flowchart TB
    auth["Autenticação e sessões"] --> users["Usuários e perfis"]
    users --> auth
    auth --> audit["Auditoria"]
    users --> audit
    tracking["Rastreamento"] --> antennas["Antenas"]
    tracking --> satellites["Satélites e dados orbitais"]
    tracking --> audit
    satellites --> audit
    antennas --> audit
    weather["Meteorologia"] -.->|via bootstrap| antennas
```

A autenticação consulta as contas para verificar quem pode acessar o sistema. A gestão de usuários, por sua vez, encerra sessões quando uma conta é desativada ou removida. Por isso, esses dois módulos utilizam funcionalidades um do outro.

O diagrama omite as dependências comuns a todos os módulos: as rotas usam a autorização de `auth`, e os registros que guardam um solicitante, como comandos, sessões de rastreamento e bloqueios, referenciam `users`. A auditoria também consulta `users` para exibir o nome dos responsáveis. O teste de arquitetura permite que qualquer módulo dependa de `audit`, `auth`, `realtime` e `users`; entre os demais, só são permitidas as setas contínuas do diagrama, de `tracking` para `antennas` e `satellites`.

O módulo de meteorologia usa a localização cadastrada das antenas para obter as condições do tempo, mas não importa `antennas`: a composição (`reference_weather_location` em `bootstrap/runtime.py`) lê a antena de referência e entrega a localização ao `WeatherService`. Por isso a seta é tracejada. A auditoria recebe os registros das ações realizadas pelos demais módulos, reunindo quem realizou cada ação, o recurso envolvido e seu resultado.

A [referência dos módulos do backend](modulos/index.md) detalha os componentes de cada área.

## Execução e ciclo de vida

O backend mantém conexões e tarefas durante toda a execução da aplicação. Cada requisição usa esses recursos para realizar seu trabalho, enquanto as tarefas em segundo plano continuam lendo os controladores, executando comandos e preparando rastreamentos.

### Instâncias e recursos

O tempo de vida de um recurso determina quem pode compartilhá-lo e quando ele deve ser encerrado. Conexões reutilizáveis e a coordenação das antenas pertencem à aplicação; uma transação do banco pertence à operação que a abriu; e uma assinatura de eventos pertence à conexão do navegador.

| Tempo de vida | Recursos e finalidade | Referência no código |
| --- | --- | --- |
| Aplicação | Conexões com Redis e serviços HTTP, acesso ao banco e supervisão das tarefas. | `ApplicationRuntime`, engine e clientes compartilhados. |
| Rede de antenas | Acesso ao barramento, últimas leituras, cache de configuração e coordenação dos comandos. | `AntennaRuntime` e `ModbusBus`. |
| Rastreamento | Planejamento, validação e preparação das passagens agendadas. | `TrackingRuntime`. |
| Operação | Sessão do banco e contexto de auditoria usados para consultar ou alterar registros. | `AsyncSession` e `OperationContext`. |
| Conexão SSE | Fila de atualizações destinadas àquele navegador. | `EventSubscription`. |

A engine mantém o acesso compartilhado ao banco; cada operação abre sua própria sessão para agrupar consultas e alterações. O acesso ao barramento também é compartilhado, com uma transação MODBUS por vez.

### Tarefas supervisionadas

As tarefas em segundo plano acompanham operações que duram mais que uma requisição HTTP. A supervisão inicia essas tarefas, acompanha falhas e coordena seu encerramento.

| Trabalho | Funcionamento | Implementação |
| --- | --- | --- |
| Acesso ao barramento | Atende a fila de transações, priorizando parada, controle e leitura periódica. | `ModbusBus.run` e `watch_bus_task`. |
| Execução dos comandos | Mantém um laço por antena; novas leituras e pedidos permitem decidir o próximo passo. | `CommandRunner.run`. |
| Aquisição de telemetria | Consulta os controladores em sequência e avalia se as leituras continuam atuais. | `TelemetryPoller.run`. |
| Histórico de posições | Grava, fora do caminho da leitura, as posições significativas enfileiradas pelo monitor. | `PositionRecorder.run`. |
| Preparação de rastreamentos | Seleciona passagens próximas, atualiza o plano e solicita a execução quando as condições permitem. | `TrackingScheduler.run`. |
| Atualização orbital | Busca elementos orbitais dos satélites com passagens agendadas. | `OrbitalRefreshWorker.run`. |
| Meteorologia | Atualiza as condições do tempo para a localização de referência da rede. | `WeatherService.run`. |
| Retenção dos históricos | Remove registros antigos conforme os prazos configurados. | `expire_history`. |

Banco, rede e MODBUS usam operações assíncronas: enquanto aguardam uma resposta, outras tarefas podem avançar. Cálculos orbitais e outras operações bloqueantes são encaminhados a threads auxiliares para manter o atendimento da API e a aquisição de telemetria. Na implementação, os cálculos Skyfield e a montagem das trajetórias usam `asyncio.to_thread`; hashing e SMTP também possuem adaptações para execução sem bloquear o laço de eventos.

### Partida e encerramento

Na partida, a aplicação prepara os recursos e avalia o trabalho que ficou aberto na execução anterior. Essa recuperação é necessária porque o controlador pode ter continuado um movimento enquanto o backend estava indisponível.

1. Abre as conexões e cria os componentes compartilhados.
2. Inicia o acesso ao barramento para consultar e comandar os controladores durante a recuperação.
3. Avalia os comandos interrompidos e solicita parada para as operações que podem ter movimentado a antena. Também recupera o acompanhamento das falhas.
4. Inicia as tarefas de monitoramento e execução e libera o atendimento da API.
5. Ao encerrar, sinaliza as tarefas, aguarda sua finalização, para as antenas em movimento e fecha o barramento e as demais conexões.

Em `bootstrap/runtime.py`, `build_runtime()` monta o `ApplicationRuntime`, que reúne os recursos compartilhados, e `running()` executa essa sequência numa ordem linear de `try/finally`: o encerramento desfaz a partida em ordem inversa, e, se a recuperação falhar, não há STOP de encerramento a enviar. `open_runtime()` combina as duas etapas e é aberto pelo ciclo de vida (*lifespan*) do FastAPI; `create_app()` o recebe como parâmetro, o que permite aos testes de integração fornecer um runtime próprio, sem as tarefas em segundo plano.

Sem o backend, o controlador continuaria o percurso já carregado. Por isso, no encerramento ordenado, depois que as tarefas param e antes de o barramento fechar, cada antena com comando que move recebe um STOP registrado no banco, e as antenas com comunicação recebem frenagem e limpeza da trajetória pelo barramento (`stop_on_shutdown`). Na próxima partida, o STOP aberto continua sendo reenviado até a confirmação. Como esse caminho só começa depois que as conexões HTTP terminam, o servidor cancela em três segundos as que continuarem abertas, como as de SSE, e o Docker espera 30 segundos antes de forçar o fim do processo. Uma queda abrupta do processo ou do servidor não passa por esse caminho; nesse caso, a parada só sai na partida seguinte. Os [fluxos de operação](fluxos-comandos.md) detalham o acompanhamento dos pedidos e a recuperação.

## Referências por assunto

| Assunto | Referência |
| --- | --- |
| Persistência | [Banco de dados](dados.md): entidades, campos, integridade, fontes da verdade e retenção. |
| Ciclos de vida | Seção **Máquina de estados** de [comandos](modulos/commands.md#maquina-de-estados), [rastreamento](modulos/tracking.md#maquina-de-estados), [dados orbitais](modulos/satellites.md#maquina-de-estados), [falhas](modulos/telemetry.md#maquina-de-estados), [bloqueios](modulos/antennas.md#maquina-de-estados) e [sessões de acesso](modulos/auth.md#maquina-de-estados). |
| Chamadas entre componentes | [Fluxos de operação](fluxos-comandos.md) e [fluxos de autenticação](modulos/auth.md#fluxos). |
| Contratos Python e regras locais | [Módulos do backend](modulos/index.md). |
| Protocolo e adaptação | [Hardware e barramento MODBUS](modulos/hardware.md) e [especificação MODBUS-RTU](../guilhermo/doc_hardware.md). |

## Organização do código

```text
backend/
    app/
        main.py
        bootstrap/          # composição, recuperação e retenção
        auth/               # credenciais, sessões e recuperação de senha
        users/              # contas e perfis
        antennas/
            domain.py
            models.py
            repository.py
            service.py
            runtime.py
            commands/
            configuration/
            faults/
            hardware/
            history/
            telemetry/
        tracking/
            passes/
        realtime/
        satellites/
            orbital/
        weather/
        audit/
        common/
        core/
        health/
        persistence/
    aurora_protocol/        # formatos, registradores, comandos e flags
    simulator/              # controlador simulado
    alembic/
    tests/
    pyproject.toml
```

A composição fica em `main.py` e `bootstrap/runtime.py`: o primeiro reúne a API e o lifespan, enquanto o segundo monta e supervisiona os recursos. A engine e a fábrica de sessões (`session_factory_for`, com `autobegin=False`) são definidas em `app/persistence/database.py`; cada caso de uso abre sua unidade de trabalho com `session_factory.begin()`.

## Referências

- `app/main.py`
- `app/bootstrap/runtime.py`
- `app/antennas/runtime.py`
- `app/tracking/runtime.py`
- `app/persistence/database.py`
- `app/core/config.py`
- `tests/unit/architecture/test_import_rules.py`
