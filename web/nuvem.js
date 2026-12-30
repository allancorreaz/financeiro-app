'use strict';
/* Conta (Supabase), sincronização, planos, privacidade e painel do administrador. */
const SK='meucaixa.sessao',BK='meucaixa.base',DK='meucaixa.dono';
const ler=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const gravar=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const ON=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_KEY);
let ses=ler(SK),sit=null,estado='',timer,rodando=false,denovo=false;

/* ---- mesclagem em 3 vias (base = último estado sincronizado) ---- */
const estavel=o=>Array.isArray(o)?'['+o.map(estavel)+']':o&&typeof o==='object'?'{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+estavel(o[k])).join(',')+'}':JSON.stringify(o);
const LISTAS=['accounts','cards','cats','goals','tx'];
function mesclar(base,loc,rem){const out={...rem,...loc};
 for(const k of LISTAS){const B=new Map((base?.[k]||[]).map(x=>[x.id,estavel(x)])),L=new Map((loc[k]||[]).map(x=>[x.id,x])),R2=new Map((rem[k]||[]).map(x=>[x.id,x]));
  out[k]=[...new Set([...R2.keys(),...L.keys()])].map(i=>{const l=L.get(i),r=R2.get(i),b=B.get(i);if(l&&r)return estavel(l)===b?r:l;if(l)return b===estavel(l)?null:l;return b===estavel(r)?null:r}).filter(Boolean)}
 const bp=base?.invPaid||{},lp=loc.invPaid||{},rp=rem.invPaid||{};out.invPaid={};
 for(const k of new Set([...Object.keys(lp),...Object.keys(rp)])){const v=!!lp[k]!==!!bp[k]?!!lp[k]:!!rp[k];if(v)out.invPaid[k]=true}
 return out}
const vazio=d=>!d.tx.length&&!d.cards.length&&!d.goals.length&&d.accounts.every(a=>!a.initial)&&d.accounts.length<2;
/* 1ª vez num aparelho: une contas, cartões e categorias de mesmo nome para não duplicar */
function alinhar(loc,rem){const d=structuredClone(loc),map={};
 for(const k of ['accounts','cards','cats'])for(const x of d[k]){const y=(rem[k]||[]).find(y=>y.id!==x.id&&norm(y.name)===norm(x.name)&&y.type===x.type);if(y){map[x.id]=y.id;if(k==='cats')y.subs=[...new Set([...y.subs,...x.subs])];if(k==='accounts'&&x.initial&&!y.initial)y.initial=x.initial}}
 for(const k of ['accounts','cards','cats'])d[k]=d[k].filter(x=>!map[x.id]);
 for(const t of d.tx)for(const f of ['acc','to','card','cat'])if(map[t[f]])t[f]=map[t[f]];
 for(const c of d.cards)if(map[c.acc])c.acc=map[c.acc];
 d.invPaid=Object.fromEntries(Object.entries(d.invPaid||{}).map(([k,v])=>{const[c,m]=k.split('|');return[(map[c]||c)+'|'+m,v]}));
 return d}

/* ---- API ---- */
async function api(path,{method='GET',body,headers={},auth=true}={}){
 if(auth&&ses&&ses.expira<Date.now()+60000)await renovar();
 const r=await fetch(CFG.SUPABASE_URL+path,{method,headers:{apikey:CFG.SUPABASE_KEY,'Content-Type':'application/json',...(auth&&ses?{Authorization:'Bearer '+ses.access_token}:{}),...headers},body:body&&JSON.stringify(body)});
 const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch(e){}
 if(!r.ok){const e=new Error(j?.error_description||j?.msg||j?.message||j?.error||'Erro '+r.status);e.status=r.status;throw e}return j}
const guardar=j=>{ses={access_token:j.access_token,refresh_token:j.refresh_token,expira:Date.now()+(+j.expires_in||3600)*1000,user:j.user||ses?.user};gravar(SK,ses)};
async function renovar(){try{guardar(await api('/auth/v1/token?grant_type=refresh_token',{method:'POST',auth:false,body:{refresh_token:ses.refresh_token}}))}catch(e){if(e.status>=400&&e.status<500){ses=null;gravar(SK,null)}throw e}}
const rpc=(n,b={})=>api('/rest/v1/rpc/'+n,{method:'POST',body:b});

