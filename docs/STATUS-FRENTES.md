# Hárpia Patrimonial — Status das 5 Frentes

Atualização: 17/09/2026

## Frente01 — Núcleo/Auth/Usuários/Permissões + integração global

- Branch: `frente-01`
- Status individual: **FINALIZADA NO ESCOPO DA FRENTE01**.
- Auth/RBAC, usuários, grupos, permissões, sessão, shell e runtime global entregues.
- QA backend real executado anteriormente com usuários temporários e limpeza ao final.
- Security Advisor sem lints na última verificação registrada.

## Frente02 — Site público/Área do cliente

- Branch: `frente-02`
- Status individual: **FINALIZADA NO ESCOPO DA FRENTE02**.
- Site público, catálogo público, área do cliente, favoritos, captação e conversão entregues.
- **Sincronização funcional com a base final: CONCLUÍDA.**

## Frente03 — Catálogo interno/Dashboard

- Branch: `frente-03`
- Status individual: **FINALIZADA NO ESCOPO DA FRENTE03**.
- Catálogo, publicação, Dashboard, Storage, RLS/RBAC e Realtime entregues e validados no backend real.
- Código funcional necessário ao produto integrado já presente na base consolidada.
- Handoff final registrado em `docs/frentes/FRENTE-03-HANDOFF.md`.

## Frente04 — CRM/Inbox

- Branch: `frente-04`
- Status individual: **FINALIZADA NO ESCOPO DA FRENTE04**.
- CRM/Kanban/Lead 360, Inbox, RBAC, persistência multiusuário, Realtime e contratos F05 concluídos.
- **Sincronização funcional com a base final: CONCLUÍDA.**
- Commit de integração: `b97e99d381e4e3fee1acfde5984127dc6055a4ed`.

## Frente05 — SalesBot/Automatize/IA/Integrações

- Branch: `frente-05`
- Status individual: **FINALIZADA NO ESCOPO DA FRENTE05 E INTEGRADA ESTRUTURALMENTE**.
- PR #3 mergeado para conectar `automation-event-worker` ao runtime F05.
- PR #4 mergeado para reconciliar os módulos finais da F05.
- `automation-event-worker` v4 ACTIVE no Supabase.
- `f05-runtime-worker` e `f05-delay-worker` ativos.
- Scheduler durável ativo.

---

# Base final integrada

- [x] Frente01 concluída.
- [x] Frente02 concluída.
- [x] Frente03 concluída.
- [x] Frente04 concluída.
- [x] Frente05 concluída.
- [x] Frentes reconciliadas funcionalmente na base consolidada.
- [x] PR #5 `frente-01 → main` mergeada em 17/09/2026.
- [x] Commit de integração na `main`: `a5b522aac5b1514e396c2d5ca69a49589df08463`.
- [x] `main` definida como fonte de verdade.

As branches `frente-01` a `frente-05` permanecem como histórico. Não fazer merge forçado das branches históricas divergidas.

## QA final integrado — 17/09/2026

🟢 **QA ESTRUTURAL/INTEGRAÇÃO ENCERRADA. PROJETO LIBERADO PARA A PRÓXIMA FASE.**

Detalhamento principal: `docs/QA-FINAL-2026-09-17.md`.
Segunda passada funcional: `docs/QA-FINAL-PASSADA-2-2026-09-17.md`.

### Validado

