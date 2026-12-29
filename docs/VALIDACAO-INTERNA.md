# Hárpia — validação do sistema interno

Corte de 29/12/2026. A versão do CRM na Railway é privada, com publicação separada do site público. A entrada pública continua apontando para o sistema anterior. Não liberar a troca até a validação das diferenças abaixo.

## Cobertura

O [mapa de rotas e ações](MAPA-ROTAS-E-ACOES.md) separa a árvore de rotas gerada, as regras de acesso do servidor e os textos encontrados estaticamente em cada grupo. Uma coincidência de texto não prova equivalência de comportamento. A inspeção visual utilizou a referência autenticada e a aplicação local da Hárpia com acesso autorizado ao próprio projeto. Os testes de escrita usaram somente a restauração local, salvo a importação idempotente do catálogo publicado. Não foram copiados dados de clientes ou configurações de conta da referência.

| Área | Verificação efetuada | Pendência de aceite |
|---|---|---|
| Acesso e navegação | Sessão interna da Hárpia, menu, rotas diretas e retorno de erro sem autenticação na API protegida | Nova sessão pela entrada pública definitiva e conta comum de cliente após a troca |
| Dashboard | Seleção de período, sincronização, exportação e edição de indicadores | Comparações e detalhamento avançado de indicadores |
| Pipeline | Seleção de funil, abertura de novo funil, novo cliente, etapa e gestor do CRM. Catálogo de 12 gatilhos, busca e abertura de Criar tarefa com cancelamento | Editor de condições, períodos e efeitos de cada ação por etapa |
| Clientes | Abertura da lista, formulário de cliente e duplicatas | Operações destrutivas e mesclagem não executadas |
| Salesbot | Central, busca, importação, criação, colunas de execução e seletor de 11 blocos no código. Três testes de ligação, ciclos e proteção de saídas | Editor completo, gatilhos e execução completa com equivalência à referência |
| Inbox | Abas, seleção em massa, fechar selecionadas e nova conversa. Leitura, etiquetas e fechamento no banco isolado | Gaveta, mídia, reações e agrupamentos. Sem envio real |
| Públicos | Atualização e modal de criação, filtros e prévia. Persistência e permissões na cópia | Disparo em massa limitado à prévia. Aprovação, agenda, execução e histórico pendentes |
| Agenda | Tarefa, reunião, visita e abertura de Agendar post. Alternância de formatos e retorno sem upload. Gravação e arquivamento isolados | Upload de mídia em ambiente dedicado. Publicação na Meta fora desta etapa |
| Configurar | Geral, 14 campos de horário, duas opções de notificações, áreas avançadas e abertura de WhatsApp Web com consulta autenticada | Verificar recebimento de avisos no navegador, recuperação de sessão após autorização e recursos ausentes de gestão por conta |
| Tutoriais | Lista e abertura de novo módulo. Permissões e validação de URL na cópia | Conferência do ciclo de edição de aulas no navegador |
| Imóveis | Três imóveis publicados e 48 imagens preservadas. Catálogo e detalhes na entrada pública em computador e celular. Importação repetida e edição na cópia | Confirmar edição por operador no domínio final |
| Condomínios | Abertura de cadastro. Unidades, ocorrências, contratos e lançamentos na cópia. Testes de vencimento, reajuste, atraso e repasse | Homologar regras com operação. Cobrança, split bancário e emissão de apólice não foram ativados |

O cálculo local de atraso usa juros simples e mês de 30 dias. O reajuste anual usa a taxa informada no contrato. Liquidação contábil e controle de seguro não movimentam dinheiro nem emitem apólices.

## Isolamento e reversão

- A fonte do CRM é o repositório da Hárpia no branch `migration/harpia-lf3-20261229`. O serviço `harpia-crm` usa o projeto Hárpia na Railway. O conector `harpia-patrimonial` continua separado, com WhatsApp Web via Baileys. A abertura do painel só lista sessões. Sem pareamento ou envio.
- O servidor limita a conexão da aplicação ao Supabase da Hárpia. Autenticação, permissões, Storage, funções e banco pertencem a esse projeto. As rotas em comum com a referência descrevem a navegação. Não há compartilhamento de usuários, arquivos ou integrações.
- Restauração lógica local em PostgreSQL compatível 17.5 a partir de captura protegida pelo usuário do Windows. Conferidos 95 tabelas, 28.032 registros, 207 chaves, 87 chaves estrangeiras, 174 verificações, 178 políticas, 7 usuários, 7 identidades, 7 perfis, 196 objetos em 6 buckets e fontes de 32 funções. Sem divergência de linhas ou de identidades. Sem disparo de tarefas externas. Esse ensaio não inicia o servidor de autenticação, nem executa as funções externas restauradas.
- Para reversão da aplicação, retornar o serviço privado ao deploy anterior confirmado na Railway. O site e o conector permanecem independentes. As migrações são aditivas. Não remover tabelas em uso nem sobrescrever produção com a cópia. O pacote de retorno do site corresponde ao commit `222fb310c22a0a7ca97e7832e4a8f02c47880f8b` e teve 193 arquivos conferidos.
