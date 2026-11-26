# Manual do usuário

Este manual apresenta as tarefas de acesso, monitoramento, controle e rastreamento no AuRORA. Use os procedimentos para operar a interface e conferir o resultado de cada ação.

## Primeiros passos

Você precisa do endereço de acesso ao AuRORA e de uma conta fornecida pelo administrador do laboratório. Os cadastros de antenas e satélites devem estar preparados para a operação.

1. [Entre no sistema](acesso.md) com seu e-mail e senha.
2. Abra **Antenas**, localize o equipamento e [confira seu estado e a última leitura](antenas.md).
3. Para um apontamento definido por você, siga [Controle manual](controle.md).
4. Para seguir um satélite, [consulte uma passagem](satelites.md), [agende e acompanhe o rastreamento](rastreamentos.md).
5. Consulte o [histórico e o diagnóstico](historico-diagnostico.md) para entender eventos e resultados.

## Conhecer a interface

O menu principal reúne **Antenas**, **Satélites** e **Rastreamentos**. Administradores também veem **Usuários** e **Auditoria**. Em telas menores, abra o botão de menu para acessar essas opções.

Na página de uma antena, as abas **Visão geral**, **Controle**, **Histórico** e **Diagnóstico** organizam a operação. A aba **Configuração** aparece para administradores.

Para alterar as preferências, abra o menu com seu nome no canto superior direito e escolha o idioma ou o tema desejado. O mesmo menu contém **Sair** e a identificação do perfil de acesso.

[![Lista de antenas com os menus principais e o menu da conta aberto, exibindo idioma, tema e saída](../assets/images/manual/interface-menu.png)](../assets/images/manual/interface-menu.png)

*Menu da conta de demonstração. As opções administrativas dependem do perfil autenticado.*

Os horários das passagens e da agenda seguem o fuso do navegador. Confira a data selecionada e o relógio do seu computador; o relógio do controlador também precisa estar sincronizado para o rastreamento.

## Perfis de acesso

| Perfil | Funções disponíveis |
| --- | --- |
| **Operador** | Consultar antenas e satélites, enviar os comandos de operação permitidos, agendar e acompanhar rastreamentos e consultar histórico e diagnóstico. |
| **Administrador** | Todas as funções de operação, além de cadastros, bloqueios, configuração do controlador, calibração, gestão de usuários e auditoria. |

O perfil define quais ações aparecem na interface. Mesmo quando uma ação está disponível para seu perfil, sua execução depende do estado da antena, da comunicação e dos requisitos do comando.

## Consultar por tarefa

| Quero… | Onde consultar |
| --- | --- |
| Entrar, recuperar a senha ou encerrar a sessão | [Acesso e sessão](acesso.md) |
| Localizar uma antena e conferir sua situação | [Monitoramento das antenas](antenas.md) |
| Mover os eixos, controlar motores ou parar um movimento | [Controle manual](controle.md) |
| Encontrar uma passagem e interpretar a trajetória | [Satélites e previsão de passagens](satelites.md) |
| Agendar, acompanhar, cancelar ou interromper uma sessão | [Rastreamentos](rastreamentos.md) |
| Consultar posições, comandos, alertas e leituras técnicas | [Histórico e diagnóstico](historico-diagnostico.md) |
| Cadastrar, editar, bloquear ou desbloquear uma antena | [Administração de antenas](administracao-antenas.md) — administrador |
| Configurar, calibrar ou ajustar o relógio do equipamento | [Configuração e manutenção](configuracao-controlador.md) — administrador |
| Administrar satélites e contas de acesso | [Catálogo e usuários](administracao-catalogo-usuarios.md) — administrador |
| Identificar o responsável e os detalhes de uma ação | [Auditoria](auditoria.md) — administrador |
| Resolver uma mensagem ou condição inesperada | [Solução de problemas](problemas.md) |
| Entender azimute, elevação, passagem e outros termos | [Glossário](glossario.md) |

## Conferir o resultado das ações

Quando aparece uma mensagem de **comando aceito**, o pedido foi registrado e ainda precisa ser confirmado pelo controlador. Por isso, acompanhe as leituras e o resultado no histórico. Durante um rastreamento, consulte também a fase e o encerramento da sessão.

Se houver necessidade de interromper um movimento, use o procedimento de [parada da antena](controle.md#parar-um-movimento). Fechar a página ou sair da conta não é uma solicitação de parada ou cancelamento.
