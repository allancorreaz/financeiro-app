# Meu Caixa

**Status: em desenvolvimento.** PWA publicado para uso/testes em
https://meu-caixa-sand.vercel.app — hoje os dados ficam **somente no aparelho**
(sem conta). Conta individual com sincronização (Supabase + RLS) está
preparada no código, mas **ainda não ligada**: falta criar o projeto Supabase
(ver [supabase/README.md](supabase/README.md)). Não abrir cadastro nem vender
ainda: textos legais são rascunho e faltam dados da empresa.

Controle financeiro pessoal em PWA: contas, cartão, orçamentos, objetivos,
relatórios, gráficos, importação OFX/CSV e um agente por mensagem que funciona
com regras no próprio aparelho, sem IA paga.

![Prévia do Meu Caixa (dados fictícios)](docs/previa.png)

- App: pasta `web/` (HTML e JavaScript puro, sem build; CSP sem `unsafe-inline`)
- Nuvem preparada: `supabase/` (esquema com RLS por usuário e funções de cobrança em sandbox, não testadas contra o gateway)
- `backend/` (FastAPI + Pluggy) é o serviço antigo de usuário único: **arquivado, não publicado** — ver `backend/README.md`
- Privacidade, termos e cookies: `web/privacidade.html`, `web/termos.html`, `web/cookies.html` (banner Aceitar/Recusar/Personalizar; medição só após aceite)
- No iPhone: abrir no Safari → Compartilhar → Adicionar à Tela de Início
- Faça backup em **Importar e Exportar**: apagar os dados do navegador apaga os lançamentos locais

O que falta: [PENDENCIAS.md](PENDENCIAS.md) · etapas: [CHECKLIST.md](CHECKLIST.md)

Desenvolvido por [Allan Correa](https://www.contatoallancorrea.com.br/).
