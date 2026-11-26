# Administração de antenas

**Perfil necessário: Administrador.**

Use estes procedimentos para cadastrar uma antena, corrigir sua identificação e localização ou suspender seu uso. Os parâmetros físicos do equipamento ficam em [Configuração e manutenção do controlador](configuracao-controlador.md).

## Cadastrar uma antena

O cadastro permite ao AuRORA monitorar e operar o controlador. Antes de começar, tenha em mãos seu endereço e a localização da antena; o endereço deve ser único entre as antenas cadastradas.

1. Abra **Antenas** e selecione **Nova antena**.
2. Preencha os campos abaixo.
3. Selecione **Testar comunicação** para consultar o endereço informado. Confira se o controlador respondeu e se o endereço já pertence a outra antena. O teste informa a situação da comunicação; ele não cadastra a antena.
4. Confira os dados e selecione **Cadastrar antena**.

| Campo | Como preencher |
| --- | --- |
| **Nome** | Identificação exibida na lista e nas telas de operação. |
| **Endereço do controlador** | Número inteiro entre 1 e 254, correspondente ao endereço do equipamento. |
| **Latitude** | Valor entre −90 e 90 graus, com até seis casas decimais. Sul usa valor negativo. |
| **Longitude** | Valor entre −180 e 180 graus, com até seis casas decimais. Oeste usa valor negativo. |
| **Altitude** | Altitude em metros, entre −500 e 9000, com até duas casas decimais. |

[![Formulário de cadastro de antena com identificação, endereço, localização e teste de comunicação](../assets/images/manual/antena-cadastro.png)](../assets/images/manual/antena-cadastro.png)

*Cadastro de uma antena. O teste de comunicação ajuda a conferir o endereço antes de salvar.*

Após exibir **Antena cadastrada.**, o AuRORA abre a página da nova antena. Nela, confira a última leitura e interprete o estado conforme o [procedimento de monitoramento](antenas.md).

Se nenhum controlador responder, confira o endereço e solicite a verificação da conexão do equipamento. Se o endereço já estiver cadastrado, consulte a antena indicada para evitar duplicidade. Campos inválidos precisam ser corrigidos antes de salvar.

## Editar identificação e localização

**Objetivo:** atualizar o nome ou a posição geográfica usados pelo sistema.

**Pré-requisito:** ter os dados corretos da antena. A localização participa do cálculo das passagens; confira latitude, longitude e altitude antes de alterá-las.

1. Em **Antenas**, abra a antena desejada.
2. Selecione a aba **Configuração**.
3. No painel **Informações gerais**, selecione **Editar informações**.
4. Altere o nome e os dados de localização necessários.
5. Selecione **Salvar alterações**.

Ao salvar, o painel volta à consulta com os dados atualizados. Para abandonar a edição, use **Cancelar**.

O **Endereço do controlador** aparece somente para leitura na edição. Alterar a localização cadastral também não reposiciona fisicamente a antena. Após uma mudança de localização, confira novamente as previsões e pendências dos [rastreamentos](rastreamentos.md).

## Bloquear o uso

**Objetivo:** impedir novas movimentações enquanto houver uma condição que exija suspender o uso da antena.

1. Abra a página da antena e selecione **Bloquear**, no cabeçalho.
2. Informe o **Motivo do bloqueio**, com pelo menos três caracteres. O motivo fica registrado junto ao responsável; use uma descrição que permita entender a condição e o que precisa ser resolvido.
3. Confirme em **Bloquear**.
4. Confira o estado **Bloqueada** e, se havia movimento, acompanhe também sua parada na telemetria.

[![Antena bloqueada com o aviso de restrição de uso e a identificação do bloqueio](../assets/images/manual/antena-bloqueada.png)](../assets/images/manual/antena-bloqueada.png)

*O bloqueio restringe a operação, enquanto o monitoramento continua disponível.*

Assim que o bloqueio é registrado, a antena fica impedida de receber novas movimentações. Se houver um comando de movimento em execução, o sistema solicita sua parada. Como o bloqueio cadastral não confirma a parada física, acompanhe a posição, o movimento e o resultado do comando.

O bloqueio permanece até uma liberação administrativa. Ele pode coexistir com uma falha ou perda de comunicação; consulte também os indicadores da **Visão geral** e do **Diagnóstico**.

## Desbloquear o uso

**Pré-requisito:** ter verificado que o motivo do bloqueio foi resolvido.

1. Abra a antena bloqueada e confira o motivo registrado.
2. Selecione **Desbloquear**.
3. Leia a confirmação e selecione **Desbloquear** novamente.
4. Confira o estado operacional e a atualização das leituras antes de enviar movimentos.

Após a liberação, o bloqueio administrativo é removido. Antes de operar, confira o estado da antena: falhas, indisponibilidade de comunicação e outras restrições continuam sendo verificadas pelo sistema.

As alterações cadastrais e os bloqueios podem ser consultados em [Auditoria](auditoria.md).
