# Controle manual

Use a aba **Controle** de uma antena para solicitar movimentos, controlar os motores e interromper um movimento. Essas operações estão disponíveis aos usuários autenticados, conforme as condições do equipamento.

## Antes de movimentar

1. Em **Antenas**, abra o equipamento que deseja operar e confira sua [Visão geral](antenas.md).
2. Na aba **Controle**, consulte o aviso junto ao gráfico de apontamento.
3. Se aparecer **Controle disponível**, escolha o movimento desejado. Caso apareça **Movimentação indisponível**, resolva a condição indicada antes de continuar.

| Condição indicada | O que fazer |
| --- | --- |
| Antena bloqueada | Solicite ao administrador a avaliação e a liberação do bloqueio. |
| Rastreamento ativo | Abra a sessão e [interrompa o rastreamento](rastreamentos.md) antes de assumir o controle manual. |
| Sem leitura recente do controlador | Aguarde o restabelecimento da comunicação e uma nova leitura válida. |
| Controlador em falha | Consulte [Histórico e diagnóstico](historico-diagnostico.md) e resolva a falha indicada. |
| Motor do eixo desabilitado | Ligue o motor correspondente em **Motores**. |

Como a antena pode mudar de estado enquanto o formulário está aberto, o sistema verifica novamente as condições quando você envia o comando.

[![Aba Controle com modos de movimento, seleção de eixos e campos de posição e velocidade.](../assets/images/manual/controle.png)](../assets/images/manual/controle.png)

*Painel de controle manual. O gráfico compara a posição atual com o destino preenchido no formulário.*

## Solicitar um movimento absoluto

No **Movimento absoluto**, informe a posição final desejada para um eixo ou para ambos.

1. Selecione **Movimento absoluto**.
2. Em **Eixos**, escolha **Ambos**, **Azimute** ou **Elevação**.
3. Preencha **Azimute desejado** e/ou **Elevação desejada**, em graus. Confira o intervalo **permitido** apresentado junto ao campo quando a configuração estiver disponível.
4. Informe a velocidade em graus por segundo. Para **Ambos**, preencha separadamente **Velocidade de azimute (°/s)** e **Velocidade de elevação (°/s)**; para um eixo, preencha **Velocidade (°/s)**.
5. Clique em **Mover antena**. Essa ação abre a revisão do movimento.
6. Em **Confirmar movimentação**, confira a antena, as posições de partida e de destino e o percurso de cada eixo. A duração exibida é uma estimativa na velocidade informada. Ao cruzar o norte, o azimute percorre o caminho completo, sem atalho por 0°: de 350° para 10°, o eixo gira 340°.
7. Clique em **Enviar comando** para efetivar a solicitação ou em **Cancelar** para voltar ao formulário.

Com **Ambos**, os dois eixos são movidos juntos em um único comando, registrado no histórico como **Apontamento**; com um eixo, o histórico mostra **Movimento de eixo**.

