# Projeto: App de Gestão Financeira Pessoal (Inter + Nubank)

## 1. Visão geral

Objetivo: puxar automaticamente extrato do Inter (conta PF) e fatura do Nubank (incluindo cartão adicional) via Open Finance, guardar tudo num banco local, e visualizar num app iOS feito em Expo/React Native.

**Custo total: R$ 0.** Todos os componentes abaixo têm camada gratuita permanente (não é trial).

| Componente | Ferramenta | Custo |
|---|---|---|
| Conexão bancária (Open Finance) | Meu Pluggy | Grátis, uso pessoal, sem prazo de expiração |
| Backend | Python (FastAPI) rodando na sua própria máquina | Grátis |
| Banco de dados | SQLite (arquivo local) | Grátis |
| App | Expo (React Native) | Grátis |
| Hospedagem do backend | Seu PC/Raspberry Pi, sem precisar de nuvem paga | Grátis |

Não tem pegadinha de "grátis até tal limite de uso comercial" — o Meu Pluggy é explicitamente separado do produto comercial da Pluggy exatamente pra evitar isso.

## 2. Segurança — como isso fica protegido

Esse é o ponto mais importante, então vou detalhar por camada:

### 2.1 Você nunca guarda senha de banco
A Pluggy usa o fluxo oficial de Open Finance regulado pelo Banco Central: você autoriza a conexão dentro do app do próprio banco (Inter, Nubank), e a Pluggy nunca vê nem armazena sua senha — ela é uma Iniciadora de Transação de Pagamento licenciada pelo BACEN, sujeita a auditoria. O que o seu backend guarda é só um token de acesso (itemId) que dá permissão de LEITURA, revogável a qualquer momento direto no app do banco.

### 2.2 Onde ficam os segredos (Client ID/Secret da Pluggy)
- Nunca no código-fonte. Sempre em variável de ambiente (`.env`), com esse arquivo no `.gitignore` — se você versionar o projeto no GitHub, o segredo não vai junto.
- Se algum dia quiser deixar num repositório público, uso um `.env.example` vazio como referência.

### 2.3 Onde ficam seus dados financeiros (o extrato em si)
- Banco SQLite local, no seu próprio computador — não sobe pra nuvem de terceiros.
- Criptografia do arquivo do banco em repouso (dá pra usar SQLCipher, que criptografa o `.db` inteiro com senha).
- Se um dia quiser sincronizar entre PC e iPhone, isso deve ser feito só dentro da sua rede local ou por um túnel autenticado (ex: Tailscale, que cria uma VPN privada gratuita entre seus dispositivos) — nunca expor o backend direto na internet aberta.

### 2.4 Comunicação backend ↔ Pluggy ↔ app
- Toda chamada HTTPS (TLS), como padrão de qualquer API séria — não tem opção insegura aqui.
- Webhooks da Pluggy vêm assinados; o backend valida a assinatura antes de aceitar qualquer payload, pra evitar que alguém forje uma notificação falsa.

### 2.5 Superfície de ataque reduzida por desenho
- Rodando localmente (não na nuvem pública), o principal vetor de ataque de "servidor exposto" simplesmente não existe — ninguém escaneia a internet e encontra seu backend, porque ele não está lá.
- Sem senha de banco armazenada em lugar nenhum = mesmo que seu PC seja comprometido, o pior cenário é alguém revogar o acesso pelo app do banco e pronto, não há como movimentar dinheiro (a Pluggy nesse fluxo é só leitura, não temos permissão de pagamento habilitada).

### 2.6 Cuidados que ficam por sua conta
- Manter o SO e dependências atualizadas (`pip`/`npm` com CVEs corrigidos).
- Não commitar `.env` por engano (checar sempre antes de `git push`).
- Ativar autenticação de dois fatores no Inter, Nubank e na conta da Pluggy.

## 3. Hospedagem — Oracle Cloud Always Free

Decisão: em vez do notebook ou Raspberry Pi, o backend roda numa VM gratuita permanente da Oracle Cloud (não é trial).

- Recurso ideal: VM.Standard.A1.Flex (ARM), até 4 OCPUs / 24 GB RAM, grátis pra sempre — mas pode faltar capacidade dependendo da região no momento do cadastro.
- Fallback garantido, sem fila de disponibilidade: VM.Standard.E2.1.Micro — mais fraca, mas de sobra pro nosso backend leve.
- Atenção: a Oracle atualizou limites do Always-Free com prazo de ajuste até 18/08/2026 — não deve afetar um projeto deste porte, mas vale checar o painel de billing/orçamento de vez em quando.
- Mitigar reclamação por inatividade: um cron leve (ex: ping a cada X horas) mantendo a VM "ativa".

