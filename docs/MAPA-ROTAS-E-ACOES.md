# Mapa de telas e ações da Hárpia

Referência local autorizada de 28/12. A compilação do navegador inclui alterações posteriores, como Agendar post. Este inventário identifica controles no código e separa a conferência funcional.

## Endereços da referência

O arquivo de rotas declara 147 caminhos. O servidor da referência restringe os acessos em src/server.ts. Os caminhos de API e os arquivos bloqueados pela aplicação estão separados das páginas de navegação.

| Caminho | Referência | Hárpia |
|---|---|---|
| / | Redirecionamento | /auth |
| /$workspace/$slug | Bloqueado na entrada direta | Fora da navegação da referência |
| /admin | Bloqueado na entrada direta | Fora da navegação da referência |
| /afiliado/painel | Bloqueado na entrada direta | Fora da navegação da referência |
| /afiliados | Bloqueado na entrada direta | Fora da navegação da referência |
| /ajuda | Bloqueado na entrada direta | Fora da navegação da referência |
| /api/agent-test-chat | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/ai-agent/chat | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/clicksign-webhook | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/dashboard-chat | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/docusign-oauth-callback | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/docusign-webhook | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/health | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/mkton-signup-attribution | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/partners/admin/payment-profiles | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/partners/payment-profile | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/partners/request-payout | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/agenda/$slug | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/auth/confirm-existing | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/evolution/webhook/$secret | Webhook do provedor da referência | Conector WhatsApp Web da Hárpia |
| /api/public/form-assets/$ | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/form-embed.js | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/forms/$token | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/agent-webhook/$agentId | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/crm-automations-tick | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/evolution-calls-sync | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/meta-automations-tick | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/meta-reports-tick | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/meta-sync | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/salesbot-tick | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/social-metrics-tick | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/social-scheduler-tick | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/hooks/workflow-automations | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/canva/callback | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/google/callback | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/google/diagnose | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/meta/callback | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/meta/data-deletion | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/meta/deauthorize | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/microsoft/callback | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/oauth/tiktok/callback | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/partners/register | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/payments/webhook | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/recovery-reset | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/shopify/webhook/$token | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/collect | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/config | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/ecommerce.js | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/meta | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/meta-snippet | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/open.gif | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/track/px.js | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/vanessa-chat | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/vanessa-lead | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/webhook-in/$provider/$token | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/webhooks/cora | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/webhooks/meta | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/public/zapi/webhook/$secret | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/sdr-chat | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/social/generate-image | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/social/refine-content | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/social/scheduler | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/social/transcribe-audio | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/stripe-webhook | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /api/zapsign-webhook | Rota de servidor sem navegação | Sem cópia de integrações externas |
| /auth | Tela | /auth · ver comparação funcional |
| /blog | Bloqueado na entrada direta | Fora da navegação da referência |
| /blog/ | Bloqueado na entrada direta | Fora da navegação da referência |
| /blog/$slug | Bloqueado na entrada direta | Fora da navegação da referência |
| /calendario | Tela | /calendario · ver comparação funcional |
| /campanhas | Bloqueado na entrada direta | Fora da navegação da referência |
| /checkout | Bloqueado na entrada direta | Fora da navegação da referência |
| /checkout-retorno | Bloqueado na entrada direta | Fora da navegação da referência |
| /completa | Bloqueado na entrada direta | Fora da navegação da referência |
| /configuracoes | Bloqueado na entrada direta | Fora da navegação da referência |
| /configurar | Tela | /configurar · ver comparação funcional |
| /contas | Bloqueado na entrada direta | Fora da navegação da referência |
| /convite/$token | Bloqueado na entrada direta | Fora da navegação da referência |
| /crm/agente-ia | Bloqueado na entrada direta | Fora da navegação da referência |
| /crm/arquivos | Bloqueado na entrada direta | Fora da navegação da referência |
| /crm/automacoes | Tela | /crm/automacoes · ver comparação funcional |
| /crm/empresas | Bloqueado na entrada direta | Fora da navegação da referência |
| /crm/estoque | Redirecionamento | /dashboard |
| /crm/formularios | Bloqueado na entrada direta | Fora da navegação da referência |
| /crm/funis-de-venda | Tela | /crm/funis-de-venda · ver comparação funcional |
| /crm/leads | Tela | /crm/leads · ver comparação funcional |
| /crm/produtos | Redirecionamento | /dashboard |
| /crm/publicos | Tela | /crm/publicos · ver comparação funcional |
| /crm/relatorios | Bloqueado na entrada direta | Fora da navegação da referência |
| /dashboard | Tela | /dashboard · ver comparação funcional |
| /data-deletion | Bloqueado na entrada direta | Fora da navegação da referência |
| /disparo-em-massa | Bloqueado na entrada direta | Fora da navegação da referência |
| /documentacao | Bloqueado na entrada direta | Fora da navegação da referência |
| /f/$slug | Bloqueado na entrada direta | Fora da navegação da referência |
| /faculdade | Bloqueado na entrada direta | Fora da navegação da referência |
| /fluxo-trabalho | Bloqueado na entrada direta | Fora da navegação da referência |
| /home | Bloqueado na entrada direta | Fora da navegação da referência |
| /inbox | Redirecionamento | /inbox/leads |
| /inbox/email/ | Bloqueado na entrada direta | Fora da navegação da referência |
| /inbox/equipe/ | Bloqueado na entrada direta | Fora da navegação da referência |
| /inbox/equipe/$threadId | Bloqueado na entrada direta | Fora da navegação da referência |
| /inbox/leads | Tela | /inbox/leads · ver comparação funcional |
| /inbox/leads/ | Tela | /inbox/leads/ · ver comparação funcional |
| /inbox/leads/$leadId | Tela | /inbox/leads/$leadId · ver comparação funcional |
| /inbox/suporte/ | Bloqueado na entrada direta | Fora da navegação da referência |
| /inbox/suporte/$ticketId | Bloqueado na entrada direta | Fora da navegação da referência |
| /integracoes | Bloqueado na entrada direta | Fora da navegação da referência |
| /integracoes/diagnostico-meta | Bloqueado na entrada direta | Fora da navegação da referência |
| /l/$slug | Bloqueado na entrada direta | Fora da navegação da referência |
| /login | Redirecionamento | /auth |
| /modulos | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/ | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/ | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/automacoes | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/chat | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/copies | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/criativos | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/estrategias | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/personas | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/gestor-trafego/publicos | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/social-campanhas | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/social-media | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/social-novo-post | Bloqueado na entrada direta | Fora da navegação da referência |
| /modulos/tracking | Bloqueado na entrada direta | Fora da navegação da referência |
| /notas | Bloqueado na entrada direta | Fora da navegação da referência |
| /painel | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/admin | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/admin/regras | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/afiliado | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/ativar | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/comunidade | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/faculdade | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/financeiro | Bloqueado na entrada direta | Fora da navegação da referência |
| /partners/parceiro | Bloqueado na entrada direta | Fora da navegação da referência |
| /pedidos | Redirecionamento | /dashboard |
| /privacidade | Bloqueado na entrada direta | Fora da navegação da referência |
| /quiz | Bloqueado na entrada direta | Fora da navegação da referência |
| /r/$code | Bloqueado na entrada direta | Fora da navegação da referência |
| /r/$slug | Bloqueado na entrada direta | Fora da navegação da referência |
| /recuperar-acesso | Bloqueado na entrada direta | Fora da navegação da referência |
| /relatorios | Bloqueado na entrada direta | Fora da navegação da referência |
| /saude-slim | Bloqueado na entrada direta | Fora da navegação da referência |
| /sem-acesso | Bloqueado na entrada direta | Fora da navegação da referência |
| /sobre | Bloqueado na entrada direta | Fora da navegação da referência |
| /termos | Bloqueado na entrada direta | Fora da navegação da referência |
| /tutoriais | Tela | /tutoriais · ver comparação funcional |

