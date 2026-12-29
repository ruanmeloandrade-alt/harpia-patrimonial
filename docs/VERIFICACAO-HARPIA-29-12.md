# Hárpia Patrimonial · verificação em 29/12/2026

**Publicada com aceite pendente.** O endereço da equipe é [Acessar a Hárpia](https://harpia-crm-production.up.railway.app/auth). A entrada de clientes fica em [Entrar](https://harpia-crm-production.up.railway.app/entrar) e o formulário comum em [Criar conta](https://harpia-crm-production.up.railway.app/cadastro).

## Versões verificadas

| Serviço | Revisão e publicação | Conferência |
|---|---|---|
| CRM | [e0e684e](https://github.com/ruanmeloandrade-alt/harpia-patrimonial/commit/e0e684ed98da783423e978f6dc39a835c745af07) · 3186a476-5d84-409d-a840-ee42e2456ed9 | SUCCESS, porta 3000 e processo iniciado. A Railway informa que é possível reverter. |
| Conector | [71d35dc](https://github.com/ruanmeloandrade-alt/harpia-patrimonial/commit/71d35dcb4e5cd05dbe099f4c7b19375821c48879) · 040ca1f4-51a3-417a-a167-6343a6414a46 | SUCCESS, porta 8080, processo iniciado e reversão disponível. Nenhuma sessão conectada. |
| Supabase | Projeto Hárpia desxomqvtjaymwwxivwq | whatsapp-transport v12 e f05-runtime-worker v11 ativos. Código relido e comparado com o publicado. |
| Banco | 20261229103217 e 20261229104337 | Histórico de grupos, reações e correção dos destinatários dos avisos. As três tabelas novas têm segurança por linha, sem acesso anônimo e sem escrita direta pelo navegador. |

O repositório contém o mesmo SQL do ensaio com o identificador atribuído pelo Supabase. A revisão publicada e a revisão que registra este relatório têm os mesmos arquivos de aplicação. O site institucional e o atalho anterior foram preservados. A publicação não fez transferências, pareamento nem disparos, e não alterou senhas.

## Conferências realizadas

| Área | Resultado | Limite observado |
|---|---|---|
| Inbox | Grupos separados por origem, consulta do histórico sincronizado, pesquisa por nome, paginação, envio de texto por ação do operador e reações por participante. | A sincronização depende dos eventos realmente fornecidos ao canal. Os anexos de grupo são identificados por tipo e legenda. O binário permanece no WhatsApp. |
| Reações | Adicionar, substituir e remover em grupo ou conversa individual, com destino resolvido no servidor e sem repetição automática após resposta incerta. | Os testes não acionaram o WhatsApp. |
| Salesbot | O bloco de reação seleciona a última mensagem recebida e confirmada do cliente em conversa vinculada. Canal inativo ou conversa ambígua interrompe a ação. | Eventos de abertura e conclusão de mídia no aparelho do cliente seguem sem confirmação do provedor. |
| Avisos | A função privada verifica permissões e preferências do destinatário. Perfis de cliente, inativos e recusas explícitas foram excluídos no ensaio. As preferências podem ser lidas simultaneamente sem criar registros concorrentes. | O recebimento no navegador de produção depende da sessão e das permissões do navegador. |
| Preservação | 7 usuários, 7 identidades, 7 perfis, 196 objetos, 6 buckets e 3 imóveis com 48 imagens. Sem mensagens ou reações de grupo inseridas pelo ensaio. | A conferência é agregada. Nenhum dado individual consta neste relatório. |

## Evidências reproduzíveis

- O [mapa de rotas e ações](./MAPA-ROTAS-E-ACOES.md) separa referências de código das verificações funcionais. Permanecem pontos de comparação visual com a sessão de referência.
- O build do conector executou 8 testes de comportamento e 14 verificações em PostgreSQL temporário.
- O build do CRM executou 43 testes unitários, 31 verificações dos executores, 17 do transporte, 6 cenários de reação no Salesbot, 11 verificações de componentes renderizados e 8 verificações dos destinatários no PostgreSQL temporário.
- O servidor isolado devolveu a aplicação em 21 rotas, fez 4 redirecionamentos esperados, recusou 2 APIs sem sessão e serviu os mesmos arquivos JavaScript e CSS do pacote. Os ensaios estão em [scripts](../scripts/).
- O navegador em nuvem recusou o acesso às duas origens e o computador BARONE ficou offline. A validação autenticada das telas, a conta real pelo fluxo comum e as capturas da versão publicada continuam pendentes. A conclusão de uma compilação não comprova essas etapas.

## Reversão

O CRM anterior à correção dos avisos é d1606d4, publicação f6e581b4-7237-4e39-b5ac-472d23119f1e. Antes dos grupos e reações, o CRM era 03350b5, publicação 68d761b3-1f20-4727-89d5-261884722200. O conector anterior era 32c7e8c, publicação 3977fb32-4662-402a-9233-83db4b07d243. Essa implementação antiga tentava retomar sessões ao iniciar. Não a reiniciar sem antes controlar a retomada e verificar as filas.

A [definição anterior da função de avisos](../supabase/rollback/20261229104337_harpia_notification_recipients.sql) foi conferida antes da alteração e restaurada no ensaio. Para uma reversão anterior aos grupos, usar a função de transporte v11 e o executor v10, sem excluir tabelas de mensagens ou alterar as configurações de autenticação. Conferir filas e sessões antes de reativar qualquer processamento.

## Complemento da conferência de acesso em nuvem

🟠 **Parcial.** Os dois serviços continuavam com implantação bem-sucedida e reversão disponível na consulta de 29/12. Nenhuma alteração de conta ou senha foi executada.

O navegador em nuvem bloqueou a abertura de `/auth` antes de iniciar uma solicitação de login. A mensagem de origem foi “A saved permission or managed policy denies access.” O controle de acesso à origem precisa permitir o domínio exato `harpia-crm-production.up.railway.app`. O resultado não permite avaliar a senha ou a disponibilidade externa do formulário.

A conferência administrativa no projeto identificou um perfil interno ativo correspondente ao endereço autorizado, com e-mail confirmado, entrada anterior e permissões dos módulos. A base tinha três clientes ativos, nenhum vínculo desses clientes a grupos e nenhuma concessão direta. O gatilho de criação de perfil estava habilitado e classificava a nova conta como cliente.

### Testes controlados do código e limites

Foram lidos os sete arquivos da revisão publicada que implementam os formulários, o provedor de autenticação, as regras de perfil e as rotas. Um ensaio temporário em memória executou os manipuladores dos formulários e os controles de navegação com respostas sintéticas do provedor, sem tráfego externo. As 18 verificações passaram.

| Grupo | Cenários com resultado esperado |
|---|---|
| Equipe e visitante | 6 · Redirecionamento de visitante, recusa de entrada, retorno à rota de origem, restrição de módulo, separação da área do cliente e saída local |
| Cadastro | 7 · Três entradas inválidas, duplicidade, falha do provedor, confirmação pendente e criação com sessão |
| Separação de perfis | 5 · Restrições de cliente, reentrada, inatividade, resposta de perfil recebida fora de ordem e encerramento da sessão |

**NÃO VERIFICADO em produção** — login com a conta autorizada, criação pelo formulário comum, confirmação de e-mail, reentrada, restrições efetivas na área administrativa e capturas das telas autenticadas. A comparação integral com a referência e os testes com o provedor de WhatsApp permanecem pendentes. Nenhuma conta foi criada pelo administrador ou por um atalho.