- [x] Supabase `ACTIVE_HEALTHY`.
- [x] Security Advisor com `0` lints.
- [x] Performance Advisor sem erro bloqueante.
- [x] RBAC/RLS admin/viewer/cliente em teste transacional real.
- [x] autoalteração de segurança bloqueada.
- [x] catálogo: transições, publicação hierárquica e integridade empreendimento/unidade.
- [x] `public-lead-ingest` real: HTTP 201, CRM + outbox, sem envio automático.
- [x] criação de conta de cliente conectada ao CRM via camada de composição; contrato real do Edge/CRM validado.
- [x] ações CRM: etapa, tag, campo e tarefa.
- [x] grafo SalesBot: válido aceito e ciclo rejeitado.
- [x] E2E server-side `CRM → Automatize → SalesBot → runtime F05` concluído.
- [x] delay durável retomado e concluído.
- [x] bloco `message` sem canal real fica `not_configured/paused`, sem falso envio.
- [x] scheduler, Vault/token, Edge Functions, Storage policies e Realtime estrutural conferidos.
- [x] contato público ligado a `organization_settings` sem valor inventado durante a QA.
- [x] limpeza final sem dados temporários de QA.
- [x] base consolidada promovida para `main` via PR #5.
- [x] requisito exclusivo de Node 24 removido; `package.json` aceita `Node >=22.12 <25`.

### Itens NÃO VERIFICADOS que não bloqueiam a próxima fase

- [ ] instalação limpa/reprodutível e `package-lock.json` versionado;
- [ ] `npm run typecheck` e `npm run build` no checkout completo da `main`;
- [ ] E2E autenticado admin/viewer/cliente em navegador;
- [ ] navegação visual desktop/mobile;
- [ ] formulário completo de cadastro em navegador;
- [ ] catálogo interno → publicação → site público pela UI;
- [ ] upload real de mídia pela UI;
- [ ] Realtime observado em duas sessões simultâneas;
- [ ] sessão/reload/fechar-reabrir navegador;
- [ ] e-mail/recovery/redirects finais;
- [ ] console do navegador sem erros relevantes;
- [ ] validação visual final do usuário.

Esses itens migram para a fase funcional/visual, integração externa e publicação. Devem ser verificados junto das correções reais e não como uma auditoria isolada que paralise o projeto.

---

## Avanços da fase funcional / integração — 17/09/2026

- [x] Dados públicos reais da empresa configurados no Supabase: WhatsApp/telefone, e-mail e Rio de Janeiro/RJ.
- [x] Número público armazenado em formato internacional para compatibilidade com `wa.me`.
- [x] `public-organization-contact` já lê o telefone real de `organization_settings`.
- [x] Pipeline público mantém a ordem correta: captura o lead no CRM e depois continua para WhatsApp com contexto.
- [x] CTA `Ser Atendido Agora!` incluído também no menu mobile usando o mesmo fluxo real de captura.
- [x] Configurações internas deixam explícito qual telefone alimenta os CTAs públicos.
- [x] Interface passou a distinguir `WhatsApp público` de `WhatsApp API`.
- [x] Navegação da área interna passou a ser recolhível em tablet/mobile, evitando empurrar os módulos para baixo da sidebar completa.
- [x] Busca principal da home agora contempla finalidade, cidade, localização, lançamento, faixa de preço e estilo de vida com opções derivadas do catálogo real.
- [x] Login/cadastro público preservam a rota de origem; usuário que autentica a partir de um imóvel volta ao contexto original em vez de cair obrigatoriamente em `/cliente`.
- [x] Retorno pós-auth é restrito a caminhos internos do próprio site e bloqueia destino externo/área interna indevida.

**WhatsApp público/click-to-chat está configurado. WhatsApp API para Inbox/envios/automações e Meta continuam como integrações externas da fase final e não são tratados como conectados.**

---

# Próxima fase

A partir daqui o trabalho deve priorizar:

1. front-end e posicionamento de botões;
2. fluxos reais de uso;
3. dados reais;
4. integrações reais;
5. validação visual/E2E durante as correções;
6. preparação de publicação.

# Critério de status

