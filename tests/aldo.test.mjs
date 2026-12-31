// Simulações do ALDO consultivo do Meu Caixa (node tests/aldo.test.mjs)
import assert from 'node:assert';
import { createRequire } from 'node:module';
const ALDO = createRequire(import.meta.url)('../web/aldo.js');

// descoberta completa: honesta, sem prometer venda/cadastro
let r = ALDO.iniciarDescoberta('como funciona?');
assert.equal(r.descoberta.passo, 'busca');
r = ALDO.avancarDescoberta(r.descoberta, 'Cartões e faturas');
assert.equal(r.descoberta.passo, 'controle');
r = ALDO.avancarDescoberta(r.descoberta, 'Pessoal');
r = ALDO.avancarDescoberta(r.descoberta, 'Planilha');
r = ALDO.avancarDescoberta(r.descoberta, 'Preciso de contas a pagar/receber');
r = ALDO.avancarDescoberta(r.descoberta, 'Quero relatórios e gráficos');
assert.deepEqual(r.chips, ['Confirmar', 'Corrigir', 'Cancelar']);
assert.match(r.texto, /Planilha/);
r = ALDO.avancarDescoberta(r.descoberta, 'Corrigir');
r = ALDO.avancarDescoberta(r.descoberta, 'Corrigir pessoal ou negócio');
assert.equal(r.descoberta.passo, 'controle');
r = ALDO.avancarDescoberta(r.descoberta, 'Negócio');
assert.equal(r.descoberta.passo, 'resumo');
r = ALDO.avancarDescoberta(r.descoberta, 'Confirmar');
assert.match(r.texto, /homologação/);
assert.match(r.texto, /nuvem está desligada/);
assert.match(r.texto, /não há venda nem cadastro/);
assert.ok(r.link.href.startsWith('https://wa.me/5521974867618?text='));
assert.ok(r.resumoDescoberta.includes('Negócio'));

// cancelar relata feito/não feito
r = ALDO.iniciarDescoberta('serve para mim?');
r = ALDO.avancarDescoberta(r.descoberta, 'Gastos do mês');
r = ALDO.avancarDescoberta(r.descoberta, 'cancela');
assert.match(r.texto, /Já feito: o que quer controlar/);
assert.match(r.texto, /Não foi feito/);

// e-mail guiado com aceite e recusa
r = ALDO.iniciarEmail('quer controlar: gastos');
r = ALDO.avancarEmail(r.email, 'Maria Silva');
r = ALDO.avancarEmail(r.email, 'invalido');
assert.equal(r.email.passo, 'email');
r = ALDO.avancarEmail(r.email, 'maria@empresa.com.br');
assert.equal(r.email.passo, 'aceite');
assert.match(ALDO.avancarEmail(r.email, 'Não aceito').texto, /recusa respeitada/);
r = ALDO.avancarEmail(r.email, 'Aceito');
assert.match(r.texto, /dev@contatoallancorrea\.com\.br/);
r = ALDO.avancarEmail(r.email, 'Confirmar');
assert.ok(r.link.href.startsWith('mailto:dev@contatoallancorrea.com.br?'));
assert.match(r.texto, /Nada foi enviado por mim/);

// legal e recusas
assert.match(ALDO.legalResposta('o que dizem os termos?', false).texto, /não é banco/);
assert.match(ALDO.legalResposta('e a privacidade?', true).texto, /nuvem está desligada/);
assert.match(ALDO.legalResposta('vocês usam cookies?', false).texto, /só liga se você aceitar/);
assert.match(ALDO.legalResposta('quero assinar e pagar', false).texto, /não há venda/);
assert.match(ALDO.legalResposta('acessar meu banco e fazer pix por mim', true).texto, /não movimenta dinheiro/);

// menu e comandos de tela
assert.ok(ALDO.menuConsultivo('não sei por onde começar', true).chips.includes('Lançamento guiado'));
const casos = [
  ['voltar ao topo', true, 'topo'], ['tela cheia', true, 'tela-cheia'], ['minimizar', false, 'minimizar'],
  ['abrir preferências de cookies', false, 'cookies'], ['tema claro', true, 'tema'],
  ['abrir cartões', true, 'navegar'], ['abrir termos', false, 'navegar'],
  ['baixar backup', true, 'exportar'], ['buscar mercado', true, 'buscar'],
  ['clicar em apagar tudo', true, 'clicar'], ['preencher formulário', true, 'preencher-formulario'],
  ['abrir o menu', true, 'menu'], ['voltar', true, 'voltar'], ['imprimir', true, 'imprimir'],
  ['ligar para o Allan', true, 'impossivel'], ['posso gastar hoje?', true, null],
];
for (const [q, noApp, esperado] of casos)
  assert.equal(ALDO.interpretarComandoTela(q, noApp)?.tipo ?? null, esperado, q);
assert.equal(ALDO.interpretarComandoTela('clicar em apagar tudo', true).destrutivo, true);
console.log('aldo.test.mjs: todas as simulações OK');
