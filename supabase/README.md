# Ligar a nuvem (Supabase) — preparado, aguardando o Allan

**Status: não ligado.** `web/config.js` está com `SUPABASE_URL` e
`SUPABASE_KEY` vazios de propósito: sem isso o app funciona só no aparelho e
nenhuma conta é criada. Não inventar credenciais.

Bloqueio conhecido: token do Supabase inválido (401) e limite de **2 projetos
grátis** já atingido. Pausar/apagar um projeto existente é decisão do Allan.

## Menor passo do Allan (destrava o resto)

1. Entrar no Supabase e liberar 1 vaga (pausar um projeto que não usa) **ou**
   autorizar qual projeto pausar.
2. Criar o projeto `meu-caixa` na região São Paulo (sa-east-1) e guardar a
   senha do banco no cofre (nunca no chat/repositório).
3. Passar só os valores **públicos**: Project URL e chave publishable
   (`sb_publishable_...`). A chave `service_role`/secret nunca vai para o site.

## Depois disso (Muse faz)

1. SQL Editor: rodar `migrations/001_base.sql` inteiro; abrir o Security
   Advisor e corrigir o que ele apontar.
2. Auth → URL Configuration: Site URL `https://meu-caixa-sand.vercel.app` e
   Redirect URLs com o mesmo domínio. Auth → Providers → Email: confirmar
   e-mail ligado e senha mínima de 8 caracteres.
3. Colar URL + chave publishable em `web/config.js`, publicar e testar com
   **2 contas fictícias**: cada uma só vê os próprios dados (RLS), aceite de
   termos registrado, exportar e excluir conta funcionando.
4. Admin: inserir o `user_id` do Allan na tabela `admins` (SQL Editor).
5. Google (opcional, depois): criar o cliente OAuth Web no Google Cloud,
   colar ID/segredo no Supabase e só então `GOOGLE:true` em `web/config.js`.

## Cobrança (só bem depois, fora deste passo)

Funções `functions/assinatura` e `functions/asaas-webhook` são sandbox e não
foram testadas contra o Asaas. Segredos (`ASAAS_API_KEY`,
`ASAAS_WEBHOOK_TOKEN`, `APP_ORIGIN`) vão nos secrets das Edge Functions,
nunca no repositório. Vendas só após sair do Vercel Hobby, revisar os textos
legais com advogado e preencher os dados da empresa em `web/config.js`.
