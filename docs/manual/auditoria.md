# Auditoria

**Perfil necessário: Administrador.**

A auditoria permite consultar quem realizou uma ação, quando ela ocorreu e qual cadastro ou equipamento foi afetado. A lista inclui ações de usuários e ações executadas pelo próprio sistema.

## Localizar uma ação

**Objetivo:** encontrar registros relacionados a uma operação, pessoa, antena, satélite ou período.

1. Abra **Auditoria** no menu principal.
2. Defina um ou mais filtros conforme a investigação.
3. Confira as colunas **Data e hora**, **Evento**, **Responsável** e **Alvo**.
4. Use **Anterior** e **Próxima** para consultar outras páginas.
5. Se não houver resultados, amplie o período ou selecione **Limpar filtros**.

[![Consulta de auditoria com filtros de evento, responsável, alvo, resultado e período](../assets/images/manual/auditoria.png)](../assets/images/manual/auditoria.png)

*Combine filtros para localizar as ações relevantes a uma ocorrência.*

| Filtro | Como usar |
| --- | --- |
| **Tipo de evento** | Escolha uma ação, como cadastro de antena, comando solicitado ou rastreamento agendado. |
| **Responsável** | Procure uma pessoa ou selecione **Sistema** ou **Anônimo**. |
| **Alvo** | Procure a antena, o satélite ou o usuário afetado. |
| **Resultado** | Selecione **Sucesso**, **Falhou** ou **Negado**. |
| **De** e **Até** | Delimite o período consultado. |

A lista mostra os registros que atendem aos filtros. Se não houver resultados, revise a combinação escolhida antes de concluir que a ação não ocorreu.

## Examinar os detalhes

1. Selecione a linha do evento ou a seta junto à data e hora.
2. Confira os detalhes disponíveis: campos alterados, valores anteriores e novos, motivo ou parâmetros solicitados.
3. Quando apresentado, registre o **ID da requisição** para ajudar a equipe responsável a localizar a ocorrência.
4. Se houver um link de sessão de rastreamento, abra-o para consultar o andamento e o resultado da sessão.
5. Selecione a linha novamente para recolher os detalhes.

[![Evento de auditoria expandido mostrando informações da ação e valores alterados](../assets/images/manual/auditoria-detalhe.png)](../assets/images/manual/auditoria-detalhe.png)

*Nos detalhes, uma seta entre valores indica a alteração do valor anterior para o novo.*

Os detalhes permitem identificar o contexto do evento, mesmo quando a ação não altera um campo. Nesses casos, pode aparecer **Nenhuma alteração de campo registrada.**, junto dos demais dados disponíveis.

## Interpretar o responsável e o resultado

| Informação | Significado |
| --- | --- |
| Nome de uma pessoa | A ação foi vinculada àquela conta de usuário. |
| **Sistema** | A ação foi executada por uma rotina do AuRORA. A identificação pode indicar rastreamento ou execução de comandos. |
| **Anônimo** | A ação não foi atribuída a uma conta autenticada, como pode ocorrer em tentativas de acesso. |
| **Usuário removido** | O registro preserva a referência a uma conta que foi excluída. |
| **Sucesso** | A ação descrita pelo evento foi registrada com sucesso. |
| **Falhou** | A tentativa não foi aceita. Inclui recusas pelas regras de operação, como antena bloqueada, ocupada ou sem comunicação, e dados inválidos; examine os detalhes para conhecer o motivo. |
| **Negado** | A solicitação foi recusada pelas regras de acesso: sessão ausente ou expirada, ou perfil sem permissão. |

> Observe o nome do evento ao interpretar **Sucesso**. Um registro **Comando solicitado** confirma essa solicitação; o movimento e seu resultado devem ser conferidos no [histórico da antena](historico-diagnostico.md). Da mesma forma, agendar um rastreamento não confirma sua execução futura.

## Exemplo de investigação

Para investigar uma movimentação recusada, filtre a antena em **Alvo**, limite o período e consulte **Comando solicitado** em **Tipo de evento**. Confira o resultado e o motivo nos detalhes. Depois, abra a antena para comparar os [eventos e o diagnóstico](historico-diagnostico.md). Para uma sessão que falhou, consulte também os [detalhes do rastreamento](rastreamentos.md).