- NÃO INICIADA: nenhuma implementação relevante começou.
- EM ANDAMENTO: há trabalho ativo.
- BLOQUEADA: depende de decisão ou recurso externo indispensável.
- PRONTA PARA INTEGRAÇÃO: escopo local pronto para composição.
- INTEGRADA ESTRUTURALMENTE: módulos encaixados sem afirmar testes ainda não executados.
- FINALIZADA NO ESCOPO: implementação e QA executáveis da frente concluídos.
- LIBERADA PARA PRÓXIMA FASE: QA estrutural suficiente para avançar, mantendo explicitamente como `NÃO VERIFICADO` o que só pode ser confirmado no fluxo visual/integrado final.


---

## Central de Configurações — 24/09/2026

🟢 **IMPLEMENTADA, INTEGRADA E PUBLICADA VISUALMENTE**

Implementado e mergeado na `main` pela PR #11. A versão visual correspondente também foi publicada na `gh-pages`:

- central única de Configurações;
- Geral completo;
- Preferências com tema, idioma, moeda, fuso, data/hora, cor e modo compacto;
- Usuários + funções + grupos + permissões no mesmo fluxo;
- definição de acessos já no cadastro de usuário;
- Integrações com WhatsApp, IA e catálogo de integrações de segunda fase;
- CRM e atendimento;
- Automações;
- Notificações;
- Segurança;
- Dados e privacidade;
- Marketing como segunda fase;
- Sistema;
- persistência em `organization_settings.preferences`;
- aplicação global de tema e modo compacto;
- smoke transacional do JSON de preferências executado com rollback, sem alterar dados reais.

Validação concluída nesta entrega:

- [x] branch reconciliada com alterações concorrentes de Produtos/CRM;
- [x] PR #11 mergeada na `main`;
- [x] persistência JSON validada no Supabase com rollback;
- [x] página estática publicada contém todas as áreas de Configurações;
- [x] JavaScript da página publicada validado sintaticamente;
- [x] usuário fictício removido da área publicada;
- [x] navegação separada de Usuários/Permissões/Integrações removida da apresentação.

Continua marcado como NÃO VERIFICADO:

- `npm run typecheck`;
- `npm run build`;
- navegação autenticada completa em navegador;
- validação visual final desktop/mobile.

O shell disponível não possui checkout do repositório e não resolve GitHub/registry npm, impedindo build local neste ambiente.


---

## Ajustes de Configurações por usuário — 24/09/2026

🟢 **INTEGRADO NA MAIN E PUBLICADO VISUALMENTE**

- PR #15 mergeada na `main`.
- Tema e modo compacto agora são preferências individuais por funcionário.
- Moeda, fuso, idioma e formatos continuam globais.
- `user_preferences` criado com RLS por usuário.
- Horário de atendimento configurável por dia da semana.
- Aba Automações removida de Configurações.
- `user_notifications` criado com RLS e Realtime.
- Notificações conectadas a novo lead, nova mensagem inbound, falha de automação e falha de integração.
- Front interno possui sino, popup, som e opção de notificação do navegador.
- `admin-user` v3 ACTIVE com criação de conta + grupos + overrides em uma única operação e rollback de falha.
- `ai-credential-vault` v3 ACTIVE com identificação de OpenAI, Anthropic/Claude e Google Gemini e listagem de modelos do provedor.
- Campo manual de modelo e observações removidos da configuração de IA.
- Security Advisor: 0 lints.
- Ambiente publicado usa Auth real no login.
- Setup único da primeira conta Administrador publicado e protegido por token + condição de banco vazio.
- JavaScript de `login/index.html`, `setup-admin/index.html` e `interno/index.html` validado sintaticamente.

### Limitações de validação

- Ainda não foi executado `npm run typecheck` ou `npm run build` em checkout local completo.
- Não foi criado usuário fictício para QA. O Auth permanece vazio até a ativação da primeira conta real.
- O fluxo de notificação está estruturalmente conectado e publicado, mas entrega a um usuário real só poderá ser observada depois da primeira conta interna existir.
- A inspeção real de uma chave de IA depende de uma chave fornecida pela operação; nenhuma chave foi inventada para QA.


## Continuidade Agentes IA: Cérebro, upload autenticado e feedback visual, 24/09/2026

