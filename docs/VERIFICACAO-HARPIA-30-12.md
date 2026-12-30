# Hárpia Patrimonial · validação de 30/12/2026

**Aceite parcial**. [Entrada principal](https://crm.harpiapatrimonial.com/auth) · [Cadastro de cliente](https://crm.harpiapatrimonial.com/cadastro) · [Login do cliente](https://crm.harpiapatrimonial.com/entrar)

O [inventário de rotas e ações](./MAPA-ROTAS-E-ACOES.md) registra a implementação de referência disponível em 28/12. A comparação deste ciclo usou esse inventário e o código da Hárpia. O repositório de site da referência acessível pelo conector tem apenas a branch do site estático. A leitura das abas autenticadas de ambos os CRMs foi negada pelo navegador. Não foi feita tentativa de contornar a restrição.

## Conferência do fluxo

| Área | Implementação conferida | Alcance da verificação |
|---|---|---|
| Entrada | O redirecionamento de /auth espera o perfil da sessão. Clientes vão a /cliente mesmo se houver um destino de equipe na URL. A equipe mantém o retorno interno. Links para entrar e criar conta de cliente ficam na tela comum. | Regras e renderização isoladas. Sem alteração em usuário ou senha. |
| Cadastro | /cadastro coleta nome, e-mail, WhatsApp e senha. O retorno da confirmação aponta a /cliente na origem do cadastro. O formulário usa o Supabase da Hárpia e a função public-lead-ingest. | Campos, normalização e permissões do cliente avaliados isoladamente. NÃO VERIFICADO o ciclo real de criar, confirmar e-mail, reentrar, salvar e bloquear acesso administrativo em produção. |
| Dashboard | Personalizar painel, configurar indicador, remover com opção de desfazer e salvar a contagem de indicadores. O último indicador é protegido. | Preferências no navegador por operador. A evidência móvel de 29/12 comprova o painel anterior autenticado. Falta a conferência visual nesta revisão. |
| Funil | O resumo, a lista e o Kanban incluem os contatos sem etapa do funil selecionado. O modo de consulta não permite arrastar. A preferência de ordem dos funis vale para o operador neste navegador. | Dois contatos no período de 90 dias e nenhum em 30 dias. Um contato em funil ativo sem etapa. Nenhum lead foi movido. |
| Gatilhos | Duplicar abre uma cópia editável. A cópia exige salvamento, gera uma nova identificação para webhook de entrada e não inclui aplicação retroativa. Remover pede confirmação. | Testes isolados do rascunho. Nenhum gatilho de produção foi disparado. |
| Inbox e SalesBot | Marcar resolvido e reabrir, editar rascunho por ditado local, importar novamente o mesmo JSON e exportar bot. | O ditado exige reconhecimento local pt-BR disponível no navegador. Sem suporte, a interface orienta o uso do teclado. Nenhum pareamento ou envio real. |
| Imóveis | Cadastro, edição, ativação, pausa, encerramento e exclusão condicionada às permissões. | Contagens preservadas. NÃO VERIFICADO o ciclo de edição real de um imóvel. |
| Condomínios | Contratos, encargos, atrasos, inadimplência, lançamentos, repasses previstos, manutenção e controle de seguro. | Testes de cálculo de vencimentos, reajuste, encargos e repasses. Emissão de apólice e split bancário dependem dos provedores. |
| Agenda | Novo compromisso abre o formulário de evento. Agendar post mantém o planejamento interno. | Publicação automática Meta desativada. |
| Públicos | Filtros, públicos salvos, prévia e histórico de campanhas. | Testes de rotação, interrupção e retomada sem envio. Relatório detalhado por destinatário e acesso à conversa a partir dele pendentes de comparação. |
| Configurações | Preferências e permissões de usuário, notificações. | Testes do serviço de preferências. NÃO VERIFICADO o uso visual autenticado dos módulos nesta revisão. |

## Implantação e evidências

- [Revisão 321f028cd](https://github.com/ruanmeloandrade-alt/harpia-patrimonial/commit/321f028cd9b82fc3abd6e5c993bef63528deea3a) publicada no [serviço do CRM](https://railway.com/project/df093420-1742-4671-8240-a783e5b1a479/service/b3f52cf1-3e16-45ab-b216-6afa15e6cb9b?environmentId=688dbea3-af0d-48f6-ab97-1d96708cebb7). Deploy `9cb36c3b-b455-4d36-b4af-550d33329124` com estado SUCCESS. O processo registrou “Hárpia CRM disponível” às 17h08 UTC. Uma réplica ativa, nenhuma em falha, certificado válido e nenhuma operação pendente após a troca. A revisão de retorno permanece disponível.
- Consulta agregada após a publicação confirmou 7 usuários, 7 perfis, 7 identidades, 3 perfis de cliente, 3 imóveis, 48 mídias, 196 objetos em 6 buckets. Dois leads, um sem etapa. Não houve mudança nessas contagens.
- O [Dockerfile do CRM](../Dockerfile) condiciona o pacote à checagem TypeScript, aos testes de componentes, às regras de acesso e ao teste HTTP local de 21 rotas. A consulta dos registros do novo build não trouxe as linhas detalhadas. A verificação direta de HTTP no domínio após a troca também fica pendente. As evidências de execução e disponibilidade são do processo e do serviço.
- Sete cenários adicionais executaram o formulário de cadastro com adaptadores isolados. Foram conferidos cadastro imediato, confirmação pendente, telefone inválido, conta duplicada, senha curta, indisponibilidade da sincronização e retorno ao catálogo. Nenhuma chamada externa ou criação de conta foi realizada.

- Na janela iniciada em 30/12 às 15h UTC, antes da troca, a Hárpia registrou respostas HTTP 200 para autenticação, leitura do CRM, catálogo e Inbox. O domínio definitivo também registrou sucesso em /auth e /api/crm/resumo. Esses resultados precedem a nova revisão.
- Dos 46 testes locais de lógica, 15 cobrem perfis, destino após login, validação dos dados do cadastro, totais do funil, ordenação, cópia de gatilhos e edição do rascunho de ditado. Outros 16 verificaram campanhas, editor e conexões do SalesBot, anexos e financeiro de condomínios. Mais 3 cobriram preferências, 6 a execução simulada do SalesBot e 6 regras de gatilho. As dependências TypeScript foram carregadas em memória pelo Node 24.
- A versão anterior da aplicação, e0e684ed, estava disponível para retorno no deploy 3186a476-5d84-409d-a840-ee42e2456ed9. As diferenças entre a versão e a base f3c6ae4a eram documentação e normalização da data de uma migração. A igualdade de conteúdo do SQL e das instruções de compilação foi conferida após normalizar a data.
- A revisão é exclusiva do serviço CRM. O conector WhatsApp, o site institucional, o banco, as funções de produção e as integrações externas ficaram sem alterações. O navegador bloqueou a leitura antes de qualquer ação. Não há capturas novas nem cadastro de cliente criado neste ciclo.
