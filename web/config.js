'use strict';
/* ÚNICO lugar de configuração. Só valores PÚBLICOS aqui: nunca service_role nem chave do gateway. */
const CFG={
 SUPABASE_URL:'',           // Project Settings > API > Project URL
 SUPABASE_KEY:'',           // chave publishable (sb_publishable_...)
 GOOGLE:false,              // true depois de configurar o provedor Google no Supabase
 VENDAS_ABERTAS:false,      // só ligar após sair do plano Hobby, revisar textos e testar o gateway
 VERSAO_TERMOS:'2026-12-28-rascunho',
 EMPRESA:{nome:'[PREENCHER: nome/razão social]',doc:'[PREENCHER: CNPJ]',endereco:'[PREENCHER: endereço]',email:'[PREENCHER: e-mail de contato]'},
 PLANOS:[ /* proposta */
  {id:'gratis',nome:'Grátis',mensal:0,anual:0,itens:['Contas, cartões, lançamentos, orçamentos e objetivos','Gráficos, relatórios e agente por regras','Importar e exportar os seus dados']},
  {id:'essencial',nome:'Essencial',mensal:990,anual:9900,itens:['Tudo do Grátis','Conta na nuvem e sincronização entre aparelhos']},
  {id:'completo',nome:'Completo',mensal:1690,anual:16900,itens:['Tudo do Essencial','Suporte prioritário','Ajuda para migrar sua planilha']}
 ]
};
