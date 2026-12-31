'use strict';
/* Widget do ALDO na apresentação do Meu Caixa: chatbot flutuante acima do
   WhatsApp, descoberta consultiva, e-mail guiado, legal e comandos de tela.
   Por regras (aldo.js), sem LLM e sem enviar nada sozinho. */
(() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let descoberta = null, email = null, resumoDesc = undefined, chips = ['Como funciona?', 'O que dizem os termos?', 'Enviar e-mail guiado'];
  let formulario = null, cliquePendente = null;
  const historico = [{ eu: false, texto: 'Oi! Sou o ALDO, assistente do Meu Caixa. Funciono por regras, sem IA externa. Me conta o que você quer controlar que eu conduzo passo a passo e resumo para falar com o Allan — sendo honesto: está em homologação, a nuvem está desligada e não há venda nem cadastro aberto agora. PARAR, “para” ou Esc interrompem.' }];

  const wa = document.createElement('a');
  wa.className = 'aldo-wa';
  wa.href = ALDO.WA + encodeURIComponent('Olá, Allan! Vim pela página do Meu Caixa e quero tirar uma dúvida.');
  wa.target = '_blank'; wa.rel = 'noopener noreferrer';
  wa.setAttribute('aria-label', 'Falar com o Allan no WhatsApp');
  wa.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg>';
  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'aldo-fab-btn';
  fab.setAttribute('aria-label', 'Abrir o ALDO, assistente do Meu Caixa');
  fab.innerHTML = '<img src="/aldo-112.webp" srcset="/aldo-112.webp 1x, /aldo-224.webp 2x" alt="ALDO, assistente do Allan" width="56" height="56">';
  const painel = document.createElement('section');
  painel.className = 'aldo-painel'; painel.hidden = true;
  painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', 'ALDO, assistente do Meu Caixa');
  document.body.append(wa, fab, painel);

  const ocupado = () => Boolean(descoberta || email || formulario || cliquePendente);
  function render() {
    painel.innerHTML = `
      <div class="aldo-topo">
        <img src="/aldo-112.webp" srcset="/aldo-112.webp 1x, /aldo-224.webp 2x" alt="ALDO, assistente do Allan" width="38" height="38">
        <span class="tit"><strong>ALDO, assistente do Meu Caixa</strong><small>Por regras, com as informações desta página</small></span>
        ${ocupado() ? '<button type="button" class="aldo-parar" data-aldo="parar">PARAR</button>' : ''}
        <button type="button" class="aldo-icone" data-aldo="cheia" aria-label="Tela cheia">⛶</button>
        <button type="button" class="aldo-icone" data-aldo="minimizar" aria-label="Minimizar o ALDO">−</button>
        <button type="button" class="aldo-icone" data-aldo="fechar" aria-label="Fechar o ALDO">×</button>
      </div>
      <div class="aldo-log" aria-live="polite">
        ${historico.map(m => `<div class="aldo-msg${m.eu ? ' eu' : ''}">${m.eu ? '' :
          '<span class="cab"><img src="/aldo-112.webp" alt="ALDO, assistente do Allan" width="24" height="24">ALDO</span>'}${
          esc(m.texto)}${m.link ? `\n<a href="${esc(m.link.href)}" ${m.link.href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${esc(m.link.rotulo)}</a>` : ''}</div>`).join('')}
      </div>
      <div class="aldo-chips">${chips.map(c => `<button type="button" class="aldo-chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <form class="aldo-form"><input aria-label="Sua pergunta ou comando" placeholder="Ex.: como funciona?" maxlength="300" enterkeyhint="send"><button type="submit" aria-label="Enviar">➤</button></form>`;
    const log = painel.querySelector('.aldo-log');
    log.scrollTop = log.scrollHeight;
    painel.querySelector('.aldo-form').onsubmit = ev => {
      ev.preventDefault();
      const input = painel.querySelector('input');
      const v = input.value.trim();
      if (v) responder(v);
    };
    painel.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => responder(b.dataset.chip));
    painel.querySelectorAll('[data-aldo]').forEach(b => b.onclick = () => {
      const a = b.dataset.aldo;
      if (a === 'parar') parar();
      else if (a === 'cheia') alternarCheia();
      else fechar();
    });
  }
  function dizer(texto, link) { historico.push({ eu: false, texto, link }); render(); }
  function fechar() {
    painel.hidden = true; painel.classList.remove('cheia');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    fab.focus({ preventScroll: true });
  }
  function alternarCheia() {
    const cheia = painel.classList.toggle('cheia');
    if (cheia) painel.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    dizer(cheia ? 'Tela cheia aberta. Esc ou “sair da tela cheia” voltam ao normal.' : 'Saí da tela cheia. A conversa continua aqui.');
  }
  function parar() {
    if (descoberta) { const r = ALDO.avancarDescoberta(descoberta, 'cancelar'); descoberta = null; chips = r.chips; dizer(r.texto); return true; }
    if (email) { const r = ALDO.avancarEmail(email, 'cancelar'); email = null; chips = r.chips; dizer(r.texto); return true; }
    if (formulario) {
      const feitos = formulario.campos.slice(0, formulario.indice).map(c => c.rotulo);
      formulario = null; chips = ['Como funciona?'];
      dizer(`Parei o preenchimento. Já feito: ${feitos.length ? feitos.join(', ') : 'nenhum campo'}. Não foi feito: enviar o formulário.`);
      return true;
    }
    if (cliquePendente) { cliquePendente = null; chips = ['Como funciona?']; dizer('Parei: não cliquei em nada.'); return true; }
    dizer('Não havia ação em andamento. Nada foi alterado.');
    return true;
  }
  const destacar = el => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('aldo-destaque');
    setTimeout(() => el.classList.remove('aldo-destaque'), 2400);
  };
  const clicaveis = () => [...document.querySelectorAll('a[href], button')].filter(el =>
    el.getBoundingClientRect().height > 0 && !el.closest('.aldo-painel') && !el.classList.contains('aldo-fab-btn'));
  const achar = termo => {
    const alvo = ALDO.norm(termo), lista = clicaveis();
    const rot = el => ALDO.norm(el.getAttribute('aria-label') || el.textContent || '');
    return lista.find(el => rot(el) === alvo) || lista.find(el => rot(el).includes(alvo)) || null;
  };
  function camposFormulario() {
    const forms = [...document.querySelectorAll('main form, form')].filter(f =>
      f.getBoundingClientRect().height > 0 && !f.closest('.aldo-painel'));
    for (const form of forms) {
      const campos = [];
      form.querySelectorAll('input, select, textarea').forEach(el => {
        const tipo = el.type || el.tagName.toLowerCase();
        if (['hidden', 'submit', 'button', 'file', 'checkbox', 'radio'].includes(tipo)) return;
        if (el.getBoundingClientRect().height === 0 || el.disabled) return;
        const label = el.id ? form.querySelector(`label[for='${CSS.escape(el.id)}']`) : el.closest('label');
        campos.push({ el, tipo, rotulo: (label?.textContent || el.getAttribute('aria-label') || el.placeholder || el.name || 'campo').replace(/\s+/g, ' ').trim() });
      });
      if (campos.length) return { form, campos };
    }
    return null;
  }
  function perguntarCampo(f) {
    const achado = camposFormulario(), campo = f.campos[f.indice];
    destacar(achado?.campos[f.indice]?.el);
    if (campo.tipo === 'password') {
      chips = ['Cancelar'];
      dizer(`Campo ${f.indice + 1} de ${f.campos.length} — ${campo.rotulo}: por segurança, senha quem digita é você, direto no campo destacado. Depois me diga “pronto”.`);
      return;
    }
    chips = ['Cancelar'];
    dizer(`Campo ${f.indice + 1} de ${f.campos.length} — ${campo.rotulo}. Escreva o valor que eu preencho na tela, um campo por vez.`);
  }
  function responderFormulario(texto) {
    const t = ALDO.norm(texto);
    if (cliquePendente) {
      if (/^(confirmar|sim|pode|isso)$/.test(t)) {
        const alvo = achar(cliquePendente); cliquePendente = null; chips = ['Como funciona?'];
        if (alvo) { destacar(alvo); dizer('Confirmado: clicando agora.'); setTimeout(() => alvo.click(), 600); }
        else dizer('O botão não está mais visível, então não cliquei em nada.');
        return true;
      }
      if (/^(nao|nao pode)$/.test(t)) { cliquePendente = null; chips = ['Como funciona?']; dizer('Cancelado: não cliquei em nada.'); return true; }
    }
    if (!formulario) return false;
    const f = formulario;
    if (f.indice >= f.campos.length) {
      if (/^(confirmar|sim|pode|enviar)$/.test(t)) {
        const achado = camposFormulario(); formulario = null; chips = ['Como funciona?'];
        const submit = achado?.form.querySelector("button[type='submit'], button:not([type])");
        if (submit) { destacar(submit); dizer('Confirmado: enviando o formulário pela tela…'); setTimeout(() => submit.click(), 600); }
        else dizer('Não achei o botão de enviar; confira a tela.');
        return true;
      }
      if (t === 'corrigir') {
        chips = f.campos.slice(0, 5).map(c => `Corrigir ${c.rotulo}`);
        dizer('Corrigir só um campo, sem recomeçar. Qual? ' + f.campos.map(c => `“corrigir ${ALDO.norm(c.rotulo)}”`).join(', ') + '.');
        return true;
      }
      const corrigir = t.match(/^corrigir (.+)$/);
      if (corrigir) {
        const i = f.campos.findIndex(c => ALDO.norm(c.rotulo).includes(corrigir[1]));
        if (i >= 0) { formulario = { ...f, indice: i }; perguntarCampo(formulario); return true; }
      }
      chips = ['Confirmar', 'Corrigir', 'Cancelar'];
      dizer('No resumo é só Confirmar, Corrigir ou Cancelar.');
      return true;
    }
    const campo = f.campos[f.indice], valor = texto.trim();
    const el = camposFormulario()?.campos[f.indice]?.el;
    if (campo.tipo === 'password') {
      if (!/^(pronto|digitei|feito)$/.test(t)) { dizer('Senha não vai pelo chat. Digite direto no campo destacado e me diga “pronto”.'); return true; }
    } else if (campo.tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor)) {
      dizer('Esse e-mail não parece válido (ex.: nome@empresa.com.br). Escreva de novo; nada foi enviado.');
      return true;
    } else if (el) {
      destacar(el); el.focus({ preventScroll: true });
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
        : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, valor);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const valores = [...f.valores];
    const corrigindo = Boolean(f.valores[f.indice]) && f.valores.filter(Boolean).length >= f.campos.length - 1;
    valores[f.indice] = campo.tipo === 'password' ? '(senha)' : valor;
    formulario = { campos: f.campos, indice: corrigindo ? f.campos.length : f.indice + 1, valores };
    if (formulario.indice >= f.campos.length) {
      chips = ['Confirmar', 'Corrigir', 'Cancelar'];
      dizer('Resumo do formulário preenchido na tela:\n' +
        f.campos.map((c, i) => `• ${c.rotulo}: ${c.tipo === 'password' ? '(senha digitada por você)' : valores[i] || '(vazio)'}`).join('\n') +
        '\nÉ isso mesmo? Confirmar envia; Corrigir ajusta um campo; Cancelar não envia nada.');
    } else perguntarCampo(formulario);
    return true;
  }
  function executarTela(texto) {
    const cmd = ALDO.interpretarComandoTela(texto, false);
    if (!cmd) return false;
    if (cmd.tipo === 'topo') { window.scrollTo({ top: 0, behavior: 'smooth' }); dizer('Voltei ao topo da página.'); }
    else if (cmd.tipo === 'tela-cheia') { if (cmd.entrar !== painel.classList.contains('cheia')) alternarCheia(); }
    else if (cmd.tipo === 'minimizar') { dizer('Minimizei o chat — a conversa fica guardada aqui.'); setTimeout(fechar, 500); }
    else if (cmd.tipo === 'cookies') {
      document.querySelector('[data-cookies]')?.click();
      dizer('Abri as preferências de cookies: essenciais sempre ligados, medição só se você aceitar. Recusar é respeitado.');
    }
    else if (cmd.tipo === 'tema') dizer('Esta página não tem troca de tema claro/escuro, então não vou fingir que mudei.');
    else if (cmd.tipo === 'voltar') { dizer('Voltando para a página anterior…'); setTimeout(() => history.back(), 400); }
    else if (cmd.tipo === 'imprimir') { dizer('Abrindo a impressão do navegador — quem confirma é você.'); setTimeout(() => window.print(), 400); }
    else if (cmd.tipo === 'menu') dizer('Nesta página não há menu escondido: os links estão no topo e no rodapé.');
    else if (cmd.tipo === 'navegar') { dizer(`Abrindo ${cmd.rotulo}…`); setTimeout(() => { location.href = cmd.href; }, 500); }
    else if (cmd.tipo === 'exportar') dizer('Na apresentação não há download. Dentro do app, em Dados, dá para exportar Excel, CSV, JSON, PDF e OFX e gerar backup.');
    else if (cmd.tipo === 'clicar') {
      const alvo = achar(cmd.termo);
      if (!alvo) dizer(`Não achei um botão ou link visível chamado “${cmd.termo}” nesta página, e não vou inventar.`);
      else if (cmd.destrutivo) {
        destacar(alvo); cliquePendente = cmd.termo; chips = ['Confirmar', 'Cancelar'];
        dizer('Destaquei o botão na tela. Isso altera dado, então confirmo antes: posso clicar? Nada foi feito ainda.');
      } else { destacar(alvo); dizer('Clicando para você ver…'); setTimeout(() => alvo.click(), 700); }
    }
    else if (cmd.tipo === 'preencher-formulario') {
      const achado = camposFormulario();
      if (!achado) dizer('Não há formulário visível nesta página para preencher agora.');
      else {
        formulario = { campos: achado.campos.map(({ rotulo, tipo }) => ({ rotulo, tipo })), indice: 0, valores: achado.campos.map(() => '') };
        dizer(`Achei o formulário com ${achado.campos.length} campo(s). Pergunto um por vez e preencho na tela; só envio depois do resumo e da sua confirmação.`);
        perguntarCampo(formulario);
      }
    }
    else if (cmd.tipo === 'impossivel') dizer('Isso eu não consigo pelo navegador — e não vou fingir que fiz. Preparo a mensagem pronta no WhatsApp/e-mail para você enviar.');
    return true;
  }
  function aplicar(r) {
    if (r.descoberta !== undefined) descoberta = r.descoberta;
    if (r.email !== undefined) email = r.email;
    if (r.resumoDescoberta) resumoDesc = r.resumoDescoberta;
    chips = r.chips || chips;
    dizer(r.texto, r.link);
  }
  function responder(texto) {
    historico.push({ eu: true, texto });
    const t = ALDO.norm(texto);
    if (/^(para|parar|cancela|cancelar|stop|chega)$/.test(t)) { parar(); return; }
    if (descoberta) { aplicar(ALDO.avancarDescoberta(descoberta, texto)); return; }
    if (email) { aplicar(ALDO.avancarEmail(email, texto)); return; }
    if (responderFormulario(texto)) { render(); return; }
    if (/enviar e-?mail guiado|montar e-?mail|falar com o allan por e-?mail/.test(t)) { aplicar(ALDO.iniciarEmail(resumoDesc)); return; }
    const nova = ALDO.iniciarDescoberta(texto);
    if (nova) { aplicar(nova); return; }
    const legal = ALDO.legalResposta(texto, false);
    if (legal) { aplicar(legal); return; }
    const menu = ALDO.menuConsultivo(texto, false);
    if (menu) { aplicar(menu); return; }
    if (executarTela(texto)) { render(); return; }
    chips = ['Como funciona?', 'O que dizem os termos?', 'Enviar e-mail guiado'];
    dizer('Não encontrei isso e não vou inventar. Posso conduzir a descoberta do que você quer controlar, explicar termos/privacidade/cookies, montar e-mail guiado ou navegar pela página.');
  }
  fab.onclick = () => { painel.hidden = !painel.hidden; if (!painel.hidden) { render(); painel.querySelector('input')?.focus({ preventScroll: true }); } };
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || painel.hidden) return;
    if (ocupado()) parar();
    else if (painel.classList.contains('cheia')) alternarCheia();
    else fechar();
  });
  render();
})();
