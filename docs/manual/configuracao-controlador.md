# Configuração e manutenção do controlador

**Perfil necessário: Administrador.**

Estas funções estão na aba **Configuração** da página de cada antena. Elas alteram parâmetros ou o estado do controlador físico. Antes de enviar uma operação, confira a antena selecionada, a comunicação e se há outro comando ou rastreamento em andamento.

## Consultar e alterar a configuração de hardware

Use esta operação para conferir ou ajustar os parâmetros do controlador de movimento. Antes de alterá-los, conheça os valores apropriados ao equipamento e verifique se a antena está comunicando, sem bloqueio administrativo ou operação que impeça a alteração.

1. Abra **Antenas**, selecione a antena e entre em **Configuração**.
2. Localize o painel **Configuração de hardware**.
3. Selecione **Reler do controlador** para obter novamente os parâmetros do equipamento.
4. Para alterar parâmetros, selecione **Editar**.
5. Preencha somente os valores que precisam mudar, respeitando as unidades e restrições dos campos.
6. Selecione **Salvar alterações** e aguarde a confirmação.
7. Confira os valores exibidos após a gravação. Se necessário, use **Reler do controlador** novamente.

[![Aba Configuração com os parâmetros físicos dos eixos e ações de manutenção](../assets/images/manual/antena-configuracao.png)](../assets/images/manual/antena-configuracao.png)

*Os parâmetros de hardware são consultados no controlador da antena selecionada.*

| Parâmetros | Finalidade |
| --- | --- |
| **Posição mínima** e **Posição máxima** | Delimitam o curso permitido de cada eixo, em graus. |
| **Velocidade mínima** e **Velocidade máxima** | Definem a faixa de velocidades de cada eixo. |
| **Aceleração** e **Desaceleração** | Ajustam a variação da velocidade. |
| **Pulsos por revolução** e **Relação de engrenagem** | Descrevem a relação entre os pulsos do motor e o deslocamento mecânico. |
| **Fator de calibração de tensão** | Ajusta a medição da tensão de alimentação. |

Quando uma nova leitura confirma a alteração, aparece **Configuração salva no controlador.** Para abandonar os valores antes de enviá-los, use **Cancelar**.

O **Endereço gravado no controlador** e a **Taxa de transmissão do barramento** são exibidos somente para consulta. Esta tela não altera esses campos.

Se a configuração não puder ser lida, verifique a comunicação e use **Tentar novamente**. Caso a gravação falhe ou não seja confirmada, releia os valores antes de alterá-los novamente, pois o resultado no equipamento precisa ser conhecido.

## Sincronizar o relógio

**Objetivo:** alinhar a data e a hora do controlador ao servidor, usadas na execução dos pontos de uma trajetória.

1. Na aba **Configuração**, localize **Relógio do controlador**.
2. Confira **Controlador**, **Diferença** e o indicador **Dentro da tolerância** ou **Fora da tolerância**.
3. Se houver defasagem, selecione **Sincronizar agora**.
4. Aguarde a confirmação e confira novamente o indicador.

Após a confirmação, o sistema informa **Relógio do controlador sincronizado.** Use as novas leituras para conferir a diferença e verificar se a pendência foi resolvida antes do início do rastreamento.

Sem telemetria, a tela não permite conferir a hora observada no equipamento. Se a sincronização falhar, consulte [Solução de problemas](problemas.md) e verifique a comunicação antes de programar uma nova tentativa.

## Calibrar a posição

**Objetivo:** informar ao controlador o azimute e a elevação reais da antena após uma deriva ou um reposicionamento manual.

**Pré-requisitos:** confirmar fisicamente a orientação atual da antena e ter o equipamento parado, com leitura recente, sem bloqueio de uso e sem outro comando em andamento. A calibração precisa ser refeita quando as verificações de rastreamento indicarem essa pendência.

1. Na aba **Configuração**, localize **Calibração** e confira o registro da última calibração, se existir.
2. Selecione **Calibrar**.
3. Informe **Azimute observado** e **Elevação observada**, em graus, conforme a posição real confirmada.
4. Selecione **Revisar calibração**.
5. Confira o nome da antena e os dois valores na confirmação.
6. Selecione **Calibrar** para aplicar.
7. Aguarde a mensagem **Calibração aplicada.** e confira o registro e a posição apresentada.

[![Formulário de calibração com azimute e elevação observados](../assets/images/manual/antena-calibracao.png)](../assets/images/manual/antena-calibracao.png)

*Informe a posição física confirmada; os valores preenchidos inicialmente devem ser conferidos.*

> A calibração substitui a posição que o controlador considera atual. Ela não move a antena e não mede automaticamente sua orientação. Confirmar valores incorretos compromete os apontamentos seguintes.

Quando a calibração é confirmada, a última calibração passa a mostrar a data e os valores aplicados. Em seguida, volte às verificações da passagem para conferir se a pendência foi resolvida.

Se o comando for recusado ou a aplicação não for confirmada, confira o motivo e o resultado no **Histórico** antes de enviar outra calibração. Abrir o formulário ou revisar os valores ainda não aplica a mudança.

## Reiniciar o controlador

**Objetivo:** reiniciar o firmware do controlador da antena selecionada.

**Pré-requisito:** o equipamento deve estar parado, comunicando e sem operação concorrente. Resolva ou encerre a operação atual antes de solicitar a reinicialização.

1. Na aba **Configuração**, localize **Zona de risco**.
2. Selecione **Reiniciar controlador**.
3. Confira o nome do equipamento e a mensagem de confirmação.
4. Confirme a reinicialização.
5. Aguarde novas leituras e confira a comunicação, o estado, o relógio e os parâmetros do equipamento antes de retomar o uso.

Após o envio, o controlador recebe o pedido de reinicialização. Consulte o histórico para conferir o resultado informado; esse comando não solicita o início de um novo movimento.

## Restaurar os padrões de fábrica

**Objetivo:** descartar a configuração atual do controlador e aplicar seus padrões de fábrica.

> A restauração descarta limites, velocidades e calibração configurados. A interface informa que a antena ficará sem limites de curso até ser reconfigurada. A ação não oferece desfazer.

**Pré-requisitos:** equipamento parado e disponível, valores corretos de configuração registrados para posterior conferência e condições para reconfigurar e calibrar a antena antes de retomar a operação.

1. Na **Zona de risco**, selecione **Restaurar padrões de fábrica**.
2. Confira a antena selecionada e as consequências descritas.
3. Confirme somente quando puder concluir a reconfiguração.
4. Aguarde o resultado e selecione **Reler do controlador**.
5. Reconfigure e confira os parâmetros do equipamento; sincronize o relógio e calibre a posição conforme necessário.
6. Confira o **Diagnóstico** e as verificações do rastreamento antes de voltar a operar.

Mesmo após a mensagem de conclusão da restauração, a antena ainda precisa ser conferida e reconfigurada antes do uso. Conclua essas etapas como parte do procedimento.

As solicitações de configuração e manutenção ficam disponíveis no [histórico da antena](historico-diagnostico.md) e na [auditoria](auditoria.md).