## Ações identificadas por tela

Extração de elementos JSX e componentes importados. Controle com mesmo texto indica correspondência nominal. Ações com texto dinâmico, permissões condicionais e ícones sem nome precisam de validação à parte. Um nome ausente pode ter tradução ou estar em outro módulo. As referências de arquivo e linha correspondem à base autorizada.

### Login

Na referência, 7 controles e 0 diálogos no código. Na Hárpia, 9 controles e 0 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Confirmar e continuar | SlimSessionGate.tsx:99 | Conferir |
| Solicitar novo link | auth.tsx:143 | Conferir |
| Voltar ao login | auth.tsx:149 | TeamAccess.tsx:68 |

### Dashboard

Na referência, 49 controles e 3 diálogos no código. Na Hárpia, 39 controles e 3 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Forçar sincronização agora | DashboardHeader.tsx:56 | DashboardHeader.tsx:56 |
| Exportar | DashboardHeader.tsx:67 | DashboardHeader.tsx:67 |
| Editar dashboard | DashboardHeader.tsx:73 | DashboardHeader.tsx:73 |
| Lista | DrilldownDrawer.tsx:219 | DrilldownDrawer.tsx:240 |
| Enviar mensagem | DrilldownDrawer.tsx:471 | DrilldownDrawer.tsx:492 |
| Configurar indicador | DashboardV4ConfigurableBoard.tsx:295 | PortfolioBoard.tsx:224 |
| Fechar | DashboardV4ConfigurableBoard.tsx:320 | ComparisonBuilderDialog.tsx:105 |
| Personalizar painel | DashboardV4ConfigurableBoard.tsx:323 | Conferir |
| Opções do card | CustomKpisSection.tsx:154 | Conferir |
| Remover desta dashboard | CustomKpisSection.tsx:206 | Conferir |
| Limpar seleção | ComparisonBuilderDialog.tsx:241 | ComparisonBuilderDialog.tsx:228 |
| Cancelar | ComparisonBuilderDialog.tsx:248 | ComparisonBuilderDialog.tsx:235 |
| Adicionar KPIs à Dashboard | AddKpiDialog.tsx:94 | Conferir |
| Conectar agora | AddKpiDialog.tsx:197 | Conferir |
| Novo gráfico comparativo | AddKpiDialog.tsx:234 | PortfolioBoard.tsx:199 |
| Salvar ( ) | AddKpiDialog.tsx:245 | Conferir |
| Personalizado… | DashboardPeriodPicker.tsx:158 | DashboardPeriodPicker.tsx:158 |
| Aplicar | DashboardPeriodPicker.tsx:179 | DashboardPeriodPicker.tsx:179 |

