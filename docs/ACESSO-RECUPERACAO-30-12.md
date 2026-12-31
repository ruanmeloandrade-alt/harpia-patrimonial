# Acesso interno e recuperação de senha da Hárpia

## Incidente de 30 de dezembro de 2026

O CRM passou o destino `https://crm.harpiapatrimonial.com/nova-senha` para o Supabase. O evento de verificação subsequente incluiu o retorno para `localhost:3000`. A Railway não registrou acesso a `/nova-senha` no intervalo das 18h46 às 18h55 de Brasília. O código 303 de verificação não comprova que o formulário abriu ou que uma senha foi salva.

O Auth registrou dois envios de recuperação pelo domínio mail.app.supabase.io às 18h47. O segundo foi associado à conta afetada. Após a verificação às 18h48min09, quatro pedidos consecutivos receberam HTTP 429 com `over_email_send_rate_limit` às 18h49min05, 08, 18 e 40. O erro é de cota de envio do projeto. Não há comprovação de entrega na caixa do destinatário. Nenhum segredo de autenticação é necessário para essa análise.

## Ações concluídas

- CRM publicado na revisão `75c4f9559055b98b6f828487d6dc4e2ab51a5717` pelo deploy Railway `3874ee92-9d75-4e06-996d-cd9c831d46e0`. Estado SUCCESS, DNS propagado e certificado válido.
- O envio aguarda um minuto após um pedido e distingue a cota de e-mails do projeto das demais recusas. Para a cota de e-mails, o formulário orienta a conferir o último e-mail e adota um intervalo conservador de uma hora. O navegador compartilha apenas o instante de nova tentativa entre páginas e abas da mesma origem. Não existe disparo automático nem tentativa de ampliar a cota.
- O formulário de troca exige a confirmação de recuperação recebida pelo SDK Supabase e confere a identidade atual antes de chamar a atualização de senha.
- O banco restringe a autoria de tutoriais à designação privada de superadministrador vinculada à identidade ativa. O grupo Administrador mantém a operação do CRM e a leitura dos tutoriais. A concessão genérica de configuração não permite editar tutoriais.
- Foi conferida uma cópia restrita do estado de acesso dos quatro internos e dos vínculos de grupo antes da desativação. Dois perfis internos foram desativados. Os IDs e papéis foram preservados. O sistema filtra permissões de perfis inativos inclusive quando existe uma sessão antiga. A desativação do perfil não remove sessões do serviço Auth.
- Permanecem sete contas, três clientes ativos, dois internos ativos, dois perfis internos inativos, quatro vínculos de grupo, três imóveis, dois leads, cinco registros de histórico de CRM e 196 objetos de Storage.

## Verificações

Os 88 testes Node passaram. O ensaio PostgreSQL isolado confirmou acesso de leitura do administrador, edição de módulos e aulas pelo superadministrador, rejeição para perfis inativos e clientes, reversão da mudança de autoria e reaplicação. O teste HTTP interno conferiu 21 rotas, quatro redirecionamentos e duas APIs protegidas. Não foram solicitados e-mails, redefinidas senhas ou alteradas credenciais durante os testes.

## Correção pendente no Supabase Auth

**NÃO VERIFICADO** o painel de configuração de URLs e o estado do seletor de SMTP personalizado. O ambiente de navegação não autorizou a abertura do painel. O conector de projeto não expõe essa configuração.

1. Em [URL Configuration](https://supabase.com/dashboard/project/desxomqvtjaymwwxivwq/auth/url-configuration), revisar a URL principal de produção. Usar `https://crm.harpiapatrimonial.com` como destino principal e permitir os retornos exatos `https://crm.harpiapatrimonial.com/nova-senha` e `https://crm.harpiapatrimonial.com/cliente`. Preservar os retornos legítimos do portal do site, inclusive suas barras finais. Conferir o modelo de recuperação para que use o link oficial de confirmação do Auth.
2. Revisar o envio de e-mail de produção. Os eventos são compatíveis com o remetente integrado do Supabase. A cota integrada é compartilhada e não aumenta com a troca de plano. Um SMTP autorizado próprio pode ser usado no Free e depende das condições do fornecedor. Não foi contratado ou configurado nenhum serviço adicional.
3. Somente depois de corrigir o retorno, solicitar um único link em [Recuperar senha](https://crm.harpiapatrimonial.com/auth?mode=forgot). Confirmar que a página de destino é a do CRM e que o usuário consegue salvar sua nova senha e entrar em [Acesso da equipe](https://crm.harpiapatrimonial.com/auth). Esse ciclo real permanece **NÃO VERIFICADO**.

## Reversão

A origem anterior era `e67517373e4df5fd7d4f9fa77b93e331ebd97269` com deploy `4be31e6b-f4ed-45c7-805b-c38126f62f94`. O [SQL de reversão](../supabase/rollback/20261231004207_harpia_tutorial_access.sql) restaura a regra prévia de edição e conserva a proteção contra perfis inativos. Usá-lo ampliaria a edição para administradores com permissão de configuração. Não reativar usuários automaticamente.

Referências do Supabase sobre [redirecionamentos](https://supabase.com/docs/guides/auth/redirect-urls), [limites](https://supabase.com/docs/guides/auth/rate-limits) e [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
