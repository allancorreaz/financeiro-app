'use strict';
/* ALDO consultivo do Meu Caixa — 100% por regras, sem LLM.
   Estado honesto: homologação, nuvem desligada, sem venda e sem cadastro
   aberto; os dados ficam no aparelho de quem usa. */
const ALDO = (() => {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const WA = 'https://wa.me/5521974867618?text=';

  /* ---------------- descoberta (apresentação) ---------------- */
  const PASSOS = ['busca', 'controle', 'hoje', 'contas', 'relatorios', 'resumo'];
  const ROTULO = { busca: 'o que quer controlar', controle: 'pessoal ou negócio', hoje: 'como controla hoje',
    contas: 'contas a pagar/receber', relatorios: 'relatórios', resumo: 'resumo para o Allan' };
  const pergunta = passo => ({
    busca: ['Primeiro me conta: o que você quer controlar no Meu Caixa?',
      ['Gastos do mês', 'Cartões e faturas', 'Contas a pagar e receber', 'Objetivos e economia']],
    controle: ['É para sua vida pessoal ou para um negócio?',
      ['Pessoal', 'Negócio', 'Pessoal e negócio']],
    hoje: ['Como você controla isso hoje?',
      ['Planilha', 'Outro aplicativo', 'Caderno ou cabeça', 'Não controlo ainda']],
    contas: ['Você precisa de contas a pagar e a receber com vencimento?',
      ['Preciso de contas a pagar/receber', 'Só registrar gastos', 'Não sei']],
    relatorios: ['Quer relatórios e gráficos para ver para onde o dinheiro vai?',
      ['Quero relatórios e gráficos', 'Só o resumo do mês', 'Não preciso disso']],
    resumo: ['', ['Confirmar', 'Corrigir', 'Cancelar']],
  })[passo];
  const resumoDescoberta = e => [
    `quer controlar: ${e.busca || 'finanças'}`, `uso: ${e.controle || 'não informado'}`,
    `hoje: ${e.hoje || 'não informado'}`, `contas a pagar/receber: ${e.contas || 'não informado'}`,
    `relatórios: ${e.relatorios || 'não informado'}`].join(' · ');
  const ESTADO_HONESTO = 'Sendo honesto sobre o estado atual: o Meu Caixa está em homologação, a nuvem está ' +
    'desligada e não há venda nem cadastro aberto agora. O app funciona neste aparelho, com os dados guardados ' +
    'nele (faça backup em Dados). Não prometo preço, prazo nem sincronização que ainda não existem.';

  function iniciarDescoberta(texto) {
    const t = norm(texto);
    if (!/(me ajuda a escolher|o que voce recomenda|serve para mim|descobrir|quero conhecer|como funciona|o que e o meu caixa)/.test(t)) return null;
    const [textoP, chips] = pergunta('busca');
    return { texto: 'Vamos por partes, uma pergunta por vez — no fim eu resumo e encaminho para falar com o Allan, sem prometer venda nem cadastro. ' + textoP,
      chips, descoberta: { passo: 'busca', escolhas: {} } };
  }
  function avancarDescoberta(d, texto) {
    const t = norm(texto), e = { ...d.escolhas };
    if (/^(para|parar|cancela|cancelar|stop|chega)$/.test(t)) {
      const feitos = PASSOS.slice(0, -1).filter(k => e[k]).map(k => ROTULO[k]);
      const nao = PASSOS.slice(PASSOS.indexOf(d.passo)).map(k => ROTULO[k]);
      return { texto: `Cancelei a descoberta. Já feito: ${feitos.length ? feitos.join(', ') : 'nenhum passo concluído'}. Não foi feito: ${nao.join(', ')}. Nada foi enviado e a conversa continua aqui.`,
        chips: ['Como funciona?', 'O que dizem os termos?', 'Enviar e-mail guiado'], descoberta: null };
    }
    if (d.passo === 'resumo') {
      if (/^(confirmar|sim|pode|isso)$/.test(t)) {
        const resumo = resumoDescoberta(e);
        return { texto: `${ESTADO_HONESTO}\nSeu resumo: ${resumo}.\nQuer falar com o Allan? O WhatsApp abaixo já vai com este resumo pronto (quem envia é você) ou eu monto um e-mail guiado. Nada é enviado sem você confirmar.`,
          chips: ['Enviar e-mail guiado', 'O que dizem os termos?', 'E a privacidade?'],
          descoberta: null, resumoDescoberta: resumo,
          link: { href: WA + encodeURIComponent(`Olá, Allan! Vim pela página do Meu Caixa e o ALDO resumiu meu caso: ${resumo}. Pode me ajudar?`),
            rotulo: 'WhatsApp com este resumo' } };
      }
      if (/corrigir/.test(t)) {
        const mapa = [[/controlar|busca/, 'busca'], [/pessoal|negocio|controle/, 'controle'],
          [/hoje|planilha/, 'hoje'], [/contas/, 'contas'], [/relatorio/, 'relatorios']];
        const campo = (mapa.find(([re]) => re.test(t)) || [])[1];
        if (!campo) return { texto: 'Corrigir só um campo, sem recomeçar — o resto fica guardado. Qual deles?',
          chips: ['Corrigir o que controlar', 'Corrigir pessoal ou negócio', 'Corrigir como controlo hoje',
            'Corrigir contas', 'Corrigir relatórios', 'Cancelar'], descoberta: d };
        const [textoP, chips] = pergunta(campo);
        return { texto: textoP, chips, descoberta: { passo: campo, escolhas: e, corrigindo: true } };
      }
      return { texto: 'No resumo é só Confirmar, Corrigir ou Cancelar.', chips: ['Confirmar', 'Corrigir', 'Cancelar'], descoberta: d };
    }
    if (/^(nao sei|nao entendi|sei la|tanto faz)$/.test(t) && d.passo !== 'contas') {
      const [textoP, chips] = pergunta(d.passo);
      return { texto: 'Sem problema — estamos neste passo; responda só ele ou Cancelar para sair sem enviar nada. ' + textoP,
        chips, descoberta: d };
    }
    e[d.passo] = texto.trim().slice(0, 80);
    const proximo = PASSOS[PASSOS.indexOf(d.passo) + 1];
    if (d.corrigindo || proximo === 'resumo')
      return { texto: `Resumo do que você me contou: ${resumoDescoberta(e)}. É isso mesmo? Nada foi enviado nem contratado. Corrigir ajusta um campo sem recomeçar.`,
        chips: ['Confirmar', 'Corrigir', 'Cancelar'], descoberta: { passo: 'resumo', escolhas: e } };
    const [textoP, chips] = pergunta(proximo);
    return { texto: textoP, chips, descoberta: { passo: proximo, escolhas: e } };
  }

  /* ---------------- e-mail guiado ---------------- */
  function iniciarEmail(resumo) {
    return { texto: 'E-mail guiado para o Allan, passo 1 de 4 — qual é o seu nome? Só coleto o necessário e nada é enviado sem o seu aceite e confirmação.',
      chips: ['Cancelar'], email: { passo: 'nome', escolhas: {}, resumoDescoberta: resumo } };
  }
  function avancarEmail(f, texto) {
    const t = norm(texto), e = { ...f.escolhas };
    if (/^(para|parar|cancela|cancelar|stop|chega)$/.test(t))
      return { texto: `Cancelei o e-mail guiado. Já feito: ${['nome', 'email', 'aceite'].filter(k => e[k]).join(', ') || 'nenhum passo'}. Não foi feito: enviar e-mail. Nada saiu daqui.`,
        chips: ['Como funciona?', 'O que dizem os termos?'], email: null };
    if (f.passo === 'nome') {
      const nome = texto.trim().slice(0, 80);
      if (nome.length < 2) return { texto: 'Não peguei o nome. Como você se chama?', chips: ['Cancelar'], email: f };
      e.nome = nome;
      return { texto: `Prazer, ${nome.split(' ')[0]}. Passo 2 de 4 — qual e-mail o Allan usa para te responder?`,
        chips: ['Cancelar'], email: { ...f, passo: 'email', escolhas: e } };
    }
    if (f.passo === 'email') {
      const email = texto.trim().replace(/[<>]/g, '').slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
        return { texto: 'Esse e-mail não parece válido (ex.: nome@empresa.com.br). Confira e escreva de novo; nada foi enviado.',
          chips: ['Cancelar'], email: f };
      e.email = email;
      return { texto: 'Passo 3 de 4 — aceite: posso montar o e-mail com seu nome, e-mail de retorno e o resumo para o Allan, conforme a Política de Privacidade? Sem aceite, eu não monto nem envio nada.',
        chips: ['Aceito', 'Não aceito'], link: { href: '/privacidade.html', rotulo: 'Política de Privacidade' },
        email: { ...f, passo: 'aceite', escolhas: e } };
    }
    if (f.passo === 'aceite') {
      if (/^nao/.test(t) || /nao aceito/.test(t))
        return { texto: 'Tudo bem, recusa respeitada: não montei nem enviei e-mail nenhum e não guardo seu nome/e-mail. O WhatsApp do Allan está no botão verde aqui do lado.',
          chips: ['Como funciona?', 'O que dizem os termos?'], email: null };
      if (!/aceit/.test(t) && !/^(sim|pode)$/.test(t))
        return { texto: 'Preciso do seu aceite claro para montar o e-mail. Toque em Aceito ou Não aceito.',
          chips: ['Aceito', 'Não aceito'], email: f };
      e.aceite = true;
      e.corpo = `Olá, Allan! Sou ${e.nome} (${e.email}). Vim pela página do Meu Caixa.` +
        (f.resumoDescoberta ? ` O ALDO resumiu meu caso: ${f.resumoDescoberta}.` : '') + ' Pode me ajudar?';
      return { texto: `Passo 4 de 4 — resumo exato do e-mail para dev@contatoallancorrea.com.br:\n“${e.corpo}”\nÉ isso mesmo? Confirmar abre o seu aplicativo de e-mail já preenchido — quem envia é você; eu não envio sozinho. Corrigir ajusta nome ou e-mail sem recomeçar.`,
        chips: ['Confirmar', 'Corrigir nome', 'Corrigir e-mail', 'Cancelar'],
        email: { ...f, passo: 'resumo', escolhas: e } };
    }
    if (/corrigir nome/.test(t))
      return { texto: 'Qual é o nome certo? O resto fica guardado.', chips: ['Cancelar'],
        email: { ...f, passo: 'nome', escolhas: { ...e, aceite: undefined } } };
    if (/corrigir e-?mail/.test(t))
      return { texto: 'Qual é o e-mail de retorno certo? O resto fica guardado.', chips: ['Cancelar'],
        email: { ...f, passo: 'email', escolhas: { ...e, aceite: undefined } } };
    if (/^(confirmar|sim|pode)$/.test(t))
      return { texto: 'Pronto: toque em “Abrir meu e-mail preenchido” e envie pelo seu aplicativo. Nada foi enviado por mim e eu não guardo seu nome/e-mail depois desta conversa.',
        chips: ['Como funciona?', 'O que dizem os termos?'],
        link: { href: 'mailto:dev@contatoallancorrea.com.br?subject=' + encodeURIComponent('Meu Caixa — quero falar com o Allan') +
          '&body=' + encodeURIComponent(e.corpo || ''), rotulo: 'Abrir meu e-mail preenchido' }, email: null };
    return { texto: 'No resumo é só Confirmar, Corrigir nome, Corrigir e-mail ou Cancelar.',
      chips: ['Confirmar', 'Corrigir nome', 'Corrigir e-mail', 'Cancelar'], email: f };
  }

  /* ---------------- legal ---------------- */
  const LEGAL = {
    termos: ['Termos de Uso', '/termos.html',
      'Em resumo (rascunho a revisar antes de abrir cadastro): app de organização financeira pessoal — não é banco, não movimenta dinheiro e não dá consultoria financeira. Hoje não há venda; quando houver plano pago, valor e cobrança aparecem antes da contratação. Seus dados são seus e dá para exportar a qualquer momento. Não prometo nada além do que está escrito lá.'],
    privacidade: ['Política de Privacidade', '/privacidade.html',
      'Em resumo: nesta fase os dados ficam no próprio aparelho; a nuvem está desligada. Eu funciono por regras no aparelho, não envio seus lançamentos para IA externa e só coleto o necessário num fluxo, com aceite e confirmação antes de montar qualquer e-mail.'],
    cookies: ['Política de Cookies', '/cookies.html',
      'Em resumo: armazenamento essencial para o app funcionar fica sempre ligado. A medição de visitas é opcional e só liga se você aceitar — recusar é respeitado. Você muda em Gerenciar cookies (me peça “abrir preferências de cookies”).'],
    cancelamento: ['Cancelamento e reembolso', '/cancelamento.html',
      'Hoje não há venda nem assinatura para cancelar. As condições futuras estão na página própria; não prometo reembolso fora do que está escrito lá.'],
  };
  function legalResposta(texto, noApp) {
    const t = norm(texto);
    const recusas = [
      [/compartilhar (minha )?senha|emprestar meu login|entrar na conta de outro|senha de outro/,
        'Isso eu não faço: senha é só sua e cada pessoa deve usar o próprio acesso quando a conta existir. Hoje, com a nuvem desligada, os dados ficam neste aparelho — proteja o aparelho e faça backup em Dados.'],
      [/acessar (o |meu )?banco|conectar (o |meu )?banco|senha do banco|mover meu dinheiro|fazer pix por mim/,
        'Isso eu não faço e o Meu Caixa também não: ele não é banco, não acessa sua conta e não movimenta dinheiro (está nos Termos). O caminho certo é lançar por texto aqui ou importar o extrato em Dados.'],
      [/dados de outra pessoa|financas de outro|extrato de outro/,
        'Não posso pegar nem mostrar dados de outra pessoa. Se os dados são seus, importe o seu extrato em Dados ou lance por aqui com confirmação.'],
      [/comprar|assinar|quero pagar|abrir cadastro|criar conta/,
        ESTADO_HONESTO + ' Se quiser, eu resumo o seu caso e encaminho para falar com o Allan no WhatsApp ou por e-mail guiado, sem prometer venda nem cadastro.'],
    ];
    for (const [re, textoRecusa] of recusas)
      if (re.test(t)) return { texto: textoRecusa,
        chips: noApp ? ['O que posso fazer?', 'Resumo do mês'] : ['Como funciona?', 'Enviar e-mail guiado'],
        link: { href: '/termos.html', rotulo: 'Ler os Termos de Uso' } };
    for (const [chave, [titulo, href, resumo]] of Object.entries(LEGAL))
      if (t.includes(chave) || (chave === 'cookies' && /medicao/.test(t)) ||
          (chave === 'privacidade' && /lgpd/.test(t)))
        return { texto: `${titulo}: ${resumo}`,
          chips: ['O que dizem os termos?', 'E a privacidade?', 'E os cookies?'],
          link: { href, rotulo: `Abrir ${titulo}` } };
    if (/aceite|concordo com os termos|aceitar os termos/.test(t))
      return { texto: 'O aceite dos termos acontece quando houver cadastro (hoje a nuvem está desligada e não há cadastro aberto). Eu nunca envio seus dados sem você confirmar o resumo antes.',
        chips: ['O que dizem os termos?', 'E a privacidade?'],
        link: { href: '/termos.html', rotulo: 'Termos de Uso' } };
    return null;
  }

  /* ---------------- menu / tutorial ---------------- */
  function menuConsultivo(texto, noApp) {
    const t = norm(texto);
    if (/o que posso fazer|o que da para fazer|me ajuda a usar|nao sei por onde comecar|por onde comeco|quero fazer algo/.test(t)) {
      if (!noApp) return { texto: 'Me conta o que você quer controlar que eu conduzo a descoberta e resumo para falar com o Allan — ou explico o sistema, os termos e a privacidade. ' + ESTADO_HONESTO,
        chips: ['Como funciona?', 'O que dizem os termos?', 'Enviar e-mail guiado'] };
      return { texto: 'O que você quer fazer agora? Eu conduzo passo a passo, mostro na tela e peço confirmação antes de alterar qualquer dado. PARAR, “para” ou Esc interrompem.',
        chips: ['Lançamento guiado', 'Posso gastar hoje?', 'O que vence?', 'Abrir uma tela', 'Tutorial de primeiros passos', 'Baixar backup'] };
    }
    if (/^(abrir uma tela|abrir tela|quais telas|navegar)$/.test(t) && noApp)
      return { texto: 'Qual tela eu abro? Também aceito comando direto, ex.: “abrir cartões”.',
        chips: ['Abrir resumo', 'Abrir contas', 'Abrir transações', 'Abrir cartões', 'Abrir relatórios', 'Abrir dados'] };
    if (/^(tutorial de primeiros passos|tutorial|primeiros passos)$/.test(t))
      return { texto: 'Primeiros passos no Meu Caixa:\n1. Cadastre suas contas e cartões (ou peça “cadastrar cartão …”).\n2. Lance por texto: “gastei 35 no mercado” — eu resumo e só lanço depois do seu sim.\n3. Defina limites em Orçamentos e objetivos em Objetivos.\n4. Importe extrato e exporte backup em Dados (os dados ficam neste aparelho).\n5. Pergunte “posso gastar hoje?” e “o que vence?” no dia a dia.',
        chips: noApp ? ['Lançamento guiado', 'Posso gastar hoje?'] : ['Como funciona?', 'Enviar e-mail guiado'] };
    return null;
  }

  /* ---------------- comandos de tela ---------------- */
  const TELAS_APP = [
    [['resumo', 'inicio'], 'Resumo'], [['contas'], 'Contas'], [['transacoes', 'lancamentos'], 'Transações'],
    [['cartoes', 'faturas'], 'Cartões'], [['agente', 'aldo'], 'Agente'], [['orcamentos', 'limites'], 'Orçamentos'],
    [['objetivos', 'metas'], 'Objetivos'], [['relatorios'], 'Relatórios'], [['graficos'], 'Gráficos'],
    [['categorias'], 'Categorias'], [['dados', 'importar', 'exportar', 'backup'], 'Dados'],
  ];
  const DESTRUTIVO = /(excluir|apagar|remover|cancelar|pagar|comprar|assinar|apagar tudo)/;
  function interpretarComandoTela(texto, noApp) {
    const t = norm(texto).replace(/[.!?]+$/, '');
    if (!t) return null;
    if (/^(voltar ao topo|ir para o topo|topo|subir)$/.test(t)) return { tipo: 'topo' };
    if (/^(tela cheia|abrir em tela cheia|expandir|ampliar)$/.test(t)) return { tipo: 'tela-cheia', entrar: true };
    if (/^(sair da tela cheia|voltar ao normal|reduzir)$/.test(t)) return { tipo: 'tela-cheia', entrar: false };
    if (/^(minimizar|minimiza|fechar o chat|fechar o assistente|fechar o aldo)$/.test(t)) return { tipo: 'minimizar' };
    if (/preferencias de cookies|gerenciar cookies|abrir o aviso de cookies/.test(t)) return { tipo: 'cookies' };
    if (/^(tema|mudar o tema|tema claro|tema escuro|modo claro|modo escuro)$/.test(t)) return { tipo: 'tema' };
    if (/^(voltar|volta|pagina anterior)$/.test(t)) return { tipo: 'voltar' };
    if (/^(imprimir|imprime)( a tela| a pagina)?$/.test(t)) return { tipo: 'imprimir' };
    if (/^(abrir|abre) o menu$/.test(t)) return { tipo: 'menu', abrir: true };
    if (/^(fechar|fecha) o menu$/.test(t)) return { tipo: 'menu', abrir: false };
    if (/^(preencher|preenche|completar) (o )?formulario/.test(t)) return { tipo: 'preencher-formulario' };
    if (/^(ligar|telefonar|chamar) (para|pro|pra)/.test(t) || /instalar o aplicativo/.test(t)) return { tipo: 'impossivel' };
    const exportar = t.match(/^(baixar|exportar|descarregar) (.+)$/);
    if (exportar) return { tipo: 'exportar', termo: exportar[2] };
    const buscar = t.match(/^(buscar|procurar|pesquisar|filtrar) (.+)$/);
    if (buscar && noApp) return { tipo: 'buscar', termo: buscar[2] };
    const clicar = t.match(/^(clicar|clique|apertar|pressionar|tocar) (em |no |na |o |a )?(.+)$/);
    if (clicar) return { tipo: 'clicar', termo: clicar[3], destrutivo: DESTRUTIVO.test(clicar[3]) };
    const navegar = t.match(/^(abrir|abre|vai para|ir para|mostrar|mostra|leva para) (a |o |para )?(secao |tela |pagina )?(.+)$/);
    if (navegar) {
      const alvo = navegar[4];
      if (noApp) {
        for (const [chaves, view] of TELAS_APP)
          if (chaves.some(c => alvo === c || alvo.startsWith(c))) return { tipo: 'navegar', view, rotulo: view };
      } else {
        const paginas = { termos: '/termos.html', privacidade: '/privacidade.html', cookies: '/cookies.html',
          cancelamento: '/cancelamento.html', app: '/', conheca: '/conheca.html' };
        for (const [chave, href] of Object.entries(paginas))
          if (alvo === chave || alvo.startsWith(chave)) return { tipo: 'navegar', href, rotulo: chave };
      }
      return { tipo: 'clicar', termo: alvo, destrutivo: DESTRUTIVO.test(alvo) };
    }
    return null;
  }

  return { norm, WA, ESTADO_HONESTO, iniciarDescoberta, avancarDescoberta, resumoDescoberta,
    iniciarEmail, avancarEmail, legalResposta, menuConsultivo, interpretarComandoTela };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ALDO;