### Agenda

Na referência, 16 controles e 0 diálogos no código. Na Hárpia, 23 controles e 1 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Novo evento | calendario.tsx:103 | Conferir |
| Período anterior | calendario.tsx:104 | CalendarWorkspace.tsx:104 |
| Hoje | calendario.tsx:104 | CalendarWorkspace.tsx:104 |
| Próximo período | calendario.tsx:104 | CalendarWorkspace.tsx:104 |
| Dispensar | calendario.tsx:106 | CalendarWorkspace.tsx:106 |
| Fechar | calendario.tsx:122 | CalendarWorkspace.tsx:122 |
| Abrir Google Meet | calendario.tsx:122 | CalendarWorkspace.tsx:122 |
| Abrir no Google Agenda | calendario.tsx:122 | CalendarWorkspace.tsx:122 |
| Adicionar | calendario.tsx:133 | CalendarWorkspace.tsx:135 |
| Cancelar | calendario.tsx:133 | CalendarWorkspace.tsx:135 |

### Configurar

Na referência, 24 controles e 1 diálogos no código. Na Hárpia, 51 controles e 1 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Fechar avisos | CalendarNoticePopup.tsx:64 | CalendarNoticePopup.tsx:79 |
| WhatsApp Web | EvolutionConnectPanel.tsx:374 | WhatsAppConnectPanel.tsx:96 |
| Novo número | EvolutionConnectPanel.tsx:394 | WhatsAppConnectPanel.tsx:105 |
| Definir como padrão | EvolutionConnectPanel.tsx:415 | Conferir |
| Remover | EvolutionConnectPanel.tsx:419 | Conferir |
| Conectar e gerar QR Code | EvolutionConnectPanel.tsx:445 | WhatsAppConnectPanel.tsx:119 |
| Atualizar QR | EvolutionConnectPanel.tsx:503 | WhatsAppConnectPanel.tsx:163 |
| Recuperar conexão | EvolutionConnectPanel.tsx:510 | WhatsAppConnectPanel.tsx:164 |
| Remover instância | EvolutionConnectPanel.tsx:514 | Conferir |
| Tutoriais | configurar.tsx:32 | SettingsWorkspace.tsx:388 |
| Sair | configurar.tsx:32 | SettingsHome.tsx:39 |
| Geral | configurar.tsx:33 | SettingsHome.tsx:40 |
| Notificações | configurar.tsx:33 | SettingsHome.tsx:40 |
| Conectar por QR Code | configurar.tsx:101 | SettingsHome.tsx:59 |
| Fechar | configurar.tsx:101 | UsersPage.tsx:350 |
| Desconectar OpenAI | configurar.tsx:111 | Conferir |
| Salvar horário | configurar.tsx:130 | SettingsHome.tsx:122 |
| Criar acesso | configurar.tsx:150 | Conferir |

### Tutoriais

Na referência, 21 controles e 3 diálogos no código. Na Hárpia, 21 controles e 3 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Adicionar módulo | TutorialsPage.tsx:236 | TutorialsPage.tsx:227 |
| Entrar novamente | TutorialsPage.tsx:246 | TutorialsPage.tsx:237 |
| Tentar novamente | TutorialsPage.tsx:258 | TutorialsPage.tsx:249 |
| Adicionar primeiro módulo | TutorialsPage.tsx:272 | TutorialsPage.tsx:263 |
| Aula | TutorialsPage.tsx:288 | TutorialsPage.tsx:279 |
| Assistir vídeo | TutorialsPage.tsx:381 | TutorialsPage.tsx:372 |
| Abrir no YouTube | TutorialsPage.tsx:390 | TutorialsPage.tsx:381 |
| Aula anterior | TutorialsPage.tsx:404 | TutorialsPage.tsx:395 |
| Próxima aula | TutorialsPage.tsx:411 | TutorialsPage.tsx:402 |
| Cancelar | TutorialsPage.tsx:531 | TutorialsPage.tsx:522 |
| Excluir ? | TutorialsPage.tsx:555 | Conferir |

### Pipeline

