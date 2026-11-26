# Administração do catálogo e dos usuários

**Perfil necessário: Administrador.**

## Adicionar um satélite ao catálogo

**Objetivo:** disponibilizar no AuRORA um satélite encontrado no catálogo do CelesTrak.

**Pré-requisito:** conhecer seu número NORAD ou parte do nome. A busca e o cadastro dependem da disponibilidade do provedor de dados orbitais.

1. Abra **Satélites** e selecione **Adicionar satélite**.
2. Em **Nome ou número NORAD**, informe o número ou pelo menos três letras do nome.
3. Selecione **Buscar**.
4. Confira nome, número NORAD e informações do resultado para identificar o objeto correto.
5. Selecione **Adicionar** no resultado desejado.

[![Busca de satélites no CelesTrak com identificação pelo nome ou número NORAD](../assets/images/manual/satelite-cadastro.png)](../assets/images/manual/satelite-cadastro.png)

*A busca mostra os objetos encontrados e se podem ser adicionados ao catálogo.*

Após a confirmação de inclusão, o satélite aparece no catálogo do AuRORA. A partir dele, siga o procedimento de [consulta de passagens](satelites.md) para escolher uma antena e examinar os horários previstos.

| Situação exibida | Como proceder |
| --- | --- |
| **Já cadastrado** | Selecione **Ver** para abrir o satélite existente. |
| **Já reentrou na atmosfera** | O objeto não pode ser adicionado para rastreamento. |
| **Sem elementos orbitais** | Não há dados disponíveis para o cadastro. |
| Resultados limitados | Refine o nome ou use o número NORAD. |
| Falha na busca ou inclusão | Confira a mensagem e tente novamente quando a consulta ao provedor estiver disponível. |

## Habilitar, desabilitar ou excluir um satélite

**Objetivo:** controlar quais satélites podem ser selecionados em novos agendamentos.

1. Em **Satélites**, localize o satélite desejado. Para encontrar um satélite desabilitado, abra os filtros e selecione **Todas** em **Disponibilidade**.
2. Abra **Mais ações**, identificado pelo botão de três pontos do satélite.
3. Selecione **Desabilitar** para impedir sua seleção em novos agendamentos ou **Habilitar** para permiti-la novamente.
4. Confira a mensagem e a disponibilidade exibida no catálogo.

A alteração atualiza a disponibilidade para novos agendamentos. Como desabilitar preserva o cadastro e o histórico, consulte separadamente os rastreamentos já existentes.

Para remover um cadastro, use **Mais ações → Excluir**, confira o nome e confirme em **Excluir satélite**. Satélites com histórico de rastreamento não podem ser excluídos: use **Desabilitar** nesses casos.

## Consultar usuários

1. Abra **Usuários** no menu principal.
2. Use **Buscar** para localizar pelo nome ou e-mail.
3. Se necessário, filtre por **Perfil** e **Status**.
4. Use a paginação para consultar os demais resultados ou **Limpar filtros** para remover os filtros aplicados.

[![Lista administrativa de usuários com busca, perfis, status e ações](../assets/images/manual/usuarios.png)](../assets/images/manual/usuarios.png)

*O perfil determina as funções disponíveis; o status indica se a conta está ativa.*

| Perfil | Uso |
| --- | --- |
| **Operador** | Monitoramento, controle das antenas, consulta de satélites e rastreamentos. |
| **Administrador** | Operação e acesso às funções de cadastro, manutenção, gestão de usuários e auditoria. |

## Criar uma conta

**Objetivo:** permitir o acesso de uma nova pessoa ao sistema.

1. Em **Usuários**, selecione **Novo usuário**.
2. Preencha **Nome**, **E-mail** e **Senha**.
3. Selecione o **Perfil** apropriado: **Operador** ou **Administrador**.
4. Selecione **Criar**.
5. Confira a nova conta na lista. Ela é criada com status **Ativo**.

[![Formulário de criação de usuário com identificação, senha e perfil](../assets/images/manual/usuario-formulario.png)](../assets/images/manual/usuario-formulario.png)

*Na criação, a senha é obrigatória. Na edição, o formulário inclui o status da conta.*

Ao concluir o cadastro, o formulário fecha e a conta aparece na consulta. Se o e-mail já estiver em uso ou algum campo for inválido, corrija a informação indicada antes de enviar novamente.

## Editar ou desativar uma conta

**Objetivo:** atualizar identificação, permissões ou acesso de uma pessoa.

1. Localize a conta e selecione **Editar** ou clique no nome da pessoa.
2. Altere **Nome**, **E-mail**, **Perfil** ou **Status**, conforme necessário.
3. Para suspender o acesso preservando o cadastro, selecione **Inativo** em **Status**.
4. Selecione **Atualizar** e confira a lista.

Ao salvar, os dados e o status são atualizados. Se você desativar a conta, suas sessões de acesso serão encerradas. Para reativá-la, repita o procedimento selecionando **Ativo**.

O administrador não pode desativar a própria conta nem alterar o próprio perfil. O sistema também impede retirar o acesso administrativo do último administrador ativo.

O formulário de edição não altera senhas. A pessoa deve usar a [recuperação de senha](acesso.md) quando precisar redefini-la.

## Excluir uma conta

1. Localize a pessoa na lista e selecione **Excluir**.
2. Confira o nome na confirmação.
3. Confirme em **Excluir**.

Após a exclusão, a conta é removida e suas sessões são encerradas. Essa ação não oferece desfazer.

A própria conta não oferece essa ação. O sistema também protege o último administrador ativo e recusa a exclusão de usuários com vínculos históricos que precisam ser preservados. Nesses casos, use **Status → Inativo** para retirar o acesso.

As alterações de catálogo e contas podem ser conferidas em [Auditoria](auditoria.md).
