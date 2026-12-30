# Hárpia Patrimonial · validação do CRM em 30/12/2026

**Publicado com conferência visual final pendente.** [Entrada oficial](https://crm.harpiapatrimonial.com/auth) · [Revisão fab01b25e](https://github.com/ruanmeloandrade-alt/harpia-patrimonial/commit/fab01b25e1493a33e24878bc659d64412738cac5) · [Versão anterior e evidências](./VERIFICACAO-HARPIA-30-12.md)

## O que a comparação autenticada já confirmou

A conferência do chat principal na versão anterior, 321f028cd, validou o acesso aos dois CRMs, os menus principais, a abertura de Inbox e Automações, os formulários Novo compromisso e Novo lead, Kanban e Lista, Novo cliente, Automações e Gestor de CRM. O catálogo e a gestão de condomínios da Hárpia abriram com ações para criar catálogo, imóvel avulso e condomínio. A versão atual preserva esses módulos. Os três pontos abaixo foram corrigidos com base nas divergências observadas.

| Tela | Alterações e verificação |
|---|---|
| [Visão comercial](https://crm.harpiapatrimonial.com/dashboard) | Contatos, vendas, conversão, receita, comissões e ROAS. O editor permite vincular os dados financeiros a campos próprios. Da entrada ao fechamento inclui etapas, contatos sem etapa e média de tempo até a etapa ganha quando existe data no histórico. Etiquetas e Campos personalizados têm seletores e detalhamento de contatos. Imóveis e os demais indicadores permanecem disponíveis. |
| [Públicos](https://crm.harpiapatrimonial.com/crm/publicos) | Novo público inclui status, nome, datas, valores, funil, etapa, múltiplas tags, origem, responsável, tarefas, campos personalizados, empresa, produto, conversa e contato disponível. Calcular mostra a prévia e a deduplicação dos números. Se a seleção mudar, o formulário bloqueia a criação até o recálculo. Sem os vínculos exigidos pelo filtro, a seleção fica bloqueada. |
| [Configurar](https://crm.harpiapatrimonial.com/configurar) | OpenAI aparece na tela principal e em Integrações conforme as permissões. Uma conexão nova exige chave própria, validação de modelos, escolha do modelo e confirmação de gravação no cofre. O teste de resposta exige permissão de execução e uma confirmação explícita de possível custo. Nenhuma integração anterior é selecionada automaticamente. |

## Critérios de cálculo

O período comercial usa a data de criação do contato e o horário de Brasília. O status deriva das etapas de venda da Hárpia. Receita e comissões somam apenas vendas ganhas do período. O ROAS divide a receita pelo investimento de mídia atribuído aos contatos desse período. Cada contato precisa de valor de custo, inclusive zero quando aplicável. A origem pode ser o campo personalizado escolhido pelo operador. A receita também admite o valor do negócio ganho quando selecionado expressamente. Faltando valores, ou em caso de gasto zero para o ROAS, o painel mostra “Sem dados”. A consulta agregada inicial não identificou valores financeiros nas origens dos dois contatos.

Os filtros de empresa consideram dados da origem e campos de empresa, razão social ou CNPJ. O produto é verificado nos vínculos de imóveis e produtos do CRM. O filtro de conversa exige permissão da Inbox e considera a última mensagem válida e o estado de resolução. A seleção de público e o cálculo não disparam campanhas.

## Evidência técnica

- O deploy `3756b211-e619-4928-98e0-042b5d347911` foi concluído com sucesso. A Railway registrou o processo do CRM às 17h25 UTC. O domínio oficial foi verificado, com DNS propagado e certificado TLS válido. Uma réplica online e nenhuma em falha. Nenhuma alteração pendente ou preparada. A revisão anterior `321f028cd` segue disponível para retorno pelo deploy `9cb36c3b-b455-4d36-b4af-550d33329124`.
- A imagem passou na checagem TypeScript, em **75 testes Node** sem falhas nem casos ignorados, na compilação Vite e no ensaio HTTP local de 21 rotas, quatro redirecionamentos, duas APIs protegidas e arquivos estáticos. O build também confirmou 31 verificações dos executores isolados, 17 do transporte, 11 de componentes da Inbox e oito em PostgreSQL temporário.
- Entre os 75 testes há 15 novos de lógica comercial, filtros e conexão exclusiva e três de renderização isolada. Testes em memória exercitaram seleção de campo, abertura das configurações, salvar e detalhar, prévia, alteração e recálculo de público, abertura e cancelamento da conexão e bloqueio do teste sem chave.
- O Supabase permaneceu com sete usuários, sete identidades, sete perfis, três imóveis, 48 mídias e 196 objetos. Nenhum público ou perfil de IA foi criado no ensaio. A consulta de registros da Hárpia não identificou chamadas às funções da OpenAI na janela de verificação. O serviço do WhatsApp continua na implantação anterior. Sem conexão, envio ou alteração da Meta.

## Limites

**NÃO VERIFICADO** nesta revisão o acesso visual autenticado no domínio, a criação de uma conta real de cliente e as operações de escrita em produção. A política de leitura do navegador deste chat foi respeitada. A conferência HTTPS é da configuração e do certificado da Railway. A resposta de uma nova requisição externa à revisão atual não foi observada durante a verificação. O funcionamento com uma chave real da OpenAI depende de configuração e futura chamada autorizada. Nenhuma chamada de IA foi feita.