Na referência, 224 controles e 8 diálogos no código. Na Hárpia, 107 controles e 8 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Gestor de CRM | CrmManagerButton.tsx:53 | CrmManagerButton.tsx:51 |
| Configurar Gestor de CRM | CrmManagerButton.tsx:55 | CrmManagerButton.tsx:53 |
| Novo funil | CrmManagerButton.tsx:75 | CrmManagerButton.tsx:73 |
| Organizar etapas | CrmManagerButton.tsx:75 | CrmManagerButton.tsx:73 |
| Remover condição | StageTriggerConfigPopover.tsx:415 | StageFilters.tsx:33 |
| Adicionar uma condição | StageTriggerConfigPopover.tsx:428 | StageFilters.tsx:46 |
| Tags | StageTriggerConfigPopover.tsx:434 | StageFilters.tsx:51 |
| Usuário responsável | StageTriggerConfigPopover.tsx:435 | StageFilters.tsx:52 |
| Venda | StageTriggerConfigPopover.tsx:436 | StageFilters.tsx:53 |
| Sem tags | StageTriggerConfigPopover.tsx:437 | StageFilters.tsx:54 |
| Remover período | StageTriggerConfigPopover.tsx:517 | StageFilters.tsx:86 |
| Adicionar período | StageTriggerConfigPopover.tsx:564 | StageFilters.tsx:133 |
| Editar | StageTriggerConfigPopover.tsx:598 | CrmWorkspaceCore.tsx:670 |
| Criar | StageTriggerConfigPopover.tsx:616 | CrmWorkspaceCore.tsx:1087 |
| Cancelar | StageTriggerConfigPopover.tsx:685 | FunnelDialogs.tsx:31 |
| Remover gatilho | StageTriggerConfigPopover.tsx:692 | Conferir |
| Tarefas do cliente | LeadCalendarTasks.tsx:39 | Conferir |
| Concluir | LeadCalendarTasks.tsx:44 | Conferir |
| Funil · Etapa | LeadWhatsappOrigin.tsx:48 | Conferir |
| Tentar carregar funis novamente | LeadWhatsappOrigin.tsx:54 | Conferir |
| Gravar áudio para enviar | SlimInboxVoiceControls.tsx:60 | InboxWorkspaceCore.tsx:1099 |
| Ditado: transformar fala em texto sem enviar áudio | SlimInboxVoiceControls.tsx:61 | Conferir |
| Descartar gravação | SlimInboxVoiceControls.tsx:66 | InboxWorkspaceCore.tsx:1029 |
| Enviar áudio | SlimInboxVoiceControls.tsx:66 | InboxWorkspaceCore.tsx:1099 |
| Fechar | SlimInboxVoiceControls.tsx:69 | Conferir |
| Adicionar venda | ProfileSales.tsx:20 | Conferir |
| Vincular | Lead360Section.tsx:203 | Conferir |
| Configurações | LeadProfilePanel.tsx:371 | Conferir |
| Adicionar campo | LeadProfilePanel.tsx:875 | Conferir |
| Salvar arquivos deste lead | LeadProfilePanel.tsx:937 | Conferir |
| Ações em massa | InboxPage.legacy.tsx:1413 | InboxWorkspaceCore.tsx:663 |
| Ações do inbox | InboxPage.legacy.tsx:1414 | InboxWorkspaceCore.tsx:667 |
| Tentar novamente | InboxPage.legacy.tsx:1542 | Conferir |
| Todos | InboxPage.legacy.tsx:1748 | InboxWorkspaceCore.tsx:699 |
| Todas as etiquetas | InboxPage.legacy.tsx:1793 | InboxWorkspaceCore.tsx:702 |
| Voltar | InboxPage.legacy.tsx:2921 | FunnelHeader.tsx:95 |
| Abrir conversa no WhatsApp Web/Desktop | InboxPage.legacy.tsx:2965 | InboxWorkspaceCore.tsx:959 |
| Marcar resolvido | InboxPage.legacy.tsx:2984 | Conferir |
| Fechar busca | InboxPage.legacy.tsx:3035 | InboxWorkspaceCore.tsx:974 |
| Excluir lead | InboxPage.legacy.tsx:3407 | Conferir |
| Reagir | InboxPage.legacy.tsx:3579 | WhatsAppHistory.tsx:98 |
| Mais opções | InboxPage.legacy.tsx:3642 | Conferir |
| Excluir para mim | InboxPage.legacy.tsx:3664 | Conferir |
| Excluir para todos | InboxPage.legacy.tsx:3675 | Conferir |
| Remover reação | InboxPage.legacy.tsx:3771 | WhatsAppHistory.tsx:103 |
| Mídia indisponível · Tentar novamente | InboxPage.legacy.tsx:3947 | Conferir |
| Baixar imagem | InboxPage.legacy.tsx:3988 | Conferir |
| Etiquetas do chat | InboxPage.legacy.tsx:4390 | InboxWorkspaceCore.tsx:689 |
| Falha ao carregar. Tentar novamente | InboxPage.legacy.tsx:4403 | Conferir |
| Parar SalesBot | InboxLeadRouteEnhancements.legacy.tsx:282 | Conferir |
| Enviar Agente IA para este lead | InboxLeadRouteEnhancements.legacy.tsx:287 | Conferir |
| Parar Agente IA | InboxLeadRouteEnhancements.legacy.tsx:293 | Conferir |
| Escolher SalesBot | InboxLeadRouteEnhancements.tsx:265 | Conferir |
| Encerrar bot | InboxLeadRouteEnhancements.tsx:266 | Conferir |
| Fechar seletor | InboxLeadRouteEnhancements.tsx:276 | Conferir |
| Encerrar | InboxLeadRouteEnhancements.tsx:299 | Conferir |
| Editar dados | SlimFunnelLeadDrawer.tsx:198 | Conferir |
| Abrir Inbox | SlimFunnelLeadDrawer.tsx:199 | Conferir |
| Abrir no WhatsApp Web | SlimFunnelLeadDrawer.tsx:200 | Conferir |
| Atualizar ficha | SlimFunnelLeadDrawer.tsx:201 | Conferir |
| Conversa | SlimFunnelLeadDrawer.tsx:208 | Conferir |
| Dados do cliente | SlimFunnelLeadDrawer.tsx:209 | Conferir |
| Fontes vinculadas a este funil | FunnelSourcesPopover.tsx:68 | Conferir |
| Novo cliente | crm.funis-de-venda.legacy.tsx:1260 | FunnelHeader.tsx:76 |
| Automações | crm.funis-de-venda.legacy.tsx:1269 | FunnelHeader.tsx:85 |
| Cores | crm.funis-de-venda.legacy.tsx:1294 | Conferir |
| Mover etapa | crm.funis-de-venda.legacy.tsx:1331 | Conferir |
| Excluir | crm.funis-de-venda.legacy.tsx:1339 | CrmWorkspaceCore.tsx:671 |
| Desmarcar todos | crm.funis-de-venda.legacy.tsx:1361 | Conferir |
| Novo lead | crm.funis-de-venda.legacy.tsx:1572 | FunnelDialogs.tsx:56 |
| Edição rápida | crm.funis-de-venda.legacy.tsx:1921 | Conferir |
| Excluir card | crm.funis-de-venda.legacy.tsx:2060 | Conferir |
| Duplicar card | crm.funis-de-venda.legacy.tsx:2076 | Conferir |
| Criar funil padrão | crm.funis-de-venda.legacy.tsx:2131 | Conferir |
| Adicionar novo funil | crm.funis-de-venda.legacy.tsx:2202 | FunnelHeader.tsx:142 |
| Trocar de funil | crm.funis-de-venda.legacy.tsx:2216 | FunnelHeader.tsx:156 |
| Mover funil para cima | crm.funis-de-venda.legacy.tsx:2236 | FunnelHeader.tsx:176 |
| Mover funil para baixo | crm.funis-de-venda.legacy.tsx:2262 | FunnelHeader.tsx:202 |
| Excluir funil | crm.funis-de-venda.legacy.tsx:2284 | CrmWorkspaceCore.tsx:530 |
| Sem cor | crm.funis-de-venda.legacy.tsx:2533 | Conferir |
| Inserir nova etapa aqui | crm.funis-de-venda.legacy.tsx:2656 | Conferir |
| Adicionar nova etapa no final | crm.funis-de-venda.legacy.tsx:2705 | Conferir |
| Trocar cor | crm.funis-de-venda.legacy.tsx:2970 | Conferir |
| Ações em massa para esta etapa | crm.funis-de-venda.legacy.tsx:3014 | Conferir |
| Excluir etapa | crm.funis-de-venda.legacy.tsx:3031 | CrmWorkspaceCore.tsx:596 |
| Dica | crm.funis-de-venda.legacy.tsx:3043 | Conferir |
| Salvar dica | crm.funis-de-venda.legacy.tsx:3083 | Conferir |
| Adicionar gatilho | crm.funis-de-venda.legacy.tsx:3186 | PipelineTriggerPicker.tsx:51 |
| Duplicar gatilho | crm.funis-de-venda.legacy.tsx:3591 | Conferir |
| Filtros | crm.funis-de-venda.legacy.tsx:3834 | Conferir |
| Limpar | crm.funis-de-venda.legacy.tsx:3851 | Conferir |
| Configurar: | crm.funis-de-venda.legacy.tsx:4247 | Conferir |
| Enviar um POST de teste com o payload de exemplo | crm.funis-de-venda.legacy.tsx:4646 | Conferir |
| Copiar segredo | crm.funis-de-venda.legacy.tsx:4742 | Conferir |
| Copiar JSON | crm.funis-de-venda.legacy.tsx:4773 | Conferir |
| 📖 Ver guia completo: Como enviar um webhook do CRM | crm.funis-de-venda.legacy.tsx:4823 | Conferir |
| Gerar novo segredo (invalida URLs anteriores) | crm.funis-de-venda.legacy.tsx:4909 | Conferir |
| Copiar URL | crm.funis-de-venda.legacy.tsx:4924 | Conferir |
| Copiar comando | crm.funis-de-venda.legacy.tsx:4983 | Conferir |
| 📖 Guia completo: Como receber webhooks no CRM | crm.funis-de-venda.legacy.tsx:5023 | Conferir |
| Todas as tarefas | crm.funis-de-venda.legacy.tsx:5136 | Conferir |
| Uma tarefa específica | crm.funis-de-venda.legacy.tsx:5141 | Conferir |
| CRM → Formulários | crm.funis-de-venda.legacy.tsx:5350 | Conferir |
| CRM → Arquivos | crm.funis-de-venda.legacy.tsx:5411 | Conferir |
| Enviar evento (Conversions API) | crm.funis-de-venda.legacy.tsx:5495 | Conferir |
| Capturar (marca a origem) | crm.funis-de-venda.legacy.tsx:5498 | Conferir |
| Copiar snippet | crm.funis-de-venda.legacy.tsx:5563 | Conferir |
| Mover Leads em Massa | crm.funis-de-venda.legacy.tsx:5598 | Conferir |