🟠 **IMPLEMENTAÇÃO CONCLUÍDA, AGUARDANDO QA AUTENTICADO EM NAVEGADOR**

- Cérebro integrado à base React oficial em `src/features/ai-agents/**`.
- Contexto geral e fontes adicionais passam a usar `ai_brain_config` e `ai_brain_sources`.
- Upload aceita TXT, PDF, JPG, PNG e WEBP, com limite de 10 MB.
- PDF e imagem são enviados ao bucket privado `ai-brain` usando a sessão autenticada do usuário.
- PDF e imagem chamam `ai-brain-process-source`, que permanece protegido por JWT e permissão `ai.manage`.
- Runtime dos agentes inclui automaticamente o contexto do Cérebro e fontes processadas.
- Agentes usam automaticamente uma configuração de IA pronta em Integrações, sem exigir seleção de provedor em cada agente.
- Página publicada em `gh-pages/interno/index.html` deixou de usar token fixo para o Cérebro e passou a usar a sessão interna real, RLS, Storage privado e Edge Function autenticada.
- `ai-brain-static-bridge` foi desativada no Supabase, versão 2, `verify_jwt=true`, retornando HTTP 410 para chamadas antigas.
- Estrutura do Cérebro, RLS e Storage foi versionada em `supabase/schema/ai_brain.sql`.
- `ai-brain-process-source` e a ponte desativada foram versionadas em `supabase/functions/**`.
- Botões da base React receberam resposta visual mínima ao clique, foco visível, estado ocupado e estado de sucesso.
- A tela de Cérebro possui estados reais de `Salvando...`, `Salvo ✓`, envio, registro, processamento e conclusão.
- O CSS global foi reconciliado com o hotfix `cf84513b0e75ae1ca7211b8aeb0c0cb897672c7e`, preservando as mudanças concorrentes de preferências e tema.

### Validação executada

- [x] JavaScript da página publicada validado sintaticamente.
- [x] Página publicada sem referência a `AI_BRIDGE_TOKEN` ou `ai-brain-static-bridge`.
- [x] Fluxo publicado contém chamada autenticada ao `ai-brain-process-source`.
- [x] Feedback visual global dos botões confirmado na página publicada.
- [x] Bucket `ai-brain` confirmado privado, 10 MB e MIME types restritos.
- [x] RLS de `ai_brain_config`, `ai_brain_sources` e `storage.objects` conferida.
- [x] `ai-brain-process-source` ACTIVE com `verify_jwt=true`.
- [x] `ai-brain-static-bridge` ACTIVE v2 somente como endpoint desativado, com `verify_jwt=true`.

### Ainda não verificado

- [ ] Upload real de PDF e imagem pela UI com uma conta interna real.
- [ ] Extração completa observada pelo navegador até o status `ready`.
- [ ] `npm run typecheck` e `npm run build` em checkout completo.
- [ ] QA visual final desktop/mobile da base React compilada.

Motivo dos itens não verificados: este ambiente não possui checkout completo do repositório e não resolve GitHub/registry via shell. Não foi criada conta fictícia para contornar autenticação.


## Cadastro público de imóvel conforme PDF, 17/10/2026

Implementação da jornada de **Anuncie seu imóvel** sincronizada em `public/vender/index.html`, com `/alugar/` como endereço de compatibilidade. A navegação React abre o documento `/vender/`, incluindo os caminhos programáticos e a recuperação das rotas antigas. A referência do PDF substitui o formulário anterior e seu redirecionamento para WhatsApp; a confirmação depende da persistência real do lead.

Validações executadas neste checkout:

- `npm run typecheck`: aprovado.
- `npm run build`: aprovado, 220 módulos processados. Permanece o aviso de chunk principal acima de 500 kB.
- `git diff --check`: aprovado.
- HTML de cadastro copiado da página publicada em preparação, preservando `ownerName` com `maxlength="180"`.

