# Monitoramento das antenas

Esta página explica como localizar uma antena e verificar sua posição, atividade e alertas antes de operá-la. É necessário [entrar no AuRORA](acesso.md) e ter ao menos uma antena cadastrada.

## Localizar uma antena

1. Abra **Antenas** no menu principal.
2. Em **Buscar antena**, digite o nome ou parte dele.
3. Use **Estado** para restringir a lista, por exemplo, a antenas com estado **Disponível**, **Falha** ou **Bloqueada**.
4. Em **Ordenar por**, escolha **Nome** ou **Situação (atenção primeiro)**.
5. Se necessário, percorra as páginas com **Anterior** e **Próxima**. Clique no cartão da antena para abrir seu detalhe.

A lista passa a mostrar os equipamentos que atendem à busca e ao estado selecionado. Para voltar à lista completa, clique em **Limpar filtros**.

[![Lista de antenas com busca, filtro de estado, ordenação e cartões com posições.](../assets/images/manual/antenas-lista.png)](../assets/images/manual/antenas-lista.png)

*Lista de antenas. Cada cartão reúne o nome, o estado, as posições de azimute e elevação e a informação da última leitura.*

### Interpretar os estados

| Estado | Como interpretar |
| --- | --- |
| **Disponível** | Há uma leitura válida, sem falha, e o controlador não reporta movimento nem execução de percurso. Confira também os motores e os requisitos do comando antes de movimentá-la. |
| **Ocupada** | A leitura do controlador indica movimento ou execução de um percurso. Abra o detalhe para identificar a atividade. |
| **Indisponível** | Não há uma leitura válida para operar o equipamento. Confira a última leitura e a comunicação. |
| **Falha** | O sistema identificou uma falha. Consulte o alerta e o diagnóstico. |
| **Bloqueada** | Um administrador bloqueou o uso da antena. O monitoramento continua ativo; a liberação depende de um administrador. |

Uma antena pode estar bloqueada e apresentar uma falha ao mesmo tempo. Nesse caso, **Bloqueada** destaca a restrição administrativa, enquanto os alertas da página da antena permitem consultar as falhas do equipamento.

O estado se baseia na leitura do equipamento. **Disponível** pode aparecer enquanto uma solicitação ainda aguarda execução ou confirmação. Consulte o resultado dos comandos no [Histórico](historico-diagnostico.md); o sistema também verifica se há um comando aberto antes de admitir outro.

## Conferir a visão geral

1. Abra a antena e mantenha a aba **Visão geral** selecionada.
2. Confira o nome, o número do controlador e a localização no cabeçalho. Verifique **Última leitura** antes de interpretar os valores.
3. Em **Apontamento**, compare os marcadores da posição atual e do destino no gráfico do céu.
4. Leia os valores **Atual**, **Desejada**, **Erro** e **Velocidade** de cada eixo. As posições e o erro aparecem em graus; a velocidade aparece em graus por segundo.
5. Consulte **Operação atual** para identificar um movimento manual ou rastreamento. Quando houver uma sessão de rastreamento, use **Ver rastreamento** para abrir seu acompanhamento.
6. Confira **Eventos recentes**: o último movimento, inclusive um rastreamento, aparece com o nome de quem o solicitou, o estado e o horário; sem movimentos, aparece **Nenhuma movimentação registrada**. Use **Ver todos os eventos** para abrir o histórico ou **Ver diagnóstico** quando houver uma falha ativa.

Antes de enviar um novo comando, use essas informações para conferir o apontamento, verificar se há movimento e identificar condições que precisam ser resolvidas.

[![Detalhe de uma antena na aba Visão geral, com apontamento, posições e atividade.](../assets/images/manual/antena-visao-geral.png)](../assets/images/manual/antena-visao-geral.png)

*Visão geral da antena. A posição desejada é o alvo informado ao controlador; a posição atual é a leitura recebida do equipamento.*

Uma diferença entre **Atual** e **Desejada** pode existir durante o movimento. Para verificar se o comando terminou, consulte seu resultado no [histórico](historico-diagnostico.md).

### Antena bloqueada

O aviso **Uso bloqueado** informa o motivo, o responsável e a data do bloqueio quando esses dados estão disponíveis. O bloqueio impede novas movimentações, mas permite acompanhar o equipamento.

[![Antena com estado Bloqueada e aviso com o motivo do bloqueio.](../assets/images/manual/antena-bloqueada.png)](../assets/images/manual/antena-bloqueada.png)

*Exemplo de bloqueio de uso. A retirada do bloqueio é descrita em [Administração de antenas](administracao-antenas.md).*

## Conferir a atualização dos dados

Na lista de antenas, o indicador de monitoramento informa como a tela recebe as atualizações:

| Indicador | Significado |
| --- | --- |
| **Conectando ao monitoramento ao vivo** | A conexão de atualização está sendo estabelecida. |
| **Monitoramento ao vivo** | A tela recebe as alterações em tempo real. |
| **Conexão ao vivo indisponível; atualização a cada 5 segundos** | A tela está consultando os dados periodicamente enquanto a conexão ao vivo não volta. |

Esse indicador descreve a atualização da tela. A comunicação com cada antena deve ser conferida pela sua **Última leitura**, pelo estado e pelos alertas.

Quando não há telemetria atual, o painel **Apontamento** mostra a **Última posição conhecida**, com azimute, elevação e há quanto tempo ela foi registrada. Use-a como referência histórica: a antena pode ter se movido depois desse registro.

Se aparecer **Leitura desatualizada**, **Ainda sem leitura** ou **Sem telemetria do controlador**, aguarde uma leitura válida e consulte [Solução de problemas](problemas.md). O valor **N/D** indica que aquela informação não está disponível.

## Consultar as condições meteorológicas

Na **Visão geral**, o cartão **Condições meteorológicas** apresenta as condições disponíveis para a estação, como vento, rajadas, umidade e pressão. Confira **Última atualização** junto aos valores.

Se houver um aviso de dados desatualizados ou de falha na atualização, o cartão pode continuar exibindo a última observação disponível. Quando a consulta falha sem uma observação anterior, a interface informa que não foi possível recuperar os dados.

Para prosseguir, consulte [Controle manual](controle.md) ou [Satélites e previsão de passagens](satelites.md).