Após aceitar o pedido, o AuRORA informa **Comando aceito. Aguardando confirmação do controlador.** e passa a acompanhar o equipamento. Para verificar se o destino foi alcançado, observe as leituras e o [resultado do comando](#acompanhar-o-resultado).

[![Janela Confirmar movimentação com resumo das posições e botão Enviar comando.](../assets/images/manual/controle-confirmacao.png)](../assets/images/manual/controle-confirmacao.png)

*Revise os deslocamentos antes de enviar. Abrir esta janela ainda não movimenta a antena.*

Se algum valor estiver fora do intervalo permitido, corrija o campo indicado antes de enviar o comando.

## Solicitar um movimento incremental

Use **Movimento incremental** para deslocar um eixo a partir da posição atual. Um incremento positivo avança no sentido positivo do eixo; um valor negativo move no sentido contrário. Por exemplo, +1° a partir de 120° solicita um deslocamento até 121°.

1. Selecione **Movimento incremental**.
2. Preencha **Velocidade (°/s)**. Sem esse valor, os botões de incremento ficam desabilitados.
3. No eixo desejado, clique em **−10°**, **−1°**, **+1°** ou **+10°**. Para outro deslocamento, preencha **Incremento personalizado** e clique em **Aplicar em Azimute** ou **Aplicar em Elevação**.
4. Revise o destino em **Confirmar movimentação** e clique em **Enviar comando**.

Antes de enviar, confira a posição de partida e o destino na confirmação, pois outra operação pode ter alterado a posição desde a abertura da tela. O destino precisa respeitar os limites do equipamento. Após o envio, acompanhe o resultado como nos demais movimentos.

## Acompanhar o resultado

Enquanto a antena se move, a aba mostra **MOVENDO**, a posição atual, o destino e o estado de cada eixo. Quando o movimento cessa, pode aparecer **Posição alcançada**, com a opção **Novo movimento** para reabrir o formulário.

Para consultar o resultado registrado, abra **Histórico** e selecione **Comandos**. **Concluída** indica a confirmação pelo controlador. Se aparecer **Falhou** ou **Cancelada**, leia o motivo para entender como a operação terminou, inclusive após uma parada.

## Parar um movimento

Quando a leitura indica movimento, uma barra de parada aparece na parte inferior das abas da antena. Na aba **Controle**, também pode aparecer **Parar movimento**.

1. Abra o seletor **Tipo de parada**, junto ao botão de parada.
2. Escolha **Parada suave** para desacelerar conforme a rampa configurada ou **Parada imediata** para interromper o movimento no ato. A interface reserva a parada imediata para emergências.
3. Clique em **Parar antena** na barra inferior ou em **Parar movimento** no painel de controle.
4. Acompanhe as leituras e o resultado da parada no **Histórico**.

Após aceitar o pedido, o sistema informa **Solicitação de parada aceita. Aguardando confirmação física.** A parada termina quando o controlador confirma o estado parado. O movimento interrompido pode aparecer como **Cancelada** ou **Falhou**, conforme o motivo.

[![Antena em movimento com barra inferior de parada e seletor de Parada suave ou Parada imediata.](../assets/images/manual/controle-parada.png)](../assets/images/manual/controle-parada.png)

*A barra inferior permite solicitar a parada durante o movimento a partir das abas da antena. Abra o seletor para escolher o tipo de parada antes de acionar o botão.*

> A mensagem de solicitação aceita não é a confirmação física da parada. Enquanto a parada não é confirmada, o sistema continua reenviando-a; se ela demorar, confira a comunicação e o diagnóstico em [Solução de problemas](problemas.md).

A parada continua disponível durante o movimento mesmo quando novas movimentações estão bloqueadas. Após uma parada, confira o estado dos motores antes de solicitar outro movimento.

## Ligar e desligar os motores

**Pré-requisitos:** a antena precisa estar parada, com telemetria disponível, sem bloqueio e sem rastreamento ativo.

1. Na aba **Controle**, localize **Motores**.
2. Confira o estado de **Azimute** e **Elevação**.
3. Clique em **Ligar** ou **Desligar** na linha do eixo. Para atuar nos dois eixos, use **Ligar ambos** ou **Desligar ambos**.
4. Confira o resumo na janela de confirmação e clique em **Ligar motores** ou **Desligar motores**.
5. Aguarde a mudança do estado para **Habilitado** ou **Desabilitado** e confira o resultado no histórico.

A mudança do estado para **Habilitado** ou **Desabilitado** confirma a alteração informada pelo controlador. Se houver **Driver em alarme**, o comando de ligar fica indisponível para o eixo afetado.

### Redefinir o driver do motor

Quando o painel indicar um driver em alarme, consulte primeiro o [diagnóstico](historico-diagnostico.md). Com a antena parada e as condições do painel atendidas, clique em **Redefinir driver do motor**, revise o resumo e confirme a ação. Essa operação atua nos drivers dos motores da antena.

A mensagem **Solicitação de redefinição do driver aceita.** informa o recebimento da solicitação. Aguarde o resultado no histórico e confira novamente os alarmes. Se for exigida uma calibração antes de um rastreamento, encaminhe essa pendência ao administrador; o procedimento está em [Configuração e manutenção](configuracao-controlador.md).