### Clientes

Na referência, 19 controles e 2 diálogos no código. Na Hárpia, 17 controles e 3 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Duplicatas | DuplicatesPanel.tsx:67 | LeadsPage.tsx:184 |
| Ignorar | DuplicatesPanel.tsx:123 | Conferir |
| Mesclar ( ) | DuplicatesPanel.tsx:155 | Conferir |
| Novo cliente | crm.leads.tsx:231 | LeadsPage.tsx:183 |
| Disparo em massa | crm.leads.tsx:233 | LeadsPage.tsx:185 |
| Atualizar | crm.leads.tsx:236 | LeadsPage.tsx:188 |
| Limpar filtros | crm.leads.tsx:259 | LeadsPage.tsx:211 |
| Cancelar | crm.leads.tsx:361 | LeadsPage.tsx:298 |
| Excluir cliente | crm.leads.tsx:383 | Conferir |
| Abrir conversa | crm.leads.tsx:412 | LeadsPage.tsx:347 |

### Salesbot

Na referência, 117 controles e 1 diálogos no código. Na Hárpia, 74 controles e 5 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Fechar | DuplicateNameDialog.tsx:56 | BlockPicker.tsx:53 |
| Cancelar | DuplicateNameDialog.tsx:78 | AutomationLibrary.tsx:202 |
| Tentar novamente | crm.automacoes.legacy.tsx:72 | Conferir |
| Ir para Dashboard | crm.automacoes.legacy.tsx:82 | Conferir |
| Excluir ( ) | crm.automacoes.legacy.tsx:624 | AutomationLibrary.tsx:51 |
| Criar bot | crm.automacoes.legacy.tsx:640 | AutomationLibrary.tsx:67 |
| Renomear bot | crm.automacoes.legacy.tsx:738 | AutomationLibrary.tsx:160 |
| Exportar bot | crm.automacoes.legacy.tsx:754 | Conferir |
| Duplicar bot | crm.automacoes.legacy.tsx:761 | AutomationLibrary.tsx:183 |
| Configurar | crm.automacoes.legacy.tsx:785 | AutomationLibrary.tsx:193 |
| Remover | crm.automacoes.legacy.tsx:792 | Conferir |
| Gatilho | crm.automacoes.legacy.tsx:802 | Conferir |
| Importar SalesBot de grupo de um arquivo JSON | GroupBotActionsEnhancer.tsx:213 | Conferir |
| Sessões abertas | GroupBotActionsEnhancer.tsx:239 | AutomationLibrary.tsx:197 |
| Editar bot | GroupBotActionsEnhancer.tsx:247 | AutomationLibrary.tsx:167 |
| Baixar bot | GroupBotActionsEnhancer.tsx:276 | AutomationLibrary.tsx:176 |
| Atualizar sessões | GroupBotActionsEnhancer.tsx:335 | OpenSessions.tsx:46 |
| Parar | GroupBotActionsEnhancer.tsx:368 | OpenSessions.tsx:62 |
| Criar regra com data e hora exata | GroupExactScheduleRule.tsx:170 | Conferir |
| Atualizar | GroupExactScheduleRule.tsx:264 | Conferir |
| Salvar e agendar | GroupExactScheduleRule.tsx:303 | Conferir |
| Reiniciar teste | SalesbotTestPhone.tsx:547 | SalesbotTestPhone.tsx:263 |
| Iniciar teste | SalesbotTestPhone.tsx:585 | SalesbotTestPhone.tsx:301 |
| Pular espera e avançar | SalesbotTestPhone.tsx:606 | SalesbotTestPhone.tsx:322 |
| Rodar novamente | SalesbotTestPhone.tsx:618 | SalesbotTestPhone.tsx:334 |
| Integração conectada | SalesbotWebhookEditor.tsx:66 | Conferir |
| URL direta | SalesbotWebhookEditor.tsx:85 | Conferir |
| Renomear | SalesbotBuilder.tsx:1270 | Conferir |
| Adicionar primeiro bloco | SalesbotBuilder.tsx:1589 | Conferir |
| Zoom + | SalesbotBuilder.tsx:1606 | BuilderControls.tsx:30 |
| Zoom - | SalesbotBuilder.tsx:1616 | BuilderControls.tsx:40 |
| Centralizar | SalesbotBuilder.tsx:1623 | BuilderControls.tsx:47 |
| Testar bot | SalesbotBuilder.tsx:1642 | BuilderControls.tsx:54 |
| Desfazer | SalesbotBuilder.tsx:1655 | BuilderControls.tsx:67 |
| Duplicar selecionados (Ctrl + D) | SalesbotBuilder.tsx:1676 | BuilderControls.tsx:87 |
| Colar blocos copiados (Ctrl + V) | SalesbotBuilder.tsx:1690 | BuilderControls.tsx:101 |
| Excluir selecionados (Delete) | SalesbotBuilder.tsx:1697 | BuilderControls.tsx:108 |
| Limpar seleção (Esc) | SalesbotBuilder.tsx:1704 | BuilderControls.tsx:115 |
| Tutorial | SalesbotBuilder.tsx:1751 | Conferir |
| Arraste para posicionar o próximo bloco | SalesbotBuilder.tsx:1772 | Conferir |
| Desconectar cabo | SalesbotBuilder.tsx:1787 | SalesBotWorkspace.tsx:1217 |
| Excluir bot | SalesbotBuilder.tsx:2037 | Conferir |
| Criar novo bot | SalesbotBuilder.tsx:2054 | Conferir |
| Voltar ao menu de blocos e trocar este bloco | SalesbotBuilder.tsx:2106 | SalesBotWorkspace.tsx:1196 |
| Trocar este bloco | SalesbotBuilder.tsx:2122 | SalesBotWorkspace.tsx:1201 |
| Duplicar bloco | SalesbotBuilder.tsx:2142 | SalesBotWorkspace.tsx:1206 |
| Remover bloco | SalesbotBuilder.tsx:2153 | SalesBotWorkspace.tsx:1207 |
| Remover esta variação | SalesbotBuilder.tsx:2223 | Conferir |
| + adicionar variação de comentário | SalesbotBuilder.tsx:2234 | Conferir |
| Adicionar botão | SalesbotBuilder.tsx:2647 | Conferir |
| Mover para cima | SalesbotBuilder.tsx:2694 | Conferir |
| Mover para baixo | SalesbotBuilder.tsx:2699 | Conferir |
| Remover anexo | SalesbotBuilder.tsx:2704 | Conferir |
| Adicionar | SalesbotBuilder.tsx:2825 | Conferir |
| Remover tag | SalesbotBuilder.tsx:2973 | Conferir |
| Criar nova tag: | SalesbotBuilder.tsx:3006 | Conferir |
| Remover último campo | SalesbotBuilder.tsx:3113 | Conferir |
| Remover esta pausa | SalesbotBuilder.tsx:3226 | Conferir |
| + adicionar outra pausa (ou) | SalesbotBuilder.tsx:3321 | Conferir |
| Adicionar opção | SalesbotBuilder.tsx:3385 | Conferir |
| Remover regra | SalesbotBuilder.tsx:3539 | Conferir |
| Adicionar regra | SalesbotBuilder.tsx:3801 | Conferir |
| Limpar tag | SalesbotBuilder.tsx:3993 | Conferir |
| Adicionar condição | SalesbotBuilder.tsx:4060 | AutomationsWorkspace.tsx:76 |
| Remover ação | SalesbotBuilder.tsx:4440 | Conferir |
| + Status da conversa | SalesbotBuilder.tsx:4506 | Conferir |
| + Iniciar Salesbot | SalesbotBuilder.tsx:4513 | Conferir |
| Remover opção | SalesbotBuilder.tsx:4680 | Conferir |
| + adicionar opção | SalesbotBuilder.tsx:4692 | Conferir |
| Novo campo personalizado | SalesbotBuilder.tsx:4780 | Conferir |
| Remover formulário | SalesbotBuilder.tsx:5414 | Conferir |
| + Adicionar outro formulário | SalesbotBuilder.tsx:5425 | Conferir |