### Passo a passo de criação da VM
1. Criar conta em oracle.com/cloud/free (cartão pedido só pra verificação, sem cobrança nos recursos Always Free).
2. Compute → Instances → Create Instance.
3. Trocar imagem para Ubuntu (mais familiar pra quem já mexe com Linux/Docker).
4. Shape: tentar VM.Standard.A1.Flex (4 OCPU/24GB); se der erro de capacidade, trocar para VM.Standard.E2.1.Micro.
5. Gerar par de chaves SSH na hora da criação, guardar a chave privada em local seguro (nunca versionar no Git).
6. Depois de criada, pegar o IP público em Instance Details.
7. Liberar porta HTTPS (443) e a porta da API (ex: 8000) nas regras do Security List / Network Security Group da VPC da Oracle — só essas, nada mais.
8. Configurar um domínio simples (pode ser subdomínio gratuito, ex: DuckDNS) apontando pro IP público, e usar Caddy ou Nginx com Let's Encrypt para HTTPS automático.
9. Instalar Docker na VM (facilita subir o backend com um único `docker compose up`).
10. Criar orçamento de alerta (Billing → Budgets) pra ser avisado por e-mail caso algo saia do Always Free por engano.

## 4. Arquitetura técnica atualizada

```
[Notebook - navegador]  [iPhone - app Expo]
            \                /
             \  HTTPS (443) /
              v            v
        [VM Oracle Cloud Always Free - Ubuntu]
              |
        [Caddy/Nginx + Let's Encrypt] -> HTTPS público
              |
        [Backend Python - FastAPI, em Docker]
              |
              |-- consulta --> [API Pluggy] --> Open Finance --> [Inter / Nubank]
              |
              |-- grava/lê --> [SQLite, arquivo criptografado, dentro da VM]
              ^
              |
        [Webhook Pluggy] -- avisa "tem transação nova" --> Backend atualiza sozinho
```

## 5. Passo a passo de implementação

1. **Conta Meu Pluggy**: cadastro em meu.pluggy.ai, conectar conta Inter e conta Nubank (autorização dentro do app de cada banco).
2. **Dashboard Pluggy**: pegar Client ID e Client Secret, vincular as contas conectadas à sua aplicação.
3. **Backend FastAPI**:
   - Endpoint de autenticação com a Pluggy (gera token de API).
   - Endpoint `/sync` que busca contas, extrato e fatura (via `itemId` salvo).
   - Endpoint webhook `/pluggy/webhook` que recebe aviso de transação nova e dispara sync automático.
   - Modelo de dados: `contas`, `transacoes`, `categorias`.
4. **Banco SQLite**: schema simples (conta, transação com data/valor/descrição/categoria, fatura de cartão com parcelas).
5. **App Expo**: telas de dashboard (saldo consolidado, gastos por categoria, extrato por conta/cartão), consumindo a API do backend.
6. **Automação**: como o webhook já avisa quando chega transação nova, não precisa de rotina manual — só abrir o app e os dados já estão atualizados.

## 6. Estrutura do código (criada em /mnt/user-data/outputs/financeiro-app)

```
financeiro-app/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, rotas
│   │   ├── config.py        # variáveis de ambiente
│   │   ├── database.py      # conexão SQLite
│   │   ├── models.py        # tabelas (contas, transacoes)
│   │   ├── pluggy_client.py # chamadas pra API da Pluggy
│   │   └── routes/
│   │       ├── sync.py      # endpoint manual de sincronização
│   │       └── webhook.py   # recebe avisos da Pluggy
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── docker-compose.yml
│   └── .env.example
└── README.md                # passo a passo de deploy na VM
```

## 7. Status do projeto

Base de código já criada em `financeiro-app/backend` (ver README do projeto para instruções de execução local e deploy).

## 8. Próximos passos (nesta ordem)

1. Criar conta em meu.pluggy.ai e conectar Inter + Nubank.
2. Pegar Client ID/Secret no Dashboard da Pluggy e preencher o `.env` (a partir do `.env.example`).
3. Testar o backend localmente (`docker compose up`) antes de mandar pra VM.
4. Criar a VM na Oracle Cloud seguindo o passo a passo da seção 3.
5. Fazer deploy do backend na VM (`scripts/deploy_oracle.md` tem o passo a passo).
6. Validar que o webhook da Pluggy consegue alcançar a VM (teste de ponta a ponta).
7. Só depois disso partimos pro app Expo (iOS).