O checkout não contém lockfile. As dependências fixadas em `package.json` foram instaladas sem criar lockfile ou alterar o manifesto.

**🟢 Publicado e integrado:** ícones originais no rodapé e cadastro em `/vender/`, com persistência no CRM e apresentação dos dados nas observações da ficha. A página pública foi percorrida no navegador em desktop. Validações, commits, limites de QA e instruções para evitar regressão estão em `docs/HANDOFF-CADASTRO-IMOVEL-20261017.md`.

**🟠 Verificações restantes:** inspeção visual em navegador móvel e envio de um cadastro real do proprietário. Não foram criados atendimentos fictícios persistentes nem disparadas comunicações de teste.

## Legibilidade dos estados vazios do Inbox e Agentes IA, 17/10/2026

**Registro histórico: o escopo abaixo foi substituído pela decisão de
18/10/2026, de manter o brasão somente no menu lateral de toda a área interna.**

Removidas as imagens decorativas de fundo que cobriam o texto do estado vazio
de conversas e os dois quadros “Nenhum agente criado” e “Crie ou selecione um
agente”. A regra abrange os temas claro e escuro e os dois bundles publicados.
O escopo é apenas esses estados vazios; os componentes de marca e suas imagens
de navegação/cabeçalhos não fazem parte dos seletores alterados.

Publicação: `8408cc869b6354a75fec43a5fd8dfcc7d63b7bb2` em `gh-pages`.
O arquivo `assets/empty-state-logo-cleanup-20261018.css` é carregado por último
nos pontos de entrada do aplicativo. A correção equivalente está em
`src/styles.css` para futuras compilações. Conferidos os seletores nos bundles,
a regra do tema escuro e a ordem dos estilos. A revisão se baseou nas capturas
do usuário e no código; não constitui uma captura autenticada depois do ajuste.

## Brasão somente no menu lateral interno, 18/10/2026

**🟢 Correção publicada e entrega dos arquivos verificada.** A decisão expressa
do usuário abrange todos os módulos internos. O único ponto decorativo da marca
é o menu lateral esquerdo, incluindo sua variante recolhida.

- Removidos os brasões dos nove tipos de cabeçalho usados por Dashboard, CRM,
  Inbox, catálogo, Calendário, Configurações, Marketing, módulos de automação/IA
  e construtor SalesBot.
- Removidas as imagens de fundo de estados vazios do Dashboard, Inbox e módulos
  F05/Marketing. A arte decorativa do Dashboard deixa de ocupar espaço.
- As regras são restritas a `.internal-main`, irmão da sidebar, e prevalecem
  nas variantes claras, escuras e móveis do CSS editorial.
- Retirada a coluna reservada ao brasão de Dashboard, CRM, Inbox e SalesBot.
  Dashboard e CRM mantêm as larguras mínimas anteriores dos títulos no desktop;
  abaixo de 1180 px, títulos e ações usam a largura total. Inbox mantém título
  e contador em duas colunas, inclusive abaixo de 520 px.
- O arquivo `assets/internal-branding-sidebar-only-20261018.css` substitui o
  link da correção estreita nos 21 pontos de entrada do aplicativo, incluindo
  o fallback `404.html`. O endereço antigo importa a regra abrangente para
  compatibilidade com documentos em cache.
- A mesma correção está em `public/assets/` e `src/styles.css`. A regra
  permanente está em `AGENTS.md` e `docs/CONVERSA-E-DECISOES.md`, seção 29.

Publicação em `gh-pages`: `9feea176f71712c533fdd344bebb869571f93943`.
Integração de estilos compartilhados das frentes 01/03/04/05 autorizada pela
solicitação de limpeza de toda a área interna. Não há mudança de contrato.

Validações: sintaxe CSS; revisão dos dois bundles publicados e de todos os
seletores de inserção da marca; ordem dos estilos; diff com os finais CRLF dos
HTML preservados; HTTP 200 e conteúdo idêntico ao publicado para o novo CSS
e todos os 21 pontos de entrada no domínio oficial, incluindo as 15 rotas
internas e `404.html`.

