# Deploy do backend na VM Oracle Cloud

Pré-requisito: VM já criada (ver seção 3 do PLANO.md), com IP público e chave SSH em mãos.

## 1. Conectar na VM
```
chmod 600 caminho/para/sua-chave.key
ssh -i caminho/para/sua-chave.key ubuntu@SEU_IP_PUBLICO
```

## 2. Instalar Docker
```
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker $USER
# saia e entre de novo no SSH pra aplicar o grupo docker
```

## 3. Configurar domínio gratuito (DuckDNS como exemplo)
1. Criar conta em duckdns.org.
2. Criar um subdomínio (ex: `financeiro-allan.duckdns.org`) apontando pro IP público da VM.
3. Atualizar o `Caddyfile` com esse domínio.

## 4. Liberar portas no firewall da Oracle
No console: VCN → Security Lists → Add Ingress Rule
- Porta 80 (HTTP, necessária pro Let's Encrypt validar o certificado)
- Porta 443 (HTTPS)

Dentro da própria VM Ubuntu, o firewall local (iptables/ufw) também precisa liberar essas portas:
```
sudo ufw allow 80
sudo ufw allow 443
sudo ufw allow OpenSSH
sudo ufw enable
```

## 5. Copiar o projeto pra VM
Do seu notebook:
```
scp -i caminho/para/sua-chave.key -r financeiro-app/backend ubuntu@SEU_IP_PUBLICO:~/financeiro-backend
```

## 6. Configurar variáveis de ambiente
Na VM:
```
cd ~/financeiro-backend
cp .env.example .env
nano .env   # preencher com os valores reais (Client ID/Secret da Pluggy, tokens, etc)
```

## 7. Subir os containers
```
docker compose up -d --build
```

## 8. Testar
```
curl https://SEUDOMINIO.duckdns.org/health
```
Deve retornar `{"status": "ok"}`.

## 9. Configurar o webhook na Pluggy
No Dashboard da Pluggy, cadastrar a URL:
```
https://SEUDOMINIO.duckdns.org/pluggy/webhook
```

## 10. Keep-alive (evitar reclamação da VM por inatividade)
Criar um cron simples na própria VM:
```
crontab -e
```
Adicionar linha (roda a cada 4 horas):
```
0 */4 * * * curl -s https://SEUDOMINIO.duckdns.org/health > /dev/null
```

## 11. Atualizar o backend no futuro
```
cd ~/financeiro-backend
git pull   # se estiver usando git, ou repita o scp
docker compose up -d --build
```
