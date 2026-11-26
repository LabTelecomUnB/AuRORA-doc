# Módulos do backend

Use esta referência para localizar as responsabilidades, regras e contratos de cada componente. Se estiver conhecendo o sistema, comece pela [arquitetura do backend](../backend.md) e acompanhe uma operação nos [fluxos](../fluxos-comandos.md). Depois, escolha abaixo o módulo que precisa consultar ou alterar.

## Acesso

| Componente | Código | Responsabilidade |
| --- | --- | --- |
| [Autenticação e sessões](auth.md) | `app/auth/` | Credenciais, sessões Redis, renovação e recuperação de senha. |
| [Usuários e perfis](users.md) | `app/users/` | Contas, autorização administrativa e proteção do último administrador ativo. |

## Antenas

O pacote `app/antennas/` reúne o cadastro e os subpacotes da operação física.

| Componente | Código | Responsabilidade |
| --- | --- | --- |
| [Cadastro e bloqueio](antennas.md) | `app/antennas/`, `blocks/` | Identificação, localização, consulta do estado e bloqueio administrativo. |
| [Comandos e execução](commands.md) | `commands/` | Admissão, exclusividade, execução por antena e confirmação pela leitura, inclusive o rastreamento. |
| [Configuração do controlador](configuration.md) | `configuration/` | Sonda de endereço, leitura com cache e alteração administrativa. |
| [Telemetria, falhas e posições](telemetry.md) | `telemetry/`, `faults/`, `history/` | Aquisição datada, estado atual, episódios de falha e amostras de posição. |
| [Notificações e SSE](realtime.md) | `realtime/` | Snapshot, eventos completos de estado e filas dos assinantes. |
| [Hardware e barramento MODBUS](hardware.md) | `hardware/`, `aurora_protocol/` | Contrato do gateway, adaptação do protocolo e fila serial compartilhada. |

## Satélites e rastreamento

| Componente | Código | Responsabilidade |
| --- | --- | --- |
| [Satélites e dados orbitais](satellites.md) | `app/satellites/`, `orbital/` | Busca SATCAT, cadastro, aquisição GP e cálculos orbitais. |
| [Rastreamento e passagens](tracking.md) | `app/tracking/`, `passes/` | Prévia, agendamento, planejamento e execução de passagens. |

## Apoio

| Componente | Código | Responsabilidade |
| --- | --- | --- |
| [Meteorologia](weather.md) | `app/weather/` | Condições Open-Meteo para a localização de referência da rede. |
| [Auditoria](audit.md) | `app/audit/` | Ações e tentativas com ator, recurso, resultado e contexto. |

## Como ler os diagramas

Cada página apresenta primeiro a responsabilidade do módulo, seu funcionamento e as regras de operação. A referência de implementação reúne depois os diagramas de classes, as assinaturas dos contratos e a localização do código. Esses nomes permitem relacionar o comportamento explicado aos componentes que o executam.

Os diagramas destacam as relações entre as classes e suas operações centrais. As tabelas de contratos e modelos apresentam as assinaturas e os campos completos. Classes marcadas como `external` pertencem a outro componente; seu contrato completo fica na página responsável.

| Símbolo | Significado |
| --- | --- |
| `+` | Membro público. |
| `−` | Membro privado. |
| `..>` | Uso de um tipo ou serviço. |
| `-->` | Associação entre objetos. |
| `..\|>` | Implementação de um contrato; ponta triangular vazada. |

Use **Ampliar diagrama** para ler os membros em tamanho maior, com rolagem horizontal. **Fechar** ou a tecla **Esc** devolve o diagrama à página.

As tabelas de contratos trazem as assinaturas Python completas: `async` identifica operações assíncronas, os parâmetros após `*` são nomeados e os valores padrão e a nulidade seguem a implementação. Propriedades representam leituras derivadas.

Para consultar tipos em memória e schemas HTTP, use a página do módulo responsável. Quando a dúvida for sobre colunas SQL, restrições ou valores persistidos, consulte o [dicionário de dados](../dados.md#dicionario-de-dados). As transições são explicadas na seção **Máquina de estados** do módulo que mantém o registro.

Nas máquinas de estados, `[*]` indica o início ou o fim do **mesmo** ciclo; as setas não ligam registros diferentes, e os rótulos indicam as condições que provocam cada mudança.
