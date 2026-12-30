# Meu Caixa: etapas e checklist

Legenda: ⬜ pendente · 🔄 em andamento · ✅ feito e testado · 🟡 feito, sem teste completo · 👤 depende do Allan

Para continuar depois: retome na primeira etapa sem ✅. Atualize este arquivo a cada etapa (commit + push + verificação).

**Resultado em 30/12/2026: PENDÊNCIAS.** CSP sem unsafe-inline, logs removidos do repo público, consentimento via RPC e limite por IP (33 testes de banco). Não abrir cadastro nem vender ainda.

## Etapas
1. 🟡👤 Conta: código, SQL e RLS prontos e testados localmente (28 testes de banco e 30 no navegador, com Supabase simulado). Falta criar o projeto Supabase (limite de 2 grátis atingido) e rodar o verificador de segurança.
2. 🟡 Conformidade: textos em rascunho, banner, exportar, excluir conta. Falta advogado, dados da empresa e conferir CDC/Decreto 7.962 na fonte oficial.
3. ✅ Importar e Exportar (ida e volta testada; OFX perde categoria e tipo de transferência)
4. 🟡 Preços: proposta em web/config.js. Limites por plano NÃO são aplicados pelo app.
5. 🟡👤 Cobrança: painel, bloqueio no servidor e webhook (regra testada no banco). Funções do Asaas NÃO testadas (sem conta/chave).
6. ✅ Apresentação e celular (testado em 360/390 px no Chromium; falta iPhone real)
7. ✅ PDF: docs/Meu Caixa apresentacao.pdf
8. 🟡 Checklist abaixo

## Para ligar a nuvem (👤, nesta ordem)
1. Liberar 1 vaga no Supabase (pausar um projeto é decisão sua) e criar o projeto `meu-caixa` em São Paulo.
2. SQL Editor: rodar supabase/migrations/001_base.sql; depois rodar o Security Advisor.
3. Colar URL e chave publishable em web/config.js; em Auth, definir Site URL e exigir senha de 8+.
4. Login Google: no Google Cloud, criar um "ID do cliente OAuth (Web)"; depois colar no Supabase e pôr GOOGLE:true.
5. Admin: inserir seu user_id na tabela admins.
6. Venda (só depois): sair do Vercel Hobby (ex.: Cloudflare Pages, confirmar termos), conta Asaas sandbox, publicar as funções e os segredos.

Taxas vistas em 28/12: Asaas sem mensalidade, Pix recebido R$ 1,99, cartão à vista R$ 0,49 + 2,99% (cópia da página de 27/10). Mercado Pago: não consegui abrir.

## Checklist (✅ feito e testado · 🟡 parcial/sem teste completo · ⬜ pendente · 👤 depende de você)
### Conteúdo e conversão
- ✅ título claro · ✅ botão no topo · ✅ botão fixo no celular · 🟡 obrigado (formulário só aparece com Supabase)
- ✅ FAQ · 👤 depoimentos reais (nenhum; sem seção falsa) · 👤 contato/endereço (marcados [PREENCHER]) · ✅ 404
### Visual e celular
- 🟡 logo/cores/fontes (usei a identidade atual) · ✅ 390, 768 e 1366 px sem rolagem lateral (Chromium) · ✅ botões de 44 px ou mais nas pílulas
- 🟡 contraste sem medição formal · ✅ teclado em menu (foco entra, Tab fica dentro, Esc volta) · ✅ animações leves · ✅ ícone
### Velocidade
- ✅ conteúdo principal 0,9 s (apresentação) e 1,4 s (app), rede/CPU reduzidas, servidor local · ✅ sem salto (CLS 0) · 🟡 imagens sem compressão extra
### Google e IAs
- ✅ título/descrição · 🟡 um H1 nas páginas públicas (o app usa títulos H2) · ✅ alt · ✅ prévia ao compartilhar
- ✅ sitemap · 👤 enviar no Search Console e Bing · ✅ robôs liberados · 🟡 dados estruturados do app (empresa depende do CNPJ) · 👤 Google Meu Negócio
### Segurança
- ✅ HTTPS e cabeçalhos (CSP sem unsafe-inline desde 30/12/2026) · ✅ sem senha/chave no repositório e histórico · 🟡 validação e limite no servidor (SQL testado, não publicado; sem captcha)
- ✅ site sem bibliotecas externas · 🟡 backend/ arquivado e não publicado; pisos de dependência fora do starlette vulnerável, rodar pip-audit antes de qualquer uso · ✅ arquivos internos inacessíveis · 👤 2FA · ⬜👤 backup do banco (grátis não tem automático) · 👤 alerta de queda
### Privacidade e lei
- 🟡 política/termos (rascunho) · ✅ Aceitar/Rejeitar iguais · ✅ medição só após aceite · ✅ só dados necessários
- 🟡 aceite com data/hora e logs de 6 meses (testados no banco local) · ✅ fontes próprias com licença · 👤 CNPJ · 🟡 preço total e 7 dias (textos)
### Entrega
- 👤 domínio: comprar no Registro.br e adicionar em Vercel → Settings → Domains (nada comprado) · 🟡 Web Analytics ativado; conferir se chegam visitas
- ✅ botões testados antes de publicar; no ar conferi páginas e cabeçalhos · ✅ créditos · ✅ código no GitHub (sem senhas)

## Atenção
- O repositório é público: os logs do backend foram removidos em 30/12/2026 (o histórico antigo ainda os contém; era só um caminho local, sem segredo).
