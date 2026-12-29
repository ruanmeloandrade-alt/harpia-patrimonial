# Hárpia — validação do sistema interno

Corte de 29/12/2026. A [entrada da equipe na Railway](https://harpia-crm-production.up.railway.app/auth) está acessível pela internet e exige autenticação para o painel. O endereço institucional continua apontando para o sistema anterior. Não liberar a troca até a validação das diferenças abaixo.

## Cobertura

O [mapa de rotas e ações](MAPA-ROTAS-E-ACOES.md) separa a árvore de rotas gerada, as regras de acesso do servidor e os textos encontrados estaticamente em cada grupo. Uma coincidência de texto não prova equivalência de comportamento. A inspeção visual utilizou a referência autenticada e a aplicação local da Hárpia com acesso autorizado ao próprio projeto. Os ensaios de escrita usaram a restauração local e um fluxo em memória. No ambiente da Hárpia foram feitas a importação idempotente do catálogo publicado e a verificação de um gráfico da conta autorizada, removido ao final. Não foram copiados dados de clientes ou configurações de conta da referência.

| Área | Verificação efetuada | Pendência de aceite |
|---|---|---|
| Acesso e navegação | Sessão interna local da Hárpia, menu, rotas diretas, formulário da referência com identidade Hárpia e HTTP 401 na API protegida de produção | Nova sessão pela entrada pública definitiva e conta comum de cliente após a troca |
| Dashboard | Seleção de período, sincronização, exportação e edição. Comparativo local criado, recarregado, alterado de barras para pizza e removido. Abertura de Perfil e Dados, Funil, Financeiro e WhatsApp em Detalhar Leads | Regras avançadas de personalização por fonte e painel |
| Pipeline | Seleção de funil, indicadores de leads e valores em aberto, escolha de etapa inicial por operador e abertura de novo funil, novo cliente, etapa e gestor do CRM. Catálogo de 12 gatilhos, busca e abertura de Criar tarefa com cancelamento | Editor de condições e períodos validado sem salvar. Falta executar e conferir cada ação com seus efeitos no servidor |
| Clientes | Abertura da lista, formulário de cliente e duplicatas | Operações destrutivas e mesclagem não executadas |
| Salesbot | Central, busca, importação, criação, colunas de execução e seletor de 11 blocos no código. Editor com zoom, mapa, copiar, colar, excluir e simulador interativo conferidos em navegador com fluxo fictício em memória | Editor completo, gatilhos e execução completa com equivalência à referência |
| Inbox | Abas, seleção em massa, fechar selecionadas, nova conversa e abrir e fechar seletor de emojis. Leitura, etiquetas e fechamento no banco isolado | Gaveta, reações e agrupamentos. Sem envio real. Ciclo de anexos depende de mídia de teste |
| Públicos | Atualização, criação, filtros, prévia e histórico. Enviar disparo permaneceu desabilitado com a conta autenticada sem WhatsApp. Persistência e permissões na cópia | Testar operação acompanhada após pareamento. O processamento requer a aba aberta e confirmação do operador. Sem envio programado em segundo plano |
| Agenda | Tarefa, reunião, visita e abertura de Agendar post. Alternância de formatos e retorno sem upload. Gravação e arquivamento isolados | Upload de mídia em ambiente dedicado. Publicação na Meta fora desta etapa |
| Configurar | Geral, 14 campos de horário, duas opções de notificações, áreas avançadas e abertura de WhatsApp Web com consulta autenticada | Verificar recebimento de avisos no navegador, recuperação de sessão após autorização e recursos ausentes de gestão por conta |
| Tutoriais | Lista e abertura de novo módulo. Permissões e validação de URL na cópia | Conferência do ciclo de edição de aulas no navegador |
| Imóveis | Três imóveis publicados e 48 imagens preservadas. Catálogo e detalhes na entrada pública em computador e celular. Importação repetida e edição na cópia. Na sessão local autenticada, Editar carregou Botafogo Easy 147 e Cancelar voltou ao cadastro vazio sem gravar | Confirmar edição por operador no domínio final |
| Condomínios | Abertura de cadastro. Unidades, ocorrências, contratos e lançamentos na cópia. Testes de vencimento, reajuste, atraso e repasse | Homologar regras com operação. Cobrança, split bancário e emissão de apólice não foram ativados |

O cálculo local de atraso usa juros simples e mês de 30 dias. O reajuste anual usa a taxa informada no contrato. Liquidação contábil e controle de seguro não movimentam dinheiro nem emitem apólices.

## Isolamento e reversão

- A fonte do CRM é o repositório da Hárpia no branch `migration/harpia-lf3-20261229`. O serviço `harpia-crm` usa o projeto Hárpia na Railway. O conector `harpia-patrimonial` continua separado, com WhatsApp Web via Baileys. A abertura do painel só lista sessões. Sem pareamento ou envio.
- O servidor limita a conexão da aplicação ao Supabase da Hárpia. Autenticação, permissões, Storage, funções e banco pertencem a esse projeto. As rotas em comum com a referência descrevem a navegação. Não há compartilhamento de usuários, arquivos ou integrações.
- Restauração lógica local em PostgreSQL compatível 17.5 a partir de captura protegida pelo usuário do Windows. Conferidos 96 tabelas, 28.098 registros, 211 chaves, 90 chaves estrangeiras, 180 verificações, 179 políticas, 7 usuários, 7 identidades, 7 perfis, 196 objetos em 6 buckets e fontes de 32 funções. Sem divergência de linhas ou de identidades. Sem disparo de tarefas externas. Esse ensaio não inicia o servidor de autenticação, nem executa as funções externas restauradas.
- Para reversão da aplicação, retornar o serviço harpia-crm ao deploy anterior confirmado na Railway. O site e o conector permanecem independentes. A migração do WhatsApp corrige a escolha de número na função de preparação de conversa. A versão anterior foi preservada em [SQL de retorno](rollback/harpia_whatsapp_origem.sql) e validada em banco isolado. As demais alterações acrescentam estruturas à base existente. Não remover tabelas em uso nem sobrescrever produção com a cópia. O pacote de retorno do site corresponde ao commit `222fb310c22a0a7ca97e7832e4a8f02c47880f8b` e teve 193 arquivos conferidos.

## Atendimento e campanhas

Em banco isolado, duas contas fictícias comprovaram que a origem é preservada quando outra conta teve atividade mais recente. O serviço recusa uma origem indisponível e uma nova conversa com mais de uma conta saudável sem origem selecionada. Com uma única opção saudável, a atribuição inicial é automática. A consulta ao conector da Hárpia independe de qualquer sessão da referência.

O módulo de Públicos usa fila persistente por operador com permissões de CRM e Inbox, histórico de 30 campanhas por conta, até 500 contatos únicos, até 50 frases e 50 intervalos, pausa, retomada e cancelamento. As rodadas dependem da aba aberta. Nenhuma tarefa externa é iniciada durante a migração. Uma entrega sem confirmação exige revisão antes de continuar. O teste local comprovou exclusividade da reserva, rejeição de repetição, isolamento de cliente e cancelamento. Os testes de lógica não acionam o WhatsApp. Permanece pendente a validação ponta a ponta do transporte real depois do pareamento.

## Editor do Salesbot e anexos da Inbox

O simulador conserva a tela de telefone da referência, com os tipos de bloco da Hárpia. O teste no navegador usou o editor com cinco blocos em memória e conexões externas bloqueadas. Zoom de 100% a 110%, retorno, centralização, copiar e colar aumentaram a contagem de blocos de cinco para seis. Excluir a cópia restaurou os cinco e a indicação de fluxo válido. O botão “Quero ver” abriu a pausa de um minuto. “Pular espera e avançar” exibiu a segunda mensagem e concluiu o fluxo. “Rodar novamente” e “Agora não” encerraram pela outra saída. O ensaio não disparou o bot de produção. O conteúdo copiado fica na memória do editor enquanto o módulo está aberto. O simulador informa quando uma regra requer dados cadastrais reais ou serviço externo.

O código de anexos conserva o caminho e o bucket na leitura e na escrita. A abertura de uma mídia armazenada usa a sessão atual e o bucket privado da Hárpia, inclusive quando um link histórico expirou. Há seletor de emoji, descarte de gravação, reprodução de áudio, imagem ampliada e opção de tentar novamente. A consulta agregada encontrou zero anexos no banco. Não foi enviado arquivo ao serviço real. Os testes locais verificaram a recuperação do caminho e a recusa de outros projetos ou buckets.

A suíte de 26 testes cobre vínculos do editor, simulação, anexos, gatilhos, campanhas e cálculos imobiliários. O teste do simulador é independente da verificação de execução do servidor e do WhatsApp.

## Regras por etapa

- Na sessão local autenticada, a ação Criar tarefa exibiu as condições Sem tags e Venda em conjunto. O modo personalizado permitiu dois períodos, com seleção de sábado apenas no segundo. Remover o primeiro manteve sábado marcado. A remoção da outra condição preservou Sem tags. Cancelar fechou o formulário sem gravar regra nem iniciar ação.
- A função `automation-event-worker` da Hárpia foi atualizada de v12 para v13. A versão baixada após publicação corresponde ao código local. A política de autenticação foi preservada. A fila e a coleção de automações estavam vazias antes da publicação. O teste das regras usou entradas sintéticas na função de correspondência, sem invocar o processamento de produção.
- As condições são cumulativas. Períodos válidos são alternativos e admitem passagem da meia-noite. Regras novas usam os dados cadastrais da Hárpia. Horários personalizados usam o fuso da organização. A valoração usa o campo de valor do lead. As fontes na lista correspondem às origens existentes nos cadastros.
- Para reversão, o código anterior do worker corresponde ao arquivo `supabase/functions/automation-event-worker/index.ts` do commit `88e8f8e218ffdf8c00ec61a475bbc314f55403f5`. Preservar a política de autenticação original ao reimplantar. O mecanismo de compatibilidade bloqueia no worker antigo os gatilhos com regras novas para evitar disparos sem filtro. Reativar a versão compatível antes de reabrir a edição desses gatilhos.

## Entrada independente na Railway

O domínio gerado pela Railway pertence ao serviço `harpia-crm` no ambiente de produção. A publicação não altera o DNS do domínio institucional, a titularidade ou a configuração do conector. A rota de saúde é [/healthz](https://harpia-crm-production.up.railway.app/healthz). Os acessos sem sessão ao painel levam ao login. Os endereços da interface que respondem com HTML não comprovam a autorização nem o funcionamento de cada ação. A sessão autenticada de verificação local e uma sessão de produção no novo domínio são independentes.

O cartão de acesso, os campos e a exibição de senha usam os componentes da referência com a identidade da Hárpia. O ensaio de login sem credenciais conferiu a navegação entre acesso e recuperação sem solicitar e-mail. O botão de retorno leva ao site institucional. A área do cliente tem rota própria protegida. O menu mantém os quatro serviços ocultos e direciona Empreendimentos ao catálogo publicado. Não houve alteração das senhas nem cadastro em nome de terceiros.

## Cabeçalho do funil

A comparação com a referência aberta identificou a falta dos totais e do seletor “Abrir em”. Na Hárpia, a sessão autenticada local exibiu os três indicadores e o seletor. A escolha da última opção persistiu ao recarregar. A seleção foi devolvida a “Primeira etapa” e conferida novamente após recarregar. A preferência é local ao navegador, por operador e funil. Valores e etapas são da própria Hárpia. As larguras dos controles variam com o conteúdo de cada organização.

## Revisão da navegação e capturas

Na revisão visual, a página Configurar passou a ter uma única ação Sair. Na sessão interna da Hárpia, o acesso a Configurações avançadas abriu os links permitidos para Gatilhos e Execuções. Ambos abriram as próprias rotas e o retorno a Salesbot abriu a Central de Automações. O cabeçalho da referência substitui a faixa antiga da listagem. O sino de notificações abre junto com o menu inferior, separado do botão de recolher. O campo Buscar bot tem espaço reservado à lupa. Nenhum erro da aplicação foi registrado durante essa conferência.

As imagens identificadas como locais usam a sessão autorizada na origem de validação. O filtro temporário “Demonstração Hárpia” retira nomes e contatos das imagens do Funil e de Clientes. Na Inbox o recorte mostra apenas filtros e a ação de abrir conversa. As capturas de entrada e cadastro na Railway são anteriores à autenticação. Uma captura ou resposta HTTP isolada não comprova o ciclo dentro da conta de cliente.