**🟠 NÃO VERIFICADO:** inspeção visual posterior em sessão interna autenticada.
A verificação acima é de código e arquivos entregues pelo domínio; não é uma
captura de cada módulo autenticado. Build/TypeScript não foram repetidos nesta
correção de CSS. Os dois bundles existentes continuam sendo usados.


## Revisão cruzada Saúde Slim / Converte Call — 24/10/2026

🟢 Correções implementadas e verificadas em branch isolada: campos persistentes, saídas OU, grafo no servidor/scheduler, pausas e temporizadores, exclusão confirmada, filtros/idempotência de aplicar existentes, horário personalizado e edição de fontes.

- Fonte: fix/harpia-cross-system-qa-20261024, baseada em main 6cf4dc6.
- 108 verificações automatizadas; typecheck/build; campos e fonte do Cérebro validados sob RLS com rollback.
- Backend publicado: runtime v8, delay v3, eventos v12, aplicar existentes v2; quatro funções ACTIVE com código relido.
- Integração F01/F04/F05 necessária para preservar edição de CRM/Inbox durante atualizações F05; sem alteração visual global ou mudança de contrato público.
- Interface preserva os bundles da gh-pages, que contêm funções mais recentes que main. Publicação estática confirmada: gh-pages 1240675, 21 pontos de entrada e os dois bundles verificados por HTTPS. Sem GitHub Actions. Fonte revisável na PR #34.
- 🟠 NÃO VERIFICADO: QA visual autenticado e entrega real de mensagens/mídias. Pausas dependentes de transporte permanecem aguardando evento, sem falso sucesso.
- Detalhes, decisões, testes e arquivos: docs/QA-CRUZADA-20261024.md.

## Migração Slim • primeira etapa de implementação (29/12/2026)

- F01/F03 em migration/harpia-slim-20261202, base f3be906. Sem publicação do painel. Origem confirmada pelo deployment web 09f14d3a, commit Slim 6e500d030799810f69d20c65fa2d6becf0b1b62d.
- AppSidebar e estado responsivo adaptados à autenticação, roteamento e preferências Hárpia. Brasão original da gh-pages. Acesso direto ao módulo de agentes redirecionado. O restante do legado de IA ainda precisa ser auditado e removido da versão final.
- Novo painel com cartões configuráveis e tratamento de fontes indisponíveis, adaptação parcial de DashboardV4ConfigurableBoard e KpiCard para os provedores existentes da Hárpia. Sem novas dependências. Os módulos de CRM, agenda, Inbox, catálogo, automações e configurações ainda usam implementação anterior.
- npm run typecheck e npm run build passaram com alerta de tamanho do JS. Teste isolado em Chromium com adaptadores de teste em 390 e 1440 px conferiu permissões de navegação, fechamento móvel, persistência da seleção de indicadores e do menu recolhido. Não equivale a autenticação real.
- F02 separado em gh-pages de1fbbd. Corrigido JS ausente de quatro páginas públicas usando o bundle público já disponível. Em domínio oficial nas duas larguras, um seletor de idioma, formulário abriu sem envio nos quatro serviços, link DUMU em Arquitetura, clique inicial em Botafogo Easy 95 abriu a ficha. Entradas /cliente/ e /interno/ verificadas sem login.
- Railway 3977fb32 hospeda apenas o conector, /health 200, not_connected, 0/6. Nenhuma sessão alterada. Sem IA do Railway.
- NÃO VERIFICADO: briefing complementar e solicitações recentes do Daniel, testes autenticados, RLS, CRUD, arquivos, envio de mensagens, backup/restauração do banco e Storage, equivalência integral e rollback. Nenhuma mutação de dados. Não publicar build da branch sobre a árvore pública.