async function sincronizar(){if(!ON||!ses||!navigator.onLine)return;if(rodando){denovo=true;return}rodando=true;
 try{if(!await temAceite()){pedirAceite();return}
  const uid=ses.user.id;
  for(let i=0;i<3;i++){const[row]=await api('/rest/v1/dados?select=doc,rev');let base=ler(BK),loc=db;
   const dono=ler(DK);
   if(dono!==uid){base=null;
    if(dono&&!vazio(loc)){gravar('meucaixa.anterior',loc);loc=row?.doc||fresh()}
    else if(row){loc=vazio(loc)?row.doc:alinhar(loc,row.doc)}}
   const novo=row?mesclar(base,loc,row.doc):loc;
   if(row&&estavel(novo)===estavel(row.doc)){aplicar(novo,uid);break}
   if(sit&&['suspenso','bloqueado'].includes(sit.situacao)){estado='Somente leitura: assinatura '+sit.situacao+'. Você ainda pode exportar.';return}
   const res=row?await api(`/rest/v1/dados?user_id=eq.${uid}&rev=eq.${row.rev}`,{method:'PATCH',headers:{Prefer:'return=representation'},body:{doc:novo,rev:row.rev+1,atualizado_em:new Date().toISOString()}})
    :await api('/rest/v1/dados',{method:'POST',headers:{Prefer:'return=representation'},body:{doc:novo}});
   if(res?.length){aplicar(novo,uid);break}}
  estado='Sincronizado às '+now()}
 catch(e){estado=e.status===403?'A nuvem recusou a gravação. Seus dados continuam neste aparelho.':'Não sincronizou: '+e.message}
 finally{rodando=false;if(view==='Conta'&&!$('#modal').innerHTML)render();if(denovo){denovo=false;agendar()}}}
function aplicar(d,uid){const mudou=estavel(d)!==estavel(db);db=d;gravar(BK,d);gravar(DK,uid);if(mudou){salvarLocal();if(!$('#modal').innerHTML)render()}}
const salvarLocal=save;const agendar=()=>{clearTimeout(timer);timer=setTimeout(sincronizar,1200)};
save=function(){salvarLocal();if(ses)agendar()};

/* ---- consentimento (registrado no servidor com data e hora) ---- */
let aceitou=null;
async function temAceite(){if(aceitou===ses.user.id)return true;const r=await api(`/rest/v1/consentimentos?select=id&tipo=eq.termos&versao=eq.${encodeURIComponent(CFG.VERSAO_TERMOS)}&limit=1`);if(r.length)aceitou=ses.user.id;return!!r.length}
const caixa=(n,txt,extra='')=>`<label class="aceite-label"><input type="checkbox" name="${n}" ${extra} class="fnone"> <span>${txt}</span></label>`;
const txtTermos='Li e aceito os <a href="/termos.html" target="_blank" class="ctx">Termos de Uso</a> e a <a href="/privacidade.html" target="_blank" class="ctx">Política de Privacidade</a>.';
function pedirAceite(){if($('#aceite'))return;$('#modal').innerHTML=`<div class="shade"><form class="sheet" id="aceite"><h2>Antes de sincronizar</h2>${caixa('termos',txtTermos,'required')}<button class="btn">Continuar</button><button type="button" class="btn sec" data-a="sair">Sair</button></form></div>`}

