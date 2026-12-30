# Meu Caixa: o que falta

**Status em 30/12/2026: não está finalizado (em desenvolvimento).** Há uma primeira versão no ar (https://meu-caixa-sand.vercel.app) para uso pessoal em teste, com dados digitados ou importados.

## Já testado (navegador automatizado, dados fictícios)
- [x] Registro por mensagem no agente e perguntas "posso gastar hoje" e "onde economizar"
- [x] Cartão com compra parcelada
- [x] Importação de CSV
- [x] Navegação entre as telas sem erro de JavaScript
- [x] Página publicada abre

## 1. Antes de usar no dia a dia
- [ ] Instalar no iPhone (Safari > Compartilhar > Adicionar à Tela de Início) e percorrer as telas
- [ ] Lançar, editar e excluir despesa, receita, transferência e compra no cartão
- [ ] Importar um extrato OFX real e conferir valores, datas e duplicados (não testado)
- [ ] Fazer backup, apagar os dados e restaurar (não testado)
- [ ] Abrir sem internet (não testado)
- [ ] Cadastrar saldo inicial das contas, dia de fechamento e vencimento dos cartões
- [ ] Conferir um mês inteiro contra o extrato do banco

## 2. Desejado e ainda não feito
- [ ] Leitura automática de banco e cartão (Open Finance/Pluggy). O `backend/` existe, mas não está ligado ao app
- [ ] Ler print ou foto de movimentações
- [ ] Integração direta com IA (hoje só copia um resumo para colar)
- [ ] Voz própria (hoje só o microfone do teclado)
- [ ] Ligar a nuvem: código, SQL com RLS e telas prontos e testados localmente; falta criar o projeto Supabase (limite de 2 projetos grátis) — passo a passo em supabase/README.md. Login Google depois disso
- [ ] Testar no iPhone as frases do agente e o cadastro de cartão
- [ ] Sincronizar entre aparelhos

## 3. Antes de vender
- [ ] Validar com 5 pessoas por 2 semanas
- [x] Isolamento de dados por usuário no código/SQL (RLS, 33 testes locais); falta validar no projeto Supabase real com 2 contas
- [ ] Revisão jurídica de privacidade/termos/cookies (rascunhos no ar, banner Aceitar/Recusar/Personalizar, exclusão de conta no código) e dados da empresa [PREENCHER]
- [ ] Hospedagem que permita uso comercial (o plano Hobby da Vercel não permite)
- [ ] Preço e forma de cobrança, e custo do Open Finance confirmado com o fornecedor

## Atenção
Os dados ficam só no aparelho. Faça backup em **Dados** com frequência: apagar o app ou os dados do Safari pode apagar os lançamentos.

- Testar a importação com um arquivo exportado do Minhas Finanças (Excel, CSV, TXT, OFX, JSON e tabela HTML testados só com dados fictícios; PDF e print não são lidos)
- Testar o reajuste de saldo no iPhone