## Migração Slim • CRM, Inbox, relatórios e marca • 29/12/2026

Briefing original de 02/12 lido na íntegra. O pedido posterior de 11/12 prevalece quanto à visibilidade dos serviços. Nenhuma alteração de dados, infraestrutura, DNS ou contas. Não substituir gh-pages por um build geral de main ou desta branch.

🟢 Site publicado em gh-pages. 36378ac retirou quatro serviços do menu, dos destaques, das opções do formulário e das abas da curadoria, conservando as páginas e o aviso legal. Empreendimentos abre /empreendimentos/ com catálogo completo sem filtro inicial de cidade. Verificado por navegação desde a home em 390, 768 e 1440 px, com três referências publicadas, limpeza de filtros e primeiro clique na ficha BOT-EASY-95 no celular. 222fb31 usa os dois PNG originais completos, conferidos byte a byte. Conferência pública nas três larguras do cabeçalho, catálogo, cliente, venda, Sobre e login interno. Revalidar áreas autenticadas.

🟡 Código interno restrito à branch de migração. Fonte Slim verificada em 6e500d0.
- CRM usa ListBoard, preferência por visualização, pesquisa de contatos, mudança de etapa e normalização brasileira/internacional no cadastro manual. Preserva o serviço Hárpia e números legados não editados.
- Inbox usa seleção de formato e validação de gravação, indicadores e índice por conversa. Mensagens são agrupadas por identidade do provedor e direção dentro da conversa, sem apagar histórico ou unir textos iguais. As gravações respeitam o limite da Hárpia de 25 MB.
- Relatório com períodos de DashboardPeriodPicker, entradas por mês, origem, funil e responsável atuais dos novos contatos, mudanças de etapa e últimas atividades. Não inferir vendas, faturamento, visitas ou propostas pelo nome da etapa.
- Agentes removidos da navegação, comandos operacionais da Inbox, seleção de blocos e gatilhos, provedores em Configurações e acionamento do modelo no runtime web. Manter registros legados. Falta auditar referências inativas, permissões, processamento no servidor e automações existentes antes de desativar definitivamente. SalesBots e automações convencionais preservados.
- Testes locais via scripts/qa-crm-migration.sh (390/768/1440), scripts/qa-migration-shell.sh (390/1440), scripts/qa-conversations.cjs, 41 verificações de test-cross-system-regressions.cjs, typecheck e build. O antigo test-pipeline-trigger-entrypoints.cjs depende de identificadores minificados específicos de outra versão e falha ao procurar Lf. O novo teste cobre abertura do seletor e configuração SalesBot no Chromium sem envio, com repositório local de teste. Build com alerta de tamanho do JS.

🔴 Pendências para substituição integral. As rotas Slim de leads, públicos, disparos, automações, calendário, equipe, permissões, integrações, relatórios, ERP, campanhas e Inbox não podem ser substituídas por vínculos à conta de origem. Adaptar fluxos faltantes aos contratos imobiliários. Conferir agenda e tarefas, ciclo de venda e indicadores, editor de fluxos, mídias, notificações, captura e roteamento, Evolution API em instância Hárpia e ausência de dependências de saúde/IA. O conector Railway atual não comprova integração Evolution. Faltam backup/restauração DB e Storage, homologação autenticada dos dois perfis, CRUD de imóveis, persistência remota e rollback. A interface interna publicada continua na versão anterior.

## Operação interna em homologação isolada