/* ---- telas ---- */
const enviar={
 async entrar(f,criar){const email=f.email.trim(),password=f.senha;
  if(criar){if(!f.termos)throw new Error('Marque o aceite dos termos para criar a conta');
   const j=await api('/auth/v1/signup',{method:'POST',auth:false,body:{email,password,data:{termos_versao:CFG.VERSAO_TERMOS,marketing:f.marketing?'true':'false'}}});
   if(!j.access_token){toast('Confira seu e-mail para confirmar a conta');return}guardar(j)}
  else guardar(await api('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email,password}}));
  await depoisDeEntrar()}};
async function depoisDeEntrar(){try{await rpc('registrar_acesso');sit=await rpc('minha_situacao');if(sit.admin&&!MENU.includes('Admin'))MENU.push('Admin')}catch(e){}render();await sincronizar()}
async function sair(apagar){try{await sincronizar();await api('/auth/v1/logout',{method:'POST'})}catch(e){}ses=null;sit=null;aceitou=null;estado='';gravar(SK,null);
 if(apagar){gravar(BK,null);gravar(DK,null);gravar('meucaixa.anterior',null);db=fresh();salvarLocal()}close();render()}
const reais=c=>c?R(c):'Grátis';
V.Conta=()=>{if(!ON)return`<section class="card"><h2>Conta na nuvem</h2><p>Ainda não está ligada. Seus dados continuam só neste aparelho; faça backup em <b>Importar e Exportar</b>.</p></section>`;
 if(!ses)return`<form class="card col12" id="login"><h2>Entrar ou criar conta</h2>${fld('email','E-mail','','type="email" autocomplete="email" required')}${fld('senha','Senha (mínimo 8)','','type="password" minlength="8" autocomplete="current-password" required')}
  <button class="btn" value="entrar">Entrar</button><p class="mut">Para criar conta, marque o aceite:</p>${caixa('termos',txtTermos)}${caixa('marketing','Quero receber novidades por e-mail (opcional).')}<button class="btn sec" value="criar">Criar conta</button>
  ${CFG.GOOGLE?'<button type="button" class="btn sec" data-a="google">Entrar com Google</button>':''}<button type="button" class="pill" data-a="esqueci">Esqueci a senha</button></form>`;
 return`<section class="card"><h2>${esc(ses.user.email)}</h2><p class="mut">${esc(estado||'Conectado')}</p><p class="mut">Plano: ${esc(sit?.plano||'gratis')} · situação: ${esc(sit?.situacao||'ativo')}</p>
  ${sit?.situacao==='atrasado'?'<p class="warn">Pagamento atrasado. A gravação na nuvem será suspensa 5 dias após o vencimento.</p>':''}
  <button class="btn mt10" data-a="sync">Sincronizar agora</button><button class="btn sec mt10" data-a="sair">Sair e manter dados no aparelho</button><button class="btn sec mt10" data-a="sairapagar">Sair e apagar deste aparelho</button></section>
  ${sit&&sit.plano&&sit.plano!=='gratis'&&!sit.cancelada_em?'<section class="card"><button class="btn sec" data-a="cancelar">Cancelar assinatura</button></section>':''}
  <section class="card"><h2>Excluir conta</h2><p class="mut">Apaga sua conta e os dados na nuvem. Não dá para desfazer. Exporte antes.</p><button class="btn sec out mt10" data-a="excluir">Excluir minha conta</button></section>`};
V.Planos=()=>`${CFG.VENDAS_ABERTAS?'':'<p class="card warn">Assinaturas ainda não estão à venda. Preços são uma proposta e nada é cobrado.</p>'}${CFG.PLANOS.map(p=>`<section class="card"><h2>${esc(p.nome)}</h2><b class="fs22">${reais(p.mensal)}${p.mensal?' /mês':''}</b>${p.anual?`<p class="mut">ou ${R(p.anual)} por ano</p>`:''}<ul class="ulm">${p.itens.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>${p.mensal&&CFG.VENDAS_ABERTAS?`<div class="two mt10"><button class="btn" data-a="assinar" data-v="mensal" data-id="${p.id}">Mensal</button><button class="btn sec" data-a="assinar" data-v="anual" data-id="${p.id}">Anual</button></div>`:''}</section>`).join('')}`;
function assinar(pid,periodo){if(!ses){view='Conta';render();return toast('Entre na sua conta primeiro')}
 const p=CFG.PLANOS.find(p=>p.id===pid),v=R(p[periodo]),prox=br(addMD(today(),periodo==='mensal'?1:12))+'/'+addMD(today(),periodo==='mensal'?1:12).slice(0,4);
 $('#modal').innerHTML=`<div class="shade"><form class="sheet" id="rec"><h2>Assinatura ${esc(p.nome)}</h2><p class="warn"><b>Cobrança RECORRENTE de ${v} ${periodo==='mensal'?'por mês':'por ano'}.</b></p><p>1ª cobrança hoje; próxima em ${prox}. Renova sozinha até você cancelar em Menu → Conta → Cancelar assinatura. Arrependimento em 7 dias com reembolso integral (<a href="/cancelamento.html" target="_blank" class="ctx">regras</a>).</p>
 <input type="hidden" name="plano" value="${p.id}"><input type="hidden" name="periodo" value="${periodo}">${fld('cpf','CPF ou CNPJ (exigido pelo meio de pagamento)','','inputmode="numeric" required')}${caixa('recorrencia',`Entendi que é recorrente e autorizo a cobrança de ${v} ${periodo==='mensal'?'todo mês':'todo ano'}.`,'required')}<button class="btn">Ir para o pagamento</button><button type="button" class="btn sec" data-a="close">Voltar</button></form></div>`}
const funcao=b=>api('/functions/v1/assinatura',{method:'POST',body:b});
V.Privacidade=()=>`<section class="card"><h2>Seus dados e documentos</h2>${[['privacidade','Política de Privacidade'],['cookies','Política de Cookies'],['termos','Termos de Uso'],['cancelamento','Cancelamento e reembolso']].map(([u,n])=>`<a class="row ctx" href="/${u}.html">${n}</a>`).join('')}<button class="btn sec mt12" data-cookies>Gerenciar cookies</button><button class="btn mt10" data-a="go" data-v="Importar e Exportar">Exportar meus dados</button></section>`;
let assinantes=[];
V.Admin=()=>`<section class="card"><h2>Assinantes (${assinantes.length})</h2><button class="btn sec" data-a="adm">Atualizar lista</button>${assinantes.map(u=>`<div class="row"><div class="g"><div>${esc(u.email)}</div><div class="mut">${esc(u.plano)} · vence ${u.vencimento?esc(u.vencimento):'—'} · ${esc(u.situacao)}</div></div><button class="pill" data-a="bloq" data-id="${esc(u.user_id)}" data-v="${!u.bloqueado}">${u.bloqueado?'Liberar':'Bloquear'}</button></div>`).join('')}</section>`;
const carregarAdmin=async()=>{assinantes=await rpc('admin_listar');render()};
MENU.push('Conta','Planos','Privacidade');

/* ---- eventos ---- */
const erro=e=>toast(e.message||'Algo deu errado');
forms.sync=()=>sincronizar().then(()=>toast(estado));
forms.sair=()=>sair(false);forms.sairapagar=()=>sair(true);
forms.google=()=>{location.href=CFG.SUPABASE_URL+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(location.origin+location.pathname)};
forms.esqueci=()=>{const email=$('#email').value.trim();if(!email)return toast('Informe o e-mail acima');api('/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+location.pathname),{method:'POST',auth:false,body:{email}}).then(()=>toast('Se houver conta, enviamos um e-mail'),erro)};
forms.adm=()=>carregarAdmin().catch(erro);
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const{a,v,id:i}=b.dataset;
 if(a==='bloq')rpc('admin_bloquear',{alvo:i,valor:v==='true'}).then(carregarAdmin,erro);
 if(a==='assinar')assinar(i,v);
 if(a==='excluir'||a==='cancelar'){if(!b.dataset.armed){b.dataset.armed=1;b.textContent='Toque de novo para confirmar';return}
  const pago=sit?.plano&&sit.plano!=='gratis'&&!sit.cancelada_em;
  (async()=>{if(pago)await funcao({acao:'cancelar'});
   if(a==='excluir'){await rpc('excluir_minha_conta');ses=null;sit=null;gravar(SK,null);gravar(BK,null);gravar(DK,null);toast('Conta excluída. Os dados seguem só neste aparelho.')}
   else{sit=await rpc('minha_situacao');toast('Assinatura cancelada')}render()})().catch(erro)}});
document.addEventListener('submit',e=>{const f=e.target,d=()=>Object.fromEntries(new FormData(f));
 if(f.id==='login'){e.preventDefault();enviar.entrar(d(),e.submitter?.value==='criar').catch(erro)}
 if(f.id==='aceite'){e.preventDefault();rpc('registrar_consentimento',{p_tipo:'termos',p_versao:CFG.VERSAO_TERMOS,p_aceito:true}).then(()=>{aceitou=ses.user.id;close();sincronizar()},erro)}
 if(f.id==='rec'){e.preventDefault();const x=d();funcao({acao:'assinar',plano:x.plano,periodo:x.periodo,cpf:x.cpf.replace(/\D/g,''),recorrencia:!!x.recorrencia,versao:CFG.VERSAO_TERMOS}).then(r=>{if(r.url)location.href=r.url},erro)}});
addEventListener('online',sincronizar);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sincronizar()});
(async()=>{const h=new URLSearchParams(location.hash.slice(1));
 if(ON&&h.get('access_token')){history.replaceState(null,'',location.pathname);ses={access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),expira:Date.now()+3500000};
  try{ses.user=await api('/auth/v1/user');gravar(SK,ses);
   if(h.get('type')==='recovery'){const s=prompt('Nova senha (mínimo 8 caracteres)');if(s?.length>=8){await api('/auth/v1/user',{method:'PUT',body:{password:s}});toast('Senha trocada')}}}catch(e){ses=null}}
 render();if(ON&&ses)depoisDeEntrar()})();

/* teclado: Esc fecha janelas */
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#modal').innerHTML&&!$('#aceite'))close()});
/* teclado: ao abrir janela ou menu, o foco entra nela e o Tab não sai; ao fechar, volta */
const FOCAVEIS='button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea,a[href]';
const dentro=()=>[...$('#modal').querySelectorAll(FOCAVEIS)].filter(e=>e.offsetParent!==null||e.getClientRects().length);
let antes=null;
new MutationObserver(()=>{const m=$('#modal');if(m.firstElementChild){if(!m.contains(document.activeElement))dentro()[0]?.focus()}else if(antes?.isConnected){antes.focus();antes=null}}).observe($('#modal'),{childList:true});
document.addEventListener('focusin',e=>{if(!$('#modal').contains(e.target))antes=e.target});
document.addEventListener('keydown',e=>{if(e.key!=='Tab'||!$('#modal').firstElementChild)return;const l=dentro();if(!l.length)return;const i=l.indexOf(document.activeElement);
 if(e.shiftKey&&i<=0){e.preventDefault();l[l.length-1].focus()}else if(!e.shiftKey&&(i<0||i===l.length-1)){e.preventDefault();l[0].focus()}});
