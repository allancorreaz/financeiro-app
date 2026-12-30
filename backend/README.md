# Backend antigo (Pluggy) — arquivado, não publicado

**Status: arquivado/em desenvolvimento. Não está no ar e não é usado pelo Meu Caixa (`web/`).**

Era um serviço pessoal de usuário único (FastAPI + SQLite + Pluggy) para leitura
automática de banco. Não tem contas individuais nem isolamento por usuário:
**não publicar como está** para mais de uma pessoa. O caminho de contas
individuais é o Supabase com RLS (`supabase/migrations/001_base.sql`).

Antes de qualquer uso futuro:

1. Rodar `pip-audit` e atualizar as dependências (os pisos em
   `requirements.txt` já excluem o starlette vulnerável conhecido).
2. Preencher `.env` a partir de `.env.example` (nunca commitar o `.env`).
3. Webhook só aceita assinatura válida (sem segredo, recusa tudo).
4. Documentação interativa (`/docs`) desligada; `/health` não expõe ambiente.