- F01/F03/F04/F05. A rota /sistema encaminha ao painel na versão candidata. Acesso a Públicos pela permissão de CRM, ações individuais conforme permissão de Inbox e Agenda, acesso ao editor de automações conforme permissões do módulo.
- Públicos usa filtros, normalização e deduplicação. A simulação usa as variáveis e limites do painel de disparos de referência. É temporária, sem fila de entrega, sem representação de consentimento e sem transmissão.
- A agenda grava o vínculo com o contato. Agendamentos iniciados por contato começam sem sincronização externa. O Inbox evita restaurar uma conversa de outro contato ao receber um vínculo sem conversa.
- Integrações permite ao gestor consultar sessões de WhatsApp Web, sem pareamento. O resultado é um retrato do momento da consulta. A versão Evolution e a entrega de mensagens ainda dependem de configuração e testes próprios.
- Testes locais com dados sintéticos em scripts/qa-operations.sh, scripts/qa-crm-migration.sh e scripts/qa-migration-shell.sh. Executar com bash e CHROMIUM configurado. Executar npm run typecheck, npm run build e python scripts/qa-internal-rollback.py com origin/gh-pages atualizado. O ensaio usa diretórios temporários, compara todos os arquivos por SHA-256 e não publica.
- Antes da troca, preservar a árvore de Pages e seus imóveis estáticos, comparar com o catálogo autorizado e validar a publicação de imóveis em homologação. Nunca substituir a árvore pública pelo dist inteiro.
- Exigir restauração isolada de banco, Auth e objetos de Storage com inventário por bucket, conferência de conteúdo, permissões e vínculos, acesso por perfis de teste, fluxos do cliente e ensaio de retorno. O teste de arquivos do site não cobre esses dados. Não publicar enquanto houver divergência ou módulo obrigatório sem homologação.

## CRM da Hárpia em 30/12/2026

**Publicado com aceite parcial** na revisão `321f028cd` da branch `migration/harpia-grupos-20261229`. O host definitivo é [crm.harpiapatrimonial.com](https://crm.harpiapatrimonial.com/auth). O [registro de validação](./VERIFICACAO-HARPIA-30-12.md) reúne evidências, pendências, contagens e opção de retorno.

- A entrada diferencia equipe e cliente. O funil mostra os contatos sem etapa e inclui esses registros nos totais.
- Dashboard, Inbox e SalesBot receberam ajustes nos controles do painel, ditado, resolução, importação e gatilhos.
- 46 testes de lógica e sete cenários do formulário passaram de forma isolada. NÃO VERIFICADO o cadastro real completo, o comparativo visual autenticado ou a entrega funcional integral. Sem alterações no site, dados de clientes ou conector WhatsApp.

## Ajustes do CRM após a conferência autenticada de 30/12/2026

**Publicado com conferência visual pendente** na revisão `fab01b25e`. [Relatório da revisão](./VALIDACAO-CRM-30-12-LF3.md).

- Visão comercial e dados financeiros configuráveis, mantendo os gráficos de imóveis.
- Segmentação completa do formulário solicitado com cálculo prévio e controle de mudança de seleção.
- Conexão manual de OpenAI exclusiva da Hárpia. Nenhuma chave cadastrada, nenhum teste pago.
- 75 testes Node na imagem, checagem de tipos, compilação e HTTP local concluídos. NÃO VERIFICADO o ciclo real de cadastro ou a equivalência visual integral da nova revisão.

## Cadastro e vínculo do atendimento em 30/12/2026

[Publicação e verificação do cadastro](./CADASTRO-CLIENTE-30-12.md) na revisão `e67517373`. Serviço CRM com deploy SUCCESS e origem fixada. Funções do portal e de conversão pública ativas, migração aplicada sem inclusão retroativa de clientes. O teste do PostgreSQL isolado, a reversão, os 83 testes Node e a validação HTTP da imagem passaram. **NÃO VERIFICADO** o ciclo de uma conta nova com entrega de e-mail e login reais em produção.

## Acesso e recuperação em 30/12/2026

[Incidente e validação](./ACESSO-RECUPERACAO-30-12.md). Revisão `75c4f9559` publicada com 88 testes Node, ensaio isolado de permissões e teste HTTP concluídos. Dois internos ativos, três clientes preservados. Pendente a configuração de retorno no painel Auth. **NÃO VERIFICADO** o ciclo de recuperação real.
