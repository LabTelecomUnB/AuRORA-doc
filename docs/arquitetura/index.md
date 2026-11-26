# Visão geral da arquitetura

O AuRORA é uma aplicação web **cliente-servidor**. O frontend em React e TypeScript oferece, no navegador, a interface para monitorar as antenas, enviar comandos e programar rastreamentos, enquanto o backend em FastAPI processa as requisições, aplica as regras de operação, gerencia os dados em PostgreSQL e Redis e coordena a comunicação com os controladores das antenas.

## Componentes e comunicação

O diagrama a seguir apresenta a organização geral da arquitetura do AuRORA. As áreas delimitadas agrupam os elementos por contexto, e as linhas representam as conexões entre eles.

```mermaid
architecture-beta
    group cliente(internet)[Cliente]
    group servidor(server)[AuRORA]
    group dados(database)[Persistencia]
    group externos(cloud)[Fontes externas]
    group estacao(mdi:satellite-uplink)[Estação]

    service frontend(logos:react)[Frontend] in cliente
    service backend(logos:fastapi-icon)[Backend API] in servidor
    service postgres(logos:postgresql)[PostgreSQL] in dados
    service redis(logos:redis)[Redis] in dados
    service celestrak(mdi:satellite-variant)[CelesTrak] in externos
    service openmeteo(mdi:weather-partly-cloudy)[Open Meteo] in externos
    service switch_rede(server)[Switch Ethernet] in estacao
    service conversor(mdi:serial-port)[Conversor Ethernet RS485] in estacao
    junction trecho_1 in estacao
    junction trecho_2 in estacao
    junction trecho_n in estacao
    service controlador_1(server)[Controlador 1] in estacao
    service controlador_2(server)[Controlador 2] in estacao
    service controlador_n(server)[Controlador N] in estacao
    service antena_1(mdi:satellite-uplink)[Antena 1] in estacao
    service antena_2(mdi:satellite-uplink)[Antena 2] in estacao
    service antena_n(mdi:satellite-uplink)[Antena N] in estacao

    junction armazenamento in dados
    junction fontes in externos

    frontend:R <--> L:backend
    backend:B --> T:armazenamento
    armazenamento:L --> R:redis
    armazenamento:R --> L:postgres
    backend:T --> B:fontes
    fontes:L --> R:celestrak
    fontes:R --> L:openmeteo
    backend:R <--> L:switch_rede
    switch_rede:R <--> L:conversor
    conversor:R -- L:trecho_2
    trecho_1:B -- T:trecho_2
    trecho_2:B -- T:trecho_n
    trecho_1:R --> L:controlador_1
    trecho_2:R --> L:controlador_2
    trecho_n:R --> L:controlador_n
    controlador_1:R -- L:antena_1
    controlador_2:R -- L:antena_2
    controlador_n:R -- L:antena_n
```

| Componente | Responsabilidade |
| --- | --- |
| Frontend | Exibir o estado das antenas, permitir as operações disponíveis e consumir a API. Recebe atualizações de monitoramento por SSE, com consultas HTTP periódicas quando o fluxo não está disponível. |
| Backend / API | Autenticar e autorizar usuários, aplicar as regras de operação, coordenar comandos e leituras das antenas, consultar serviços externos e expor os dados ao frontend. |
| PostgreSQL | Guardar dados duráveis, como usuários, antenas, comandos, sessões de rastreamento, histórico e auditoria. |
| Redis | Manter sessões de acesso, tokens temporários de redefinição de senha e cache das buscas SATCAT. |
| Switch Ethernet | Interligar o servidor e o conversor na rede Ethernet. |
| Conversor Ethernet/RS-485 | Fazer a interface entre a rede Ethernet e o barramento dos controladores. |
| Barramento RS-485 | Transportar as requisições MODBUS-RTU e as respostas dos controladores. |
| Controladores | Receber comandos de movimento e fornecer leituras de estado das antenas. |
| Antenas | Equipamentos físicos movimentados pelos respectivos controladores. |
| CelesTrak | Fornecer o catálogo de objetos (SATCAT) usado no cadastro de satélites e os dados orbitais (GP) consultados pelo backend. |
| Open-Meteo | Fornecer as condições meteorológicas consultadas pelo backend. |

## Estilo arquitetural

No estilo **cliente-servidor** adotado pelo AuRORA, o navegador apresenta os dados e envia pedidos ao backend. O backend aplica as regras de negócio e a autorização antes de acessar os equipamentos ou responder à consulta.

| Parte | Estilo | Explicação |
| --- | --- | --- |
| Frontend | Aplicação de página única (SPA) | O navegador carrega a aplicação uma vez e troca de tela sem recarregar a página, buscando apenas dados na API. Ver [arquitetura do frontend](frontend.md#estilo-arquitetural). |
| Comunicação | API HTTP/JSON e SSE | Pedidos usam HTTP com corpo JSON. Para atualizações, o servidor envia eventos ao navegador por SSE (*Server-Sent Events*), uma conexão HTTP mantida aberta em que só o servidor escreve. |
| Backend | Monolito modular em camadas | Uma única aplicação dividida em módulos de domínio, com camadas internas. Ver [arquitetura do backend](backend.md#estilo-arquitetural). |
| Equipamentos | Mestre e escravos em barramento | No MODBUS-RTU, o backend é o único mestre: só ele inicia trocas, e cada controlador responde quando é endereçado. Ver [especificação MODBUS-RTU](../guilhermo/doc_hardware.md) e [barramento MODBUS](modulos/hardware.md). |

## Percurso de leitura

Para uma primeira leitura, siga da arquitetura do backend para os fluxos de operação. Depois, consulte o módulo responsável pela funcionalidade que pretende alterar. As referências abaixo também permitem ir diretamente a um assunto.

| Para entender… | Consulte |
| --- | --- |
| Como o backend é composto e executado | [Arquitetura do backend](backend.md): decisões, dependências, recursos e tarefas. |
| Como a interface é organizada | [Arquitetura do frontend](frontend.md): rotas, features, cache e SSE. |
| O que é persistido e suas restrições | [Banco de dados](dados.md): relacionamentos, dicionário, índices e retenção. |
| Como uma solicitação percorre o sistema | [Fluxos de operação](fluxos-comandos.md). |
| Os contratos, as regras e os estados de um componente | [Módulos do backend](modulos/index.md): referência por pacote, com máquinas de estados e fluxos internos. |
| Como a aplicação usa o protocolo físico | [Hardware e barramento MODBUS](modulos/hardware.md), apoiado na [especificação MODBUS-RTU](../guilhermo/doc_hardware.md). |

Ícones vetoriais: [SVG Logos](https://icon-sets.iconify.design/logos/) (CC0) e [Material Design Icons](https://icon-sets.iconify.design/mdi/) (Apache 2.0).
