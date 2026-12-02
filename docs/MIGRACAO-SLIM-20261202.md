# Substituição interna Harpia pela Slim Saúde — 02/12/2026

## Estado real

🟠 PARCIAL: levantamento remoto e backups de referências de código concluídos.
🔴 NÃO INICIADO: adaptação funcional, remoção do sistema antigo, novos builds, testes funcionais e publicação desta migração.

Nenhuma implementação de produto foi alterada. Nenhuma operação de banco foi executada. Backup de referências Git não equivale a backup de banco, Storage, usuários ou segredos.

## Decisão atual do usuário

Substituir integralmente a implementação das interfaces internas da Harpia pelo código funcional da Slim Saúde, sem reaproveitar dashboard, shell ou telas internas antigas. Preservar site público, área do cliente, dados, imóveis, clientes, usuários, históricos, infraestrutura e integrações próprias da Harpia. Adaptar as interfaces imobiliárias necessárias aos contratos existentes, sem copiar a UI antiga. Excluir agentes IA e funções específicas de saúde do novo produto. Não copiar dados, credenciais, contas, sessões ou WhatsApp da Slim. Manter cores e identidade Harpia em todas as páginas e corrigir aplicações de logos a partir dos originais disponíveis. A decisão anterior de brasão interno somente na sidebar permanece compatível.

Executar em nuvem, sem solicitar acesso ao disco do usuário e sem perturbar outras conversas ou abas. Não criar custos, serviços, planos ou recursos. Novas dependências de produção exigem autorização prévia. Não utilizar GitHub Actions. A decisão atual prevalece sobre referências históricas a agentes IA neste repositório.

## Referências de rollback criadas antes de remoções

| Referência | Commit |
| --- | --- |
| backup/harpia-main-before-slim-20261202 | 85cd0cbb499dd7a2a5ea935492b90ceb0278aa07 |
| backup/harpia-published-before-slim-20261202 | 12a303d89c844ccbcd1b007943681d1cd9d6b8fe |
| Branch de trabalho migration/harpia-slim-20261202 | criada a partir de 85cd0cbb499dd7a2a5ea935492b90ceb0278aa07 |

A segunda referência preserva a árvore gh-pages observada, não comprova identidade byte a byte com o domínio atualmente servido. O repositório registra divergências entre main e bundles publicados, que precisam ser reconciliadas antes da remoção.

Rollback de código: restaurar via branch isolada e revisão a árvore do backup correspondente; reverter apenas commits desta migração, preservando alterações concorrentes posteriores; publicar pelo caminho de hospedagem confirmado. Não executar force push. Não restaurar dados a partir de Git. Nenhum ensaio real de rollback foi executado.

## Infraestrutura identificada em leitura

- Harpia Railway: projeto df093420-1742-4671-8240-a783e5b1a479, ambiente 688dbea3-af0d-48f6-ab97-1d96708cebb7, serviço 7ec81ff3-d204-4b25-8976-63956d8e78d2.
- Source configurado: work/f08-whatsapp-web-20260923. Último deployment listado: d9f9d199-cb83-4c19-acbc-080fa5672689, SUCCESS, 24/09/2026. Não assumir que esse serviço hospeda o frontend público; pode ser transporte.
- Slim web Railway: projeto ae81dbf0-2b77-4729-9055-c25ec98d6117, ambiente f9d4ca40-bba7-4409-822e-d5de5ad62dbe, serviço 9f4b1d9b-ee8a-4048-b5f2-99087988deb5.
- Slim web source: migrate/saude-slim-owner-20261030. Branch head observado: a7f41f0687a828d492314285f0cdf68d191a084d. Deployment listado: 4ac33cf7-49c0-4a56-8398-3cb6cb322eaf, SUCCESS, 25/11/2026. Ainda não foi comprovado qual commit exato gerou esse deployment.
- Slim main observado: 2110436147db0c333599cf3ed3ad4fd2be1f1133. Seu manifesto possui TanStack Start e várias dependências; não assumir que equivale à versão Slim publicada.
- Nenhuma configuração, domínio, serviço, variável, segredo ou integração foi modificada.

## Bloqueios observados

1. A tentativa de iniciar trabalho no ambiente de nuvem existente retornou literalmente: "Agent usage limit reached. Update your limit in usage settings." Nenhuma tarefa de implementação foi iniciada. O limite não foi aumentado, respeitando a exigência de nenhum novo custo.
2. O histórico ChatGPT 6b105b08-712c-83ea-9420-5efe1b729c63 trouxe apenas a referência ao anexo Texto colado.txt, sem seu conteúdo. Não houve leitura desse arquivo; não afirmar aderência integral ao briefing ausente.
3. As aberturas de https://harpiapatrimonial.com e https://slimesaude.com na ferramenta de consulta falharam com erro interno. Isso não prova indisponibilidade dos sites.

## Critérios obrigatórios antes da troca publicada

1. Disponibilizar o briefing em um canal de nuvem acessível e confirmar o caminho real de publicação.
2. Confirmar o commit Slim efetivamente publicado; auditar sua árvore de imports e contratos, sem extrair segredos ou dados operacionais.
3. Verificar backup/restauração de banco e arquivos Harpia antes de qualquer mutação de dados; inventariar entidades e contagens sem expor dados pessoais.
4. Preservar contratos de auth/RBAC, catálogo, favoritos, conversões públicas, CRM, Inbox, histórico e integrações Harpia; manter publicação imobiliária explícita.
5. Adaptar o código funcional Slim em commits revisáveis; listar dependências novas para autorização antes de adicioná-las. Não apresentar reconstrução visual como cópia funcional.
6. Manter no ar o sistema anterior até os módulos substitutos passarem nos testes essenciais. Remover código antigo da versão final somente após backup e substitutos verificáveis.
7. Executar instalação reprodutível, typecheck, build, regressões públicas e testes internos autenticados, persistência após refresh, permissões, upload e operações imobiliárias. Testar rollback sem disparar mensagens a terceiros.
8. Conferir logos originais no login/sidebar e demais superfícies autorizadas, temas claro/escuro e responsividade.
9. Publicar no destino confirmado sem novos custos; verificar a identidade do commit/artefato servido, site público e rotas autenticadas separadamente.

## Testes desta etapa

- Consultas reais GitHub: acesso de leitura/escrita aos dois repositórios confirmado; metadados de main, gh-pages e branches lidos.
- Consultas reais Railway: serviços, branches configuradas e deployments listados; nenhuma alteração.
- Referências remotas de backup criadas; confirmação por leitura deve acompanhar o handoff.
- Build, typecheck, lint, E2E, CRUD, login, mensagens, upload, comparação visual e rollback executável: NÃO VERIFICADOS.
- Publicação desta migração: NÃO REALIZADA.

## Arquivos alterados

Somente este registro: docs/MIGRACAO-SLIM-20261202.md, na branch migration/harpia-slim-20261202. Nenhum arquivo de implementação alterado.