### Públicos

Na referência, 38 controles e 4 diálogos no código. Na Hárpia, 19 controles e 1 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Atualizar | SlimAudienceQueue.tsx:14 | SavedAudiences.tsx:93 |
| Relatório detalhado | SlimAudienceQueue.tsx:22 | Conferir |
| Atualizar relatório | SlimAudienceReport.tsx:53 | Conferir |
| Ver detalhes | SlimAudienceReport.tsx:65 | Conferir |
| Anterior | SlimAudienceReport.tsx:66 | AudienceWorkspace.tsx:149 |
| Próxima | SlimAudienceReport.tsx:66 | AudienceWorkspace.tsx:153 |
| Detalhes da campanha | SlimAudienceReport.tsx:76 | Conferir |
| Abrir conversa | SlimAudienceReport.tsx:83 | Conferir |
| Tentar novamente | SlimMassBroadcastPanel.tsx:144 | Conferir |
| Enviar disparo | SlimMassBroadcastPanel.tsx:175 | MassBroadcastPanel.tsx:133 |
| Clientes | crm.publicos.tsx:132 | Conferir |
| Criar público | crm.publicos.tsx:137 | SavedAudiences.tsx:97 |
| Criar primeiro público | crm.publicos.tsx:192 | Conferir |
| Reativar | crm.publicos.tsx:226 | Conferir |
| Recalcular público | crm.publicos.tsx:229 | SavedAudiences.tsx:135 |
| Excluir público | crm.publicos.tsx:232 | Conferir |
| Novo público | crm.publicos.tsx:364 | Conferir |
| Cancelar | crm.publicos.tsx:706 | SavedAudiences.tsx:166 |
| Adicionar regra | crm.publicos.tsx:828 | Conferir |
| Iniciar transmissão | crm.publicos.tsx:884 | Conferir |
| Integrações | crm.publicos.tsx:911 | Conferir |
| Enviar transmissão | crm.publicos.tsx:933 | Conferir |
| Reativar público | crm.publicos.tsx:1024 | Conferir |
| CRM · Automações | crm.publicos.tsx:1054 | Conferir |
| Reativar agora | crm.publicos.tsx:1127 | Conferir |

