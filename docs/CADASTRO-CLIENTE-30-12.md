# Cadastro de clientes da Hárpia em 30/12/2026

O CRM está publicado na revisão `e67517373e4df5fd7d4f9fa77b93e331ebd97269` em produção, no serviço `harpia-crm` da Railway. O deploy `4be31e6b-f4ed-45c7-805b-c38126f62f94` terminou em SUCCESS. A origem permanece fixada nessa revisão. DNS propagado e certificado válido em crm.harpiapatrimonial.com.

## Fluxo vigente

1. [Cadastro](https://crm.harpiapatrimonial.com/cadastro) solicita nome, e-mail, WhatsApp e senha pelo Supabase Auth. Uma sessão já aberta impede iniciar outro cadastro nesse formulário. O gatilho de perfil original continua criando o perfil de cliente, com chave primária igual à identidade Auth.
2. A migração `20261230174147_harpia_client_signup` agenda somente perfis novos de cliente que informaram WhatsApp. A tabela privada de controle não recebe dados retroativos. A página de confirmação orienta o cliente a usar o e-mail. O formulário não envia o contato ao CRM antes do acesso.
3. A função `client-area-data` v4 autentica a sessão e exige perfil ativo de cliente. Ela também atende ao portal do site. A rotina SQL aceita chamadas do serviço e consulta o e-mail confirmado, o nome e o telefone no banco da própria Hárpia. O marcador do formulário serve somente para decidir quando exibir o aviso da interface.
4. O PostgreSQL bloqueia a linha da identidade durante a transação. A criação do lead, histórico, estado do CRM e registro de conclusão têm uma única confirmação. Uma nova tentativa da mesma identidade reutiliza o vínculo. Duas pessoas com telefone compartilhado mantêm atendimentos separados. A rotina não assume titularidade por coincidência de telefone.
5. A função `public-lead-ingest` v6 recusa o evento reservado de cadastro enviado por formulários antigos. As demais conversões públicas mantêm sua rotina. O novo fluxo não faz disparos de WhatsApp.
6. Uma falha exibe orientação para tentar sincronizar de novo, sem novo cadastro. Uma sessão com perfil de equipe, inativo ou divergente não pode vincular atendimento de cliente.

## Verificação

- 83 testes Node aprovados, zero falhas. O formulário e as proteções de rota foram renderizados com React em um ambiente isolado.
- Teste em PostgreSQL isolado com os gatilhos e a função de ingestão do projeto, os dois manipuladores HTTP e identidades fictícias. Inclui cadastro pendente, confirmação e login, rejeição de sessões indevidas, repetição após falha induzida, vínculo e histórico, isolamento entre pessoas com telefone compartilhado, reversão e reaplicação. A emissão e a entrega do e-mail pelo provedor não fazem parte do ensaio.
- Verificação de tipos e build concluídos. O ensaio HTTP interno da imagem conferiu 21 rotas, 4 redirecionamentos e 2 APIs protegidas.
- Conferência agregada de produção antes e após a publicação. São 7 usuários com 7 perfis, 3 imóveis, 196 objetos de Storage e 2 leads. Após a ativação havia zero registros na fila de cadastro. Não houve criação de conta em produção nesta rodada.
- Conferência de permissões no Supabase. RLS ativa na tabela privada. Os papéis de anônimo e autenticado não podem executar a rotina de serviço. A verificação JWT de cada função permaneceu como estava.

## Verificação pendente

**NÃO VERIFICADO** em produção o ciclo de uma nova conta pelo formulário, incluindo recebimento do e-mail, abertura do link e login no navegador. Em perfil isolado, usar e-mail e WhatsApp próprios autorizados. Abrir a confirmação no mesmo perfil isolado, confirmar o atendimento em /cliente, repetir o login, conferir um único lead para a identidade e a recusa de /dashboard. Manter a sessão da equipe em outro perfil.

## Reversão

A revisão anterior da aplicação é `fab01b25e1493a33e24878bc659d64412738cac5`, deploy `3756b211-e619-4928-98e0-042b5d347911`. Em caso de reversão, restaurar a revisão na origem fixada da Railway. A cópia dos dois arquivos Edge anteriores está no commit `4b71e7dd7a700ae8dcd3979de1b8d22a3a0afe7a`. Manter as políticas JWT originais de cada função. Para uma reversão completa, restaurar os manipuladores antes de aplicar [o SQL de reversão](../supabase/rollback/20261230174147_harpia_client_signup.sql). Esse script conserva perfis, contatos, histórico e registros de conclusão. Reverter a versão inteira reintroduz o comportamento anterior do cadastro e exige suspender novas inscrições durante a intervenção.
