# Meu Caixa

**Status: em desenvolvimento.** O Meu Caixa (PWA) está publicado para uso/testes; a leitura automática do banco (Financeiro App) ainda não está ligada. Privacidade, termos e cookies: `web/privacidade.html`, `web/termos.html`, `web/cookies.html`.

Controle financeiro pessoal em PWA: contas, cartão, orçamentos, objetivos, relatórios, gráficos, importação OFX/CSV e um agente por mensagem que funciona com regras no próprio aparelho, sem IA paga.

![Prévia do Meu Caixa (dados fictícios)](docs/previa.png)

- App: pasta `web/` (HTML e JavaScript puro, sem build)
- Os dados ficam somente no aparelho; faça backup em **Dados**
- No iPhone: abrir no Safari → Compartilhar → Adicionar à Tela de Início
- A pasta `backend/` (FastAPI + Pluggy) continua para a leitura automática do banco, ainda não ligada ao app

O que falta para finalizar: [PENDENCIAS.md](PENDENCIAS.md).

Desenvolvido por [Allan Correa](https://www.contatoallancorrea.com.br/).

---

# Financeiro App

App pessoal de gestão financeira que puxa automaticamente extrato do Inter e fatura do Nubank (incluindo cartão adicional) via Open Finance (Pluggy), hospedado gratuitamente numa VM Oracle Cloud.

Documentação completa de arquitetura, segurança e decisões: veja `PLANO.md` (na raiz do projeto/outputs).

## Rodando localmente (antes de ir pra VM)

```
cd backend
cp .env.example .env
# preencher .env com Client ID/Secret da Pluggy (dashboard.pluggy.ai)

docker compose up --build
```

Testar:
```
curl http://localhost/health
```

Sincronizar manualmente (sem esperar webhook):
```
curl -X POST http://localhost/sync -H "Authorization: Bearer SEU_API_ACCESS_TOKEN"
```

Ver contas:
```
curl http://localhost/contas -H "Authorization: Bearer SEU_API_ACCESS_TOKEN"
```

## Deploy em produção (VM gratuita)

Ver `backend/scripts/deploy_oracle.md` para o passo a passo completo.

## Estrutura

```
financeiro-app/
├── backend/
│   ├── app/
│   │   ├── main.py            # ponto de entrada FastAPI
│   │   ├── config.py          # variáveis de ambiente
│   │   ├── database.py        # conexão SQLite
│   │   ├── models.py          # tabelas: Conta, Transacao, SyncLog
│   │   ├── pluggy_client.py   # chamadas pra API da Pluggy
│   │   ├── sync_service.py    # lógica de sincronização
│   │   └── routes/
│   │       ├── contas.py      # endpoints de consulta + sync manual
│   │       └── webhook.py     # recebe avisos automáticos da Pluggy
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── Caddyfile              # HTTPS automático via Let's Encrypt
│   ├── .env.example
│   └── scripts/deploy_oracle.md
└── README.md
```

## Próximo passo: app Expo (iOS)

Ainda não criado. Vai consumir os endpoints `/contas` e `/transacoes` deste backend.