### Inbox

Na referência, 85 controles e 0 diálogos no código. Na Hárpia, 50 controles e 2 diálogos nos arquivos correspondentes.

| Ação | Arquivo de referência | Mesmo texto na Hárpia |
|---|---|---|
| Funil · Etapa | LeadWhatsappOrigin.tsx:48 | Conferir |
| Tentar carregar funis novamente | LeadWhatsappOrigin.tsx:54 | Conferir |
| Gravar áudio para enviar | SlimInboxVoiceControls.tsx:60 | InboxWorkspaceCore.tsx:1099 |
| Ditado: transformar fala em texto sem enviar áudio | SlimInboxVoiceControls.tsx:61 | Conferir |
| Cancelar | SlimInboxVoiceControls.tsx:64 | CreateGroup.tsx:55 |
| Descartar gravação | SlimInboxVoiceControls.tsx:66 | InboxWorkspaceCore.tsx:1029 |
| Enviar áudio | SlimInboxVoiceControls.tsx:66 | InboxWorkspaceCore.tsx:1099 |
| Fechar | SlimInboxVoiceControls.tsx:69 | InboxMedia.tsx:284 |
| Tarefas do cliente | LeadCalendarTasks.tsx:39 | Conferir |
| Concluir | LeadCalendarTasks.tsx:44 | Conferir |
| Adicionar venda | ProfileSales.tsx:20 | Conferir |
| Vincular | Lead360Section.tsx:203 | OriginPicker.tsx:69 |
| Configurações | LeadProfilePanel.tsx:371 | Conferir |
| Adicionar campo | LeadProfilePanel.tsx:875 | Conferir |
| Salvar arquivos deste lead | LeadProfilePanel.tsx:937 | Conferir |
| Ações em massa | InboxPage.legacy.tsx:1413 | InboxWorkspaceCore.tsx:663 |
| Ações do inbox | InboxPage.legacy.tsx:1414 | InboxWorkspaceCore.tsx:667 |
| Tentar novamente | InboxPage.legacy.tsx:1542 | Conferir |
| Todos | InboxPage.legacy.tsx:1748 | InboxWorkspaceCore.tsx:699 |
| Todas as etiquetas | InboxPage.legacy.tsx:1793 | InboxWorkspaceCore.tsx:702 |
| Voltar | InboxPage.legacy.tsx:2921 | Conferir |
| Abrir conversa no WhatsApp Web/Desktop | InboxPage.legacy.tsx:2965 | InboxWorkspaceCore.tsx:959 |
| Marcar resolvido | InboxPage.legacy.tsx:2984 | Conferir |
| Fechar busca | InboxPage.legacy.tsx:3035 | InboxWorkspaceCore.tsx:974 |
| Excluir lead | InboxPage.legacy.tsx:3407 | Conferir |
| Reagir | InboxPage.legacy.tsx:3579 | WhatsAppHistory.tsx:98 |
| Mais opções | InboxPage.legacy.tsx:3642 | Conferir |
| Excluir para mim | InboxPage.legacy.tsx:3664 | Conferir |
| Excluir para todos | InboxPage.legacy.tsx:3675 | Conferir |
| Remover reação | InboxPage.legacy.tsx:3771 | WhatsAppHistory.tsx:103 |
| Mídia indisponível · Tentar novamente | InboxPage.legacy.tsx:3947 | Conferir |
| Baixar imagem | InboxPage.legacy.tsx:3988 | InboxMedia.tsx:266 |
| Etiquetas do chat | InboxPage.legacy.tsx:4390 | InboxWorkspaceCore.tsx:689 |
| Falha ao carregar. Tentar novamente | InboxPage.legacy.tsx:4403 | Conferir |

## Conferência complementar do Inbox

A publicação do conector 71d35dc e a do CRM d1606d4 acrescentam o histórico de grupos, reações na conversa e o bloco de reação do Salesbot. A função de transporte passou à versão 12 e o executor do bot à versão 11. A migração 20261229103217 acrescentou três tabelas com leitura limitada por perfil. O banco de ensaio tem somente dados fictícios. Abrir Grupos não inicia o canal.

A listagem guarda texto, legenda, autoria e tipo do anexo recebido nos eventos do conector. O arquivo binário dos grupos fica no WhatsApp. A entrega pelo provedor e o alcance da sincronização histórica dependem de um pareamento posterior. Não há confirmação de eventos de reprodução de mídia pelo aparelho do cliente.

A verificação de rotas HTTP cobre o carregamento da aplicação e as respostas de autorização sem sessão. A comparação autenticada em produção permanece pendente. A conferência da função de cada botão exige uma sessão válida da equipe.
