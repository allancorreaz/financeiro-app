'use strict';
const KEY='meucaixa.v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const R=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const cents=s=>{s=String(s).replace(/[^\d,.-]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/\.\d{3}$/.test(s))s=s.replace(/\./g,'');return Math.round(parseFloat(s||0)*100)||0};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>iso(new Date());
const addM=(m,n)=>{const[y,mm]=m.split('-').map(Number);return iso(new Date(y,mm-1+n,1)).slice(0,7)};
const addMD=(d,n)=>{const m=addM(d.slice(0,7),n),[y,mm]=m.split('-').map(Number);return m+'-'+String(Math.min(+d.slice(8),new Date(y,mm,0).getDate())).padStart(2,'0')};
const mName=(m,o={month:'long',year:'numeric'})=>new Date(m+'-15T12:00').toLocaleDateString('pt-BR',o);
const br=d=>d.slice(8)+'/'+d.slice(5,7);

function fresh(){
 const c=(n,type,color,subs=[])=>({id:id(),name:n,type,color,budget:0,subs});
 return{accounts:[{id:id(),name:'Banco Inter',initial:0}],cards:[],goals:[],invPaid:{},tx:[],cats:[
 c('Alimentação','d','#c4ada2',['Mercado','Delivery','Lanche']),c('Moradia','d','#b59ae0',['Aluguel','Luz','Água','Gás','Internet']),c('Transporte','d','#f6d479',['Uber','99','Ônibus','Combustível']),c('Lazer','d','#8c96d8'),c('Serviços','d','#f7c173',['Assinaturas','Celular']),c('Saúde','d','#74d3e0'),c('Cuidados pessoais','d','#7db8f7'),c('Princípios','d','#7ee8a6',['Dízimo','Oferta']),c('Investimento','d','#85ad7c'),c('Outros','d','#a3a8d8'),
 c('Salário','r','#9bd18f'),c('Freelance','r','#d4d4d8'),c('Reembolsos','r','#f7b962'),c('Outras receitas','r','#b9bec7')]}}
let db;try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!db||!db.tx)db=fresh();
let view='Resumo',month=today().slice(0,7),filter='todas',query='',chat=[];
let aldoChips=null,aldoEmail=null,aldoResumo=undefined,aldoPendente=null,aldoFluxo=null,aldoFormulario=null,aldoClique=null;
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){toast('Não consegui salvar neste navegador')}}
function toast(t){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2500)}

/* regras de cálculo */
const cat=i=>db.cats.find(c=>c.id===i)||{name:'Sem categoria',color:'#888',subs:[],budget:0};
const acc=i=>db.accounts.find(a=>a.id===i)||{name:'—'};
const card=i=>db.cards.find(c=>c.id===i);
function invoiceOf(date,c){let m=date.slice(0,7);if(+date.slice(8)>c.close)m=addM(m,1);if(c.due<=c.close)m=addM(m,1);return m}
const eff=t=>t.card?t.inv:t.date.slice(0,7);
const isPaid=t=>t.card?!!db.invPaid[t.card+'|'+t.inv]:t.paid;
const sign=t=>t.type==='a'?t.val:t.type==='r'?t.val:t.type==='d'?-t.val:0;
const inMonth=(m,type)=>db.tx.filter(t=>eff(t)===m&&(!type||t.type===type));
const sum=a=>a.reduce((s,t)=>s+t.val,0);
const invTotal=a=>a.reduce((s,t)=>s-sign(t),0);
const now=()=>new Date().toTimeString().slice(0,5);
const when=t=>t.date+' '+(t.time||'');
const opening=()=>db.accounts.reduce((s,a)=>s+a.initial,0);
const balance=(m,onlyPaid)=>opening()+db.tx.filter(t=>eff(t)<=m&&(!onlyPaid||isPaid(t))).reduce((s,t)=>s+sign(t),0);
const accBalance=a=>a.initial+db.tx.reduce((s,t)=>{if(t.type==='t')return s+(t.to===a.id?t.val:0)-(t.acc===a.id?t.val:0);const payer=t.card?card(t.card)?.acc:t.acc;return s+(payer===a.id&&isPaid(t)?sign(t):0)},0);
function byCat(m,type='d'){const o={};inMonth(m,type).forEach(t=>o[t.cat]=(o[t.cat]||0)+t.val);return Object.entries(o).sort((a,b)=>b[1]-a[1])}
function canSpend(){const m=today().slice(0,7),[y,mm]=m.split('-').map(Number),left=new Date(y,mm,0).getDate()-new Date().getDate()+1;return Math.max(0,Math.floor(balance(m,false)/left))}
function alerts(m){const out=[],prev=addM(m,-1),before=Object.fromEntries(byCat(prev));
 byCat(m).forEach(([k,v])=>{const c=cat(k);if(c.budget&&v>=c.budget*.8)out.push(v>c.budget?`${c.name} estourou o orçamento em ${R(v-c.budget)}. Segure novos gastos aqui até o mês virar.`:`${c.name} já usou ${Math.round(v/c.budget*100)}% do orçamento. Restam ${R(c.budget-v)}.`);
 else if(before[k]&&v>before[k]*1.2&&v-before[k]>5000)out.push(`${c.name} está ${R(v-before[k])} acima do mês passado. Voltar ao nível anterior já economiza isso.`)});
 if(balance(m,false)<0)out.push(`A previsão para ${mName(m,{month:'long'})} fecha negativa em ${R(-balance(m,false))}. Adie o que não for essencial.`);
 const late=db.tx.filter(t=>!t.card&&t.type==='d'&&!t.paid&&t.date<today());if(late.length)out.push(`${late.length} despesa(s) vencida(s) sem pagar: ${R(sum(late))}.`);
 return out.slice(0,4)}
function subscriptions(){const g={};db.tx.filter(t=>t.type==='d').forEach(t=>{const k=t.desc.toLowerCase().replace(/\s*\d+\/\d+$/,'').trim()+'|'+t.val;(g[k]=g[k]||{t,m:new Set()}).m.add(t.date.slice(0,7))});return Object.values(g).filter(x=>x.m.size>=3&&!x.t.of).map(x=>x.t)}

/* lançamentos */
function addTx(t,rep,n){const c=t.card&&card(t.card),group=id(),count=rep==='fixa'?24:rep==='parc'?Math.max(2,n):1;
 for(let i=0;i<count;i++){const x={...t,id:id(),date:addMD(t.date,i)};if(c)x.inv=addM(t.inv||invoiceOf(t.date,c),i);
  if(rep==='parc'){x.of=count;x.n=i+1;x.val=Math.floor(t.val/count)+(i===0?t.val%count:0)}
  if(count>1){x.group=group;if(i>0)x.paid=false}db.tx.push(x)}save()}

/* gráficos */
function bars(ms){const d=ms.map(m=>[sum(inMonth(m,'r')),sum(inMonth(m,'d'))]),max=Math.max(1,...d.flat());
 return`<svg viewBox="0 0 320 150" role="img" aria-label="Receitas e despesas por mês">${d.map((v,i)=>{const x=i*320/ms.length+8;return v.map((n,j)=>`<rect x="${x+j*19}" y="${125-n/max*115}" width="16" height="${n/max*115}" rx="4" fill="${j?'#f08a86':'#86d9a4'}"/>`).join('')+`<text x="${x+17}" y="142" fill="#b8b8b8" font-size="11" text-anchor="middle">${mName(ms[i],{month:'short'}).replace('.','')}</text>`}).join('')}</svg>`}
function daily(m){const[y,mm]=m.split('-').map(Number),n=new Date(y,mm,0).getDate(),d=Array(n).fill(0);db.tx.filter(t=>t.type==='d'&&t.date.startsWith(m)).forEach(t=>d[+t.date.slice(8)-1]+=t.val);
 let a=0;const acum=d.map(v=>a+=v),max=Math.max(1,...d),top=Math.max(1,a),x=i=>6+i*308/(n-1);
 return`<svg viewBox="0 0 320 130" role="img" aria-label="Gasto diário e acumulado">${d.map((v,i)=>`<rect x="${x(i)-3}" y="${110-v/max*100}" width="6" height="${v/max*100}" rx="2" fill="#f08a86"/>`).join('')}<polyline fill="none" stroke="#d4d4d8" stroke-width="2.5" points="${acum.map((v,i)=>x(i)+','+(110-v/top*100)).join(' ')}"/><text x="6" y="126" fill="#b8b8b8" font-size="10">dia 1</text><text x="314" y="126" fill="#b8b8b8" font-size="10" text-anchor="end">dia ${n}</text></svg><div class="mut"><span class="out">■</span> por dia · <span class="cac">■</span> acumulado ${R(a)} (pela data da compra, com cartão)</div>`}
function donut(list){const tot=list.reduce((s,x)=>s+x[1],0);if(!tot)return'<p class="mut">Sem lançamentos neste mês.</p>';let off=25;
 return`<svg viewBox="0 0 42 42" class="donut" role="img" aria-label="Divisão por categoria">${list.map(([k,v])=>{const p=v/tot*100,s=`<circle cx="21" cy="21" r="15.9" fill="none" stroke="${esc(cat(k).color)}" stroke-width="6" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${off}"/>`;off-=p;return s}).join('')}</svg>`}
function ranking(type){const l=byCat(month,type),tot=l.reduce((s,x)=>s+x[1],0);return l.map(([k,v])=>`<div class="mb10"><div class="sb"><span>${esc(cat(k).name)}</span><span>${R(v)} · ${(v/tot*100).toFixed(1).replace('.',',')}%</span></div><div class="bar"><i data-w="${v/l[0][1]*100}" data-bg="${esc(cat(k).color)}"></i></div></div>`).join('')||'<p class="mut">Sem lançamentos neste mês.</p>'}

function txRow(t){const c=cat(t.cat),where=t.type==='t'?acc(t.acc).name+' → '+acc(t.to).name:t.card?card(t.card)?.name:acc(t.acc).name;
 return`<div class="row"><button class="dot" data-a="pay" data-id="${t.id}" aria-label="${isPaid(t)?'Efetivada':'Pendente'}" data-bg="${isPaid(t)?esc(t.type==='t'?'#b8b8b8':c.color):'transparent'}" data-bd="${esc(c.color)}" data-fg="${isPaid(t)?'#10131a':'var(--mut)'}">${isPaid(t)?'✓':'○'}</button><button class="g tl" data-a="edit" data-id="${t.id}"><div>${esc(t.desc)}${t.of?` ${t.n}/${t.of}`:''}</div><div class="mut">${br(t.date)}${t.time?' '+esc(t.time):''} · ${esc(where)} · ${esc(t.type==='t'?'Transferência':t.type==='a'?'Reajuste':c.name)}${t.sub?' / '+esc(t.sub):''}</div></button><div class="r ${t.type==='r'||(t.type==='a'&&t.val>0)?'in':t.type==='d'||t.type==='a'?'out':''}">${R(t.val)}</div></div>`}

const V={
Resumo(){const past=month<=today().slice(0,7),r=sum(inMonth(month,'r')),d=sum(inMonth(month,'d')),al=alerts(month),last=db.tx.filter(t=>eff(t)===month&&t.type==='d'&&t.date<=today()).sort((a,b)=>when(b).localeCompare(when(a))).slice(0,6);
 const tile=(go,color,icon,val,name)=>`<button class="card tile" data-a="go" data-v="${go}"><div class="dot mb8" data-bg="${color}">${icon}</div><b>${R(val)}</b><span class="mut">${name}</span></button>`;
 return`<section class="card"><div class="track"></div><div class="bal"><div><b>${R(past?balance(addM(month,-1),true):balance(addM(month,-1)))}</b><span class="mut">Inicial</span></div><div class="big"><b>${R(balance(month,true))}</b><span class="mut">Saldo atual</span></div><div><b>${R(balance(month))}</b><span class="mut">Previsto</span></div></div></section>
 ${month===today().slice(0,7)?`<section class="card blg"><span class="mut">Pode gastar hoje sem fechar no vermelho</span><div class="big28">${R(canSpend())}</div></section>`:''}
 ${al.map(a=>`<section class="card warn">${esc(a)}</section>`).join('')}
 <div class="grid">${tile('Contas','#93b4f4','🏦',db.accounts.reduce((s,a)=>s+accBalance(a),0),'Contas')}${tile('Cartões','#f6d479','💳',invTotal(inMonth(month).filter(t=>t.card)),'Fatura do mês')}${tile('Transações','#86d9a4','+',r,'Receitas')}${tile('Transações','#f08a86','−',d,'Despesas')}</div>
 <section class="card"><h2>Evolução das despesas</h2>${daily(month)}</section>
 <section class="card"><h2>Últimas despesas</h2>${last.map(txRow).join('')||'<p class="mut">Nada ainda. Toque em + para lançar, ou importe um extrato em Dados.</p>'}</section>
 <section class="card"><h2>Ranking de despesas</h2>${ranking('d')}</section>
 <section class="card"><h2>Ranking de receitas</h2>${ranking('r')}</section>`},
Transações(){const l=inMonth(month).filter(t=>(filter==='todas'||(filter==='pendentes'?!isPaid(t):t.type===filter))&&(t.desc+' '+cat(t.cat).name).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>when(b).localeCompare(when(a)));
 return`<input id="q" placeholder="Buscar" aria-label="Buscar" value="${esc(query)}"><div class="pills">${[['todas','Todas'],['r','Receitas'],['d','Despesas'],['pendentes','Pendentes']].map(([k,n])=>`<button class="pill ${filter===k?'on':''}" data-a="filter" data-v="${k}">${n}</button>`).join('')}</div><section class="card"><div class="mut">Entradas ${R(sum(l.filter(t=>t.type==='r')))} · Saídas ${R(sum(l.filter(t=>t.type==='d')))}</div>${l.map(txRow).join('')||'<p class="mut">Nenhum lançamento.</p>'}</section>`},
Contas(){return`<section class="card">${db.accounts.map(a=>`<button class="row" data-a="account" data-id="${a.id}">${badge(a)}<div class="g"><div>${esc(a.name)}</div>${a.final?`<div class="mut">final ${esc(a.final)}</div>`:''}</div><div class="r">${R(accBalance(a))}</div></button>`).join('')}</section><button class="btn" data-a="account">Nova conta</button><button class="btn sec" data-a="transfer">Transferir entre contas</button><button class="btn sec" data-a="adjust">Reajustar saldo</button>`},
Cartões(){return db.cards.map(c=>{const l=db.tx.filter(t=>t.card===c.id&&t.inv===month),tot=invTotal(l),used=invTotal(db.tx.filter(t=>t.card===c.id&&!isPaid(t)&&(!t.group||t.of||t.inv<=month))),paid=db.invPaid[c.id+'|'+month];
 return`<section class="card"><button class="row" data-a="card" data-id="${c.id}">${badge(c)}<div class="g"><div>${esc(c.name)}${c.final?' · final '+esc(c.final):''}</div><div class="mut">fecha dia ${c.close} · vence dia ${c.due}</div></div><div class="r">${R(tot)}</div></button>${c.limit?`<div class="mut">Limite livre ${R(c.limit-used)}</div><div class="bar"><i data-w="${Math.min(100,used/c.limit*100)}" data-bg="var(--ac)"></i></div>`:''}${l.map(txRow).join('')}<button class="btn sec mt10" data-a="payinv" data-id="${c.id}">${paid?'Fatura paga ✓ (desfazer)':'Marcar fatura como paga'}</button></section>`}).join('')+'<button class="btn" data-a="card">Novo cartão</button>'},
Agente(){const tips=aldoChips||['O que posso fazer?','Lançamento guiado','gastei 35,90 no mercado hoje','posso gastar hoje?','O que vence?','quanto gastei com transporte?','onde economizar?'];
 const ocupado=aldoPendente||aldoFluxo||aldoEmail||aldoFormulario||aldoClique;
 return`<p class="aldo-cab"><img class="aldo-avatar" src="aldo-112.webp" srcset="aldo-112.webp 1x, aldo-224.webp 2x" alt="ALDO, assistente do Allan" width="38" height="38"><strong>ALDO, assistente do Meu Caixa</strong></p><p class="mut">Funciona por regras no próprio aparelho, sem IA externa. Me diga o que quer fazer que eu conduzo passo a passo, mostro na tela e confirmo antes de alterar. Homologação: nuvem desligada, dados neste aparelho. Para falar, use o microfone do teclado.</p><div class="flex8">${ocupado?'<button class="btn aldo-parar-btn" data-a="aldo-parar">PARAR</button>':''}<button class="btn sec wauto" data-a="aldo-cheia">Tela cheia</button><button class="btn sec wauto" data-a="go" data-v="Resumo">Minimizar</button></div>${chat.map(m=>`<div class="msg ${m.me?'me':''}">${m.me?'':'<img class="aldo-msg" src="aldo-112.webp" alt="ALDO, assistente do Allan" width="24" height="24"><strong>ALDO</strong> '}${esc(m.t)}${m.link?` <a href="${esc(m.link.href)}" ${m.link.href.startsWith('http')?'target="_blank" rel="noopener"':''}>${esc(m.link.rotulo)}</a>`:''}</div>`).join('')}<div class="pills">${tips.map(t=>`<button class="pill" data-a="tip">${esc(t)}</button>`).join('')}</div><form id="chat" class="flex8"><input id="say" aria-label="Mensagem" placeholder="Ex.: o que posso fazer?" autocomplete="off"><button class="btn wauto">Enviar</button></form>`},
Orçamentos(){const spent=Object.fromEntries(byCat(month));return`<p class="mut">Toque numa categoria para definir o limite mensal.</p><section class="card">${db.cats.filter(c=>c.type==='d').map(c=>{const v=spent[c.id]||0,p=c.budget?v/c.budget*100:0;return`<button class="row" data-a="category" data-id="${c.id}"><div class="g"><div>${esc(c.name)}</div><div class="bar"><i data-w="${Math.min(100,p)}" data-bg="${p>100?'#f08a86':p>=80?'#f6cf7a':esc(c.color)}"></i></div></div><div class="r">${R(v)}<div class="mut">${c.budget?'de '+R(c.budget):'sem limite'}</div></div></button>`}).join('')}</section>`},
Objetivos(){return db.goals.map(g=>{const p=Math.min(100,g.saved/g.target*100||0);return`<button class="card tl" data-a="goal" data-id="${g.id}"><h2>${esc(g.name)}</h2>${R(g.saved)} de ${R(g.target)}<div class="bar"><i data-w="${p}" data-bg="var(--ac)"></i></div><div class="mut">${g.date&&g.saved<g.target?'Guardar '+R(Math.ceil((g.target-g.saved)/Math.max(1,(new Date(g.date+'-01')-new Date(month+'-01'))/26298e5)))+' por mês até '+mName(g.date):Math.round(p)+'% concluído'}</div></button>`}).join('')+'<button class="btn" data-a="goal">Novo objetivo</button>'},
Gráficos(){return`<section class="card"><h2>Despesas por categoria</h2>${donut(byCat(month))}<div class="mt14">${ranking('d')}</div></section><section class="card"><h2>Receitas × despesas</h2>${bars([-5,-4,-3,-2,-1,0].map(n=>addM(month,n)))}</section><section class="card"><h2>Dia a dia</h2>${daily(month)}</section>`},
Relatórios(){const subs=subscriptions();return`<section class="card"><h2>Previsão dos próximos meses</h2><table><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Saldo</th></tr>${[0,1,2,3,4,5].map(n=>{const m=addM(month,n),b=balance(m);return`<tr><td>${mName(m,{month:'short',year:'2-digit'})}</td><td class="in">${R(sum(inMonth(m,'r')))}</td><td class="out">${R(sum(inMonth(m,'d')))}</td><td class="${b<0?'out':''}">${R(b)}</td></tr>`}).join('')}</table></section>
 <section class="card"><h2>Simular parcelamento</h2><div class="two"><input id="simv" inputmode="decimal" placeholder="Valor total" aria-label="Valor total"><input id="simn" type="number" min="1" placeholder="Parcelas" aria-label="Parcelas"></div><button class="btn sec my10" data-a="sim">E se eu comprar?</button><div id="simr"></div></section>
 <section class="card"><h2>Assinaturas e gastos repetidos</h2>${subs.length?[...new Map(subs.map(t=>[t.desc.toLowerCase(),t])).values()].map(t=>`<div class="row"><div class="g"><div>${esc(t.desc)}</div></div><div class="r">${R(t.val)}<div class="mut">${R(t.val*12)}/ano</div></div></div>`).join(''):'<p class="mut">Aparecem quando o mesmo valor se repete em 3 meses.</p>'}</section>`},
Categorias(){return['d','r'].map(k=>`<section class="card"><h2>${k==='d'?'Despesas':'Receitas'}</h2>${db.cats.filter(c=>c.type===k).map(c=>`<button class="row" data-a="category" data-id="${c.id}"><div class="dot" data-bg="${esc(c.color)}">${esc(c.name[0])}</div><div class="g"><div>${esc(c.name)}</div><div class="mut">${esc(c.subs.join(', '))}</div></div></button>`).join('')}</section>`).join('')+'<button class="btn" data-a="category">Nova categoria</button>'},
Dados(){return`<section class="card"><h2>Importar extrato ou fatura</h2><p class="mut">Excel (.xlsx), CSV, TXT, OFX, JSON ou tabela HTML. PDF e print ainda não.</p><label for="dest" class="mt10">Destino (se o arquivo não disser a conta)</label><select id="dest">${db.accounts.map(a=>`<option value="a:${a.id}">${esc(a.name)}</option>`).join('')}${db.cards.map(c=>`<option value="c:${c.id}">Cartão ${esc(c.name)}</option>`).join('')}</select><label for="file" class="mt10">Arquivo</label><input type="file" id="file">${db.lastImport?.length?'<button class="btn sec mt10" data-a="undoimp">Desfazer importação</button>':''}</section>
 <section class="card"><h2>Levar para qualquer IA</h2><p class="mut">Copia um resumo do mês para colar no chat que você quiser.</p><button class="btn sec mt10" data-a="ai">Copiar resumo</button></section>
 <section class="card"><h2>Backup</h2><p class="mut">Os dados ficam só neste aparelho. Faça backup toda semana.</p><button class="btn my10" data-a="backup">Gerar backup</button><label for="rest">Restaurar arquivo de backup</label><input type="file" id="rest" accept=".json,.txt"><button class="btn sec mt10" data-a="wipe">Apagar tudo</button></section>`}
};
const MENU=['Resumo','Contas','Transações','Cartões','Agente','Orçamentos','Objetivos','Relatórios','Gráficos','Categorias','Dados'];
function render(){$('#app').innerHTML=`<header><button class="ib" data-a="menu" aria-label="Menu">☰</button><div class="mon"><button class="ib" data-a="month" data-v="-1" aria-label="Mês anterior">‹</button>${mName(month,month.slice(0,4)===today().slice(0,4)?{month:'long'}:{month:'short',year:'numeric'})}<button class="ib" data-a="month" data-v="1" aria-label="Próximo mês">›</button></div><button class="ib" data-a="go" data-v="Dados" aria-label="Importar e backup">⋯</button></header><main>${view!=='Resumo'?`<h1 class="fs22">${view}</h1>`:''}${V[view]()}</main><footer class="credit">Desenvolvido por <a href="https://www.contatoallancorrea.com.br/" target="_blank" rel="noopener">Allan Correa</a></footer>${view==='Agente'?'':'<a class="fab wa" href="https://wa.me/5521974867618?text=Ol%C3%A1%2C%20Allan!%20Vim%20pelo%20Meu%20Caixa%20e%20quero%20tirar%20uma%20d%C3%BAvida." target="_blank" rel="noopener" aria-label="Falar com o Allan no WhatsApp"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/></svg></a><button class="fab ag" data-a="go" data-v="Agente" aria-label="Abrir o ALDO, assistente do Meu Caixa"><img class="aldo-fab" src="aldo-112.webp" srcset="aldo-112.webp 1x, aldo-224.webp 2x" alt="ALDO, assistente do Allan" width="60" height="60"></button><button class="fab" data-a="new" aria-label="Novo lançamento">+</button>'}`}

/* janelas */
function sheet(html,onSave,onDel){$('#modal').innerHTML=`<div class="shade"><form class="sheet" id="f">${html}<button class="btn">Salvar</button>${onDel?'<button type="button" class="btn sec out" id="del">Excluir</button>':''}<button type="button" class="btn sec" data-a="close">Cancelar</button></form></div>`;
 $('#f').onsubmit=e=>{e.preventDefault();if(onSave(Object.fromEntries(new FormData(e.target)))!==false){close();save();render()}};
 if(onDel){let armed;$('#del').onclick=e=>{if(!armed){armed=1;e.target.textContent='Toque de novo para excluir';return}if(onDel()!==false){close();save();render()}}}}
const close=()=>$('#modal').innerHTML='';
const fld=(name,label,val='',extra='')=>`<div><label for="${name}">${label}</label><input id="${name}" name="${name}" value="${esc(val)}" ${extra}></div>`;
const sel=(name,label,opts,val)=>`<div><label for="${name}">${label}</label><select id="${name}" name="${name}">${opts.map(([v,n])=>`<option value="${esc(v)}" ${v===val?'selected':''}>${esc(n)}</option>`).join('')}</select></div>`;
const money=c=>c?(c/100).toFixed(2).replace('.',','):'';

function txForm(t,type){const edit=!!t;t=t||{type,desc:'',val:0,date:today(),time:now(),acc:db.accounts[0].id,card:'',paid:true,cat:db.cats.find(c=>c.type===type).id,sub:''};
 const cats=db.cats.filter(c=>c.type===t.type);
 const destOpts=m=>m==='c'?db.cards.map(c=>[c.id,c.name]):db.accounts.map(a=>[a.id,a.name]);let mode=t.card?'c':'a';
 sheet(`<h2>${edit?'Editar':'Nova'} ${t.type==='r'?'receita':'despesa'}</h2>${edit?'':`<div class="pills"><button type="button" class="pill ${t.type==='d'?'on':''}" data-a="type" data-v="d">Despesa</button><button type="button" class="pill ${t.type==='r'?'on':''}" data-a="type" data-v="r">Receita</button></div>`}
 ${fld('val','Valor',money(t.val),'inputmode="decimal" placeholder="0,00" required')}${fld('desc','Descrição',t.desc,'required')}
 <div class="two">${sel('cat','Categoria',cats.map(c=>[c.id,c.name]),t.cat)}${sel('sub','Subcategoria',[['','—'],...cat(t.cat).subs.map(s=>[s,s])],t.sub||'')}</div>
 <div><label>Forma</label><div class="pills">${[['a','Débito'],['c','Crédito']].map(([v,n])=>`<button type="button" class="pill mode ${mode===v?'on':''}" data-m="${v}">${n}</button>`).join('')}</div></div>
 ${sel('dest',mode==='c'?'Cartão':'Conta',destOpts(mode),mode==='c'?t.card:t.acc)}
 <p class="mut" id="nocard" hidden>Nenhum cartão cadastrado. Cadastre em Menu → Cartões.</p>
 <div class="two">${fld('date','Data',t.date,'type="date" required')}${fld('time','Hora',t.time||'','type="time"')}</div>
 <div id="invbox" ${mode==='c'?'':'hidden'}>${fld('inv',t.type==='r'?'Fatura que recebe o crédito':'Fatura',t.inv||'','type="month"')}</div>
 ${edit?'':`<div class="two">${sel('rep','Repetição',[['','Não repete'],['fixa','Fixa mensal'],['parc','Parcelada']],'')}<div id="nbox" hidden>${fld('n','Parcelas',2,'type="number" inputmode="numeric" min="2" max="120" disabled')}</div></div>`}
 <div class="sbc"><span>Efetivada (no cartão vale a fatura)</span><input type="checkbox" name="paid" aria-label="Efetivada" ${t.paid?'checked':''}></div>
 ${edit&&t.group?sel('scope','Aplicar a',[['one','Só este lançamento'],['next','Este e os próximos']],'one'):''}`,
 f=>{const val=cents(f.val);if(val<=0){toast('Informe o valor');return false}const k=mode,ref=f.dest;if(!ref){toast('Cadastre um cartão primeiro');return false}
  const x={type:t.type,desc:f.desc.trim(),val,date:f.date,time:f.time||'',cat:f.cat,sub:f.sub,acc:k==='a'?ref:'',card:k==='c'?ref:'',paid:!!f.paid};
  x.inv=x.card?(f.inv&&f.inv!==''&&(!edit||f.date===t.date)?f.inv:invoiceOf(f.date,card(ref))):'';
  if(!edit)addTx(x,f.rep,+f.n);else if(f.scope==='next')db.tx.filter(o=>o.group===t.group&&o.date>=t.date).forEach(o=>Object.assign(o,{desc:x.desc,time:x.time,val:x.val,cat:x.cat,sub:x.sub,acc:x.acc,card:x.card,inv:x.card?o.inv||invoiceOf(o.date,card(x.card)):''}));else Object.assign(t,x)},
 edit?()=>{const next=$('#scope')?.value==='next';db.tx=db.tx.filter(o=>next?!(o.group===t.group&&o.date>=t.date):o.id!==t.id)}:null);
 document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>{mode=b.dataset.m;document.querySelectorAll('.mode').forEach(x=>x.classList.toggle('on',x===b));
  const o=destOpts(mode);$('#dest').innerHTML=o.map(([v,n])=>`<option value="${esc(v)}">${esc(n)}</option>`).join('');$('label[for=dest]').textContent=mode==='c'?'Cartão':'Conta';$('#invbox').hidden=mode!=='c';$('#nocard').hidden=!(mode==='c'&&!o.length)});
 if($('#rep'))$('#rep').onchange=e=>{const p=e.target.value==='parc';$('#nbox').hidden=!p;$('#n').disabled=!p};
 $('#cat').onchange=e=>$('#sub').innerHTML='<option value="">—</option>'+cat(e.target.value).subs.map(s=>`<option>${esc(s)}</option>`).join('')}

function entity(list,item,title,html,build,inUse){sheet(`<h2>${title}</h2>${html}`,f=>{const x=build(f);item?Object.assign(item,x):db[list].push({id:id(),...x})},item?()=>{if(inUse&&inUse(item)){toast('Há lançamentos usando. Mova ou apague antes.');return false}db[list]=db[list].filter(o=>o!==item)}:null)}
const forms={
 account(i){const a=db.accounts.find(x=>x.id===i);entity('accounts',a,'Conta',fld('name','Nome',a?.name,'required')+sel('bank','Banco',bankOpts,a?bankOf(a)[0]:'outro')+fld('final','Final do cartão de débito (4 dígitos)',a?.final||'','inputmode="numeric" maxlength="4" pattern="[0-9]{4}"')+fld('initial','Saldo inicial',a?money(a.initial):'','inputmode="decimal"'),f=>({name:f.name,bank:f.bank,final:f.final,initial:cents(f.initial)}),o=>db.accounts.length<2||db.tx.some(t=>t.acc===o.id||t.to===o.id)||db.cards.some(c=>c.acc===o.id))},
 card(i){const c=card(i);entity('cards',c,'Cartão de crédito',fld('name','Nome',c?.name,'required')+sel('bank','Banco',bankOpts,c?bankOf(c)[0]:'nubank')+fld('final','Final do cartão (4 dígitos)',c?.final||'','inputmode="numeric" maxlength="4" pattern="[0-9]{4}"')+fld('limit','Limite',c?money(c.limit):'','inputmode="decimal"')+`<div class="two">${fld('close','Dia do fechamento',c?.close||1,'type="number" min="1" max="31" required')}${fld('due','Dia do vencimento',c?.due||10,'type="number" min="1" max="31" required')}</div>`+sel('acc','Paga pela conta',db.accounts.map(a=>[a.id,a.name]),c?.acc),f=>({name:f.name,bank:f.bank,final:f.final,limit:cents(f.limit),close:+f.close,due:+f.due,acc:f.acc}),o=>db.tx.some(t=>t.card===o.id))},
 category(i){const c=db.cats.find(x=>x.id===i);entity('cats',c,'Categoria',fld('name','Nome',c?.name,'required')+(c?'':sel('type','Tipo',[['d','Despesa'],['r','Receita']],'d'))+fld('budget','Orçamento mensal',c?money(c.budget):'','inputmode="decimal"')+fld('subs','Subcategorias (separe por vírgula)',c?.subs.join(', '))+fld('color','Cor',c?.color||'#d4d4d8','type="color"'),f=>({name:f.name,type:c?c.type:f.type,budget:cents(f.budget),color:f.color,subs:f.subs.split(',').map(s=>s.trim()).filter(Boolean)}),o=>db.tx.some(t=>t.cat===o.id)||db.cats.filter(x=>x.type===o.type).length<2)},
 goal(i){const g=db.goals.find(x=>x.id===i);entity('goals',g,'Objetivo',fld('name','Nome',g?.name,'required')+fld('target','Meta',g?money(g.target):'','inputmode="decimal" required')+fld('saved','Já guardado',g?money(g.saved):'','inputmode="decimal"')+fld('date','Até quando',g?.date||'','type="month"'),f=>({name:f.name,target:cents(f.target),saved:cents(f.saved),date:f.date}))},
adjust(){const o=db.accounts.map(a=>[a.id,a.name+' ('+R(accBalance(a))+')']);sheet('<h2>Reajustar saldo</h2><p class="mut">Informe quanto há na conta agora. A diferença entra como reajuste, sem contar como receita ou despesa.</p>'+sel('acc','Conta',o,o[0][0])+fld('val','Saldo real','','inputmode="decimal" placeholder="0,00" required'),f=>{if(!/\d/.test(f.val)){toast('Informe o saldo');return false}if(adjustTo(acc(f.acc),money2(f.val)))toast('Saldo reajustado');else toast('O saldo já está igual')})},
 transfer(){if(db.accounts.length<2)return toast('Cadastre duas contas');const o=db.accounts.map(a=>[a.id,a.name]);sheet('<h2>Transferência</h2>'+fld('val','Valor','','inputmode="decimal" required')+sel('acc','De',o,o[0][0])+sel('to','Para',o,o[1][0]),f=>{if(f.acc===f.to||cents(f.val)<=0){toast('Confira contas e valor');return false}db.tx.push({id:id(),type:'t',desc:'Transferência',val:cents(f.val),date:today(),acc:f.acc,to:f.to,paid:true,card:''})})}
};

/* agente */
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const WORDS={'Alimentação':'mercado feira padaria lanche ifood pizza almoco janta restaurante acai delivery','Transporte':'uber 99 taxi onibus gasolina combustivel passagem metro','Moradia':'aluguel luz energia agua gas internet condominio','Lazer':'cinema jogo show bar viagem','Serviços':'netflix spotify assinatura celular recarga','Saúde':'farmacia remedio medico consulta','Cuidados pessoais':'barbeiro cabelo perfume academia','Princípios':'dizimo oferta','Salário':'salario pagamento','Freelance':'freela freelance projeto'};
function guess(text,type){const t=norm(text),list=db.cats.filter(c=>c.type===type);
 const known=[...db.tx].reverse().find(x=>x.type===type&&x.desc.length>2&&t.includes(norm(x.desc)));if(known)return{c:cat(known.cat),sub:known.sub};
 for(const c of list){const s=c.subs.find(s=>new RegExp('\\b'+norm(s).replace(/[^\w ]/g,'')+'\\b').test(t));if(s)return{c,sub:s}}
 for(const c of list)if((norm(c.name)+' '+(WORDS[c.name]||'')).split(' ').some(w=>w&&new RegExp('\\b'+w.replace(/[^\w]/g,'')+'\\b').test(t)))return{c,sub:''};
 return{c:list.find(c=>/outr/i.test(c.name))||list[0],sub:''}}
/* bancos: selo próprio (cor + iniciais), sem logotipos oficiais */
const BANKS=[['inter','Inter','IN','#ff7a00'],['nubank','Nubank','NU','#820ad1'],['itau','Itaú','IT','#ec7000'],['bradesco','Bradesco','BR','#cc092f'],['santander','Santander','SA','#e30613'],['caixa','Caixa','CX','#0070af'],['bb','Banco do Brasil','BB','#f9dd16'],['c6','C6 Bank','C6','#4a4a4a'],['picpay','PicPay','PP','#21c25e'],['mp','Mercado Pago','MP','#00b1ea'],['btg','BTG','BT','#0d2f61'],['neon','Neon','NE','#00a5b5'],['sicoob','Sicoob','SC','#00695c'],['sicredi','Sicredi','SI','#3a9b35'],['outro','Outro','$','#6b6b73']];
const bankIn=t=>BANKS.find(b=>b[0]!=='outro'&&new RegExp('\\b('+norm(b[1])+'|'+(b[0]==='bb'?'bb':norm(b[1]).split(' ')[0]==='banco'?'banco do brasil':b[0]==='mp'?'mercado pago':norm(b[1]).split(' ')[0])+')\\b').test(t));
const bankOf=o=>BANKS.find(b=>b[0]===o.bank)||bankIn(norm(o.name||''))||BANKS[BANKS.length-1];
const badge=o=>{const b=bankOf(o);return`<span class="bank" aria-hidden="true" data-bg="${b[3]}" data-fg="${b[0]==='bb'?'#10131a':'#fff'}">${b[2]}</span>`};
const bankOpts=BANKS.map(b=>[b[0],b[1]]);

function adjustTo(a,target){const diff=target-accBalance(a);if(!diff)return false;db.tx.push({id:id(),type:'a',desc:'Reajuste de saldo',val:diff,date:today(),time:now(),acc:a.id,card:'',cat:'',sub:'',paid:true});save();return true}
/* agente por regras */
const MES=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],MRE='('+MES.join('|')+')';
const NUM='(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
let lastAdd=[];
const pad=n=>String(n).padStart(2,'0');
const validDate=(y,m,d)=>{const x=new Date(y,m-1,d);return x.getMonth()===m-1&&x.getDate()===d?y+'-'+pad(m)+'-'+pad(d):''};
function register(msg,t){
 const orig=msg.normalize('NFC');let mask=[...orig],s=t;
 const take=re=>{const m=s.match(re);if(!m)return null;const a=m.index,b=a+m[0].length;s=s.slice(0,a)+' '.repeat(b-a)+s.slice(b);for(let i=a;i<b;i++)mask[i]=' ';return m};
 const Y=+today().slice(0,4),M=+today().slice(5,7);
 const final=take(/(?:(?:no|na|com o|pelo)\s+)?(?:cartao\s+)?(?:de\s+)?(?:(?:credito|debito)\s+)?(?:com\s+)?final\s*(\d{4})\b/)?.[1];
 const finalCredit=/credito/.test(t),finalDebit=/debito/.test(t);
 let pv=take(new RegExp('(?:(?:no|com)\\s+)?valor\\s+(?:de\\s+cada\\s+|da\\s+|de\\s+)?parcelas?\\s*(?:de\\s+|:\\s*)?(?:r\\$\\s*)?'+NUM+'(?:\\s*(?:reais|real))?'))||take(new RegExp('parcelas?\\s+(?:no\\s+valor\\s+)?de\\s+(?:r\\$\\s*)?'+NUM+'(?:\\s*(?:reais|real))?'));
 pv=pv?cents(pv[1]):0;
 const par=take(/(?:(?:dividid[oa]|parcelad[oa])\s+)?(?:em\s+)?\b(\d{1,3})\s*(?:x\b|vezes\b|parcelas\b)/)||take(/(?:dividid[oa]|parcelad[oa])\s+em\s+(\d{1,3})\b/);
 const n=par?+par[1]:0;
 const fat=take(new RegExp('(?:(?:para|pra|a)\\s+)?(?:(?:vir|vem|cai|entra)\\s+)?(?:(?:na|pra|para)\\s+(?:a\\s+)?)?fatura\\s+(?:de\\s+|do\\s+mes\\s+de\\s+)?'+MRE+'(?:\\s+(?:de\\s+)?(\\d{4}))?'));
 let inv='';if(fat){const m=MES.indexOf(fat[1])+1;inv=(fat[2]||(m<M-1?Y+1:Y))+'-'+pad(m)}
 let date='',d;
 if(d=take(/(?:(?:na|com a)\s+)?(?:data\s+(?:de\s+)?)?\b(hoje|anteontem|ontem)\b/))date=iso(new Date(Date.now()-({hoje:0,ontem:1,anteontem:2})[d[1]]*864e5));
 else if(d=take(/(?:(?:na|em)\s+)?(?:(?:data|dia)\s+(?:de\s+)?)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/))date=validDate(d[3]?(+d[3]<100?2000+ +d[3]:+d[3]):Y,+d[2],+d[1]);
 else if(d=take(new RegExp('(?:(?:no|na|em)\\s+)?(?:(?:data|dia)\\s+(?:de\\s+)?)?\\b(\\d{1,2})\\s+de\\s+'+MRE+'(?:\\s+de\\s+(\\d{4}))?')))date=validDate(+(d[3]||Y),MES.indexOf(d[2])+1,+d[1]);
 else if(d=take(/(?:(?:no|na)\s+)?(?:data\s+)?\bdia\s+(\d{1,2})\b/))date=validDate(Y,M,+d[1]);
 if(d&&!date)return'Essa data não existe. Confira o dia e o mês.';
 date=date||today();
 const h=take(/(?:(?:as|na hora|hora)\s+)?\b([01]?\d|2[0-3])(?::|h)([0-5]\d)\b(?:\s*horas?)?/)||take(/\b(?:as|na hora|hora)\s+([01]?\d|2[0-3])(?:\s*(?:horas?|h))?\b/)||take(/\b([01]?\d|2[0-3])\s*(?:h|horas)\b/);
 const time=h?pad(h[1])+':'+(h[2]||'00'):date===today()?now():'';
 const isIn=/\b(recebi|ganhei|entrou|receita|salario)\b/.test(t);
 const fixed=!!take(/\b(?:fix[oa]|mensal|todo\s+mes|todos\s+os\s+meses)\b/);
 const mode=take(/(?:(?:no|na|em)\s+)?(?:cartao\s+(?:de\s+)?)?\b(credito|debito)\b/)?.[1]||(final?(finalDebit?'debito':finalCredit?'credito':''):'');
 const saidCard=!!take(/(?:(?:no|na|com o|pelo)\s+)?\bcartao\b/)||!!final;
 /* valor */
 let vm=take(new RegExp('r\\$\\s*'+NUM+'(\\s*mil\\b)?'))||take(new RegExp('\\b'+NUM+'(\\s*mil)?\\s*(?:reais|real|conto)\\b'))||take(new RegExp('\\bvalor\\s+(?:total\\s+)?(?:de\\s+)?'+NUM+'(\\s*mil\\b)?'));
 if(!vm){const all=[...s.matchAll(new RegExp(NUM+'(\\s*mil\\b)?','g'))],pick=all.find(x=>x[1]!=='99')||all[0];if(pick){vm=pick;const a=pick.index,b=a+pick[0].length;s=s.slice(0,a)+' '.repeat(b-a)+s.slice(b);for(let i=a;i<b;i++)mask[i]=' '}}
 let val=vm?cents(vm[1])*(vm[2]?1000:1):0;if(!val&&pv&&n)val=pv*n;
 if(!val)return'Não entendi o valor. Exemplo: "gastei 35 reais no mercado hoje".';
 /* conta ou cartão */
 const named=db.cards.filter(c=>t.includes(norm(c.name))),bk=bankIn(t);
 const credit=mode==='credito'||(mode!=='debito'&&(saidCard||!!inv||named.length>0));
 let card_=null,acc_=null;
 if(final){card_=mode!=='debito'?db.cards.find(c=>c.final===final):null;if(!card_)acc_=db.accounts.find(a=>a.final===final);
  if(!card_&&!acc_)return`Não encontrei cartão com final ${final}. Informe o final em Contas (débito) ou Cartões (crédito) e mande de novo.`}
 else if(credit||((n||bk)&&mode!=='debito')){
  let l=named.length?named:bk?db.cards.filter(c=>bankOf(c)===bk):db.cards;
  const hasAcc=bk&&db.accounts.some(a=>bankOf(a)===bk);
  if(credit||(n&&db.cards.length===1)||(bk&&!hasAcc&&l.length)){
   if(!l.length)return'Não encontrei esse cartão. Diga, por exemplo: "cadastrar cartão Nubank final 1234 fecha dia 28 vence dia 5".';
   if(l.length>1)return'Qual cartão? '+l.map(c=>c.name+(c.final?' (final '+c.final+')':'')).join(', ')+'. Mande a frase de novo com o nome ou o final.';
   card_=l[0]}}
 if(!card_&&!acc_)acc_=(bk&&db.accounts.find(a=>bankOf(a)===bk))||db.accounts[0];
 /* descrição: o que sobrou da frase */
 let rest=mask.join('');const local=rest.match(/\b(?:no|na)\s+local\s+(.+)/i);if(local)rest=local[1];
 if(bk)rest=rest.replace(new RegExp('(?:\\b(?:no|na|do|da|pelo|pela|banco|conta)\\s+)*\\b'+bk[1]+'(?![\\wÀ-ú])','i'),' ');
 named.forEach(c=>rest=rest.replace(new RegExp(c.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),' '));
 const STOP=/^(gastei|paguei|comprei|recebi|ganhei|entrou|cadastr\w*|registr\w*|lanc\w*|anot\w*|adicion\w*|uma?|de|do|da|no|na|em|com|o|a|e|para|pra|despesa|receita|compra|gasto|valor|reais|real|data|hora|local|pelo|pela|conta|banco|as)$/;
 let w=rest.replace(/[,;]+/g,' ').split(/\s+/).filter(Boolean);
 const stop=x=>STOP.test(norm(x).replace(/[.!]/g,''));while(w.length&&stop(w[0]))w.shift();while(w.length&&stop(w[w.length-1]))w.pop();
 const type=isIn?'r':'d',g=guess(t,type),desc=w.join(' ').replace(/[.!]+$/,'')||g.sub||g.c.name;
 const x={type,desc:desc[0].toUpperCase()+desc.slice(1),val,date,time,cat:g.c.id,sub:g.sub,acc:card_?'':acc_.id,card:card_?card_.id:'',paid:date<=today()};
 if(card_&&inv)x.inv=inv;
 const before=db.tx.length;addTx(x,fixed?'fixa':n>1?'parc':'',n);const added=db.tx.slice(before);lastAdd=added.map(o=>o.id);
 const extra=type==='d'?alerts(today().slice(0,7)).find(a=>a.startsWith(g.c.name)):'';
 return[`Anotado: ${type==='r'?'receita':'despesa'} de ${R(val)}`,`${x.desc} · ${g.c.name}`,`${br(date)}${time?' às '+time:''}`,
  card_?`Crédito: ${card_.name} · fatura de ${mName(added[0].inv)}`:`${mode==='debito'?'Débito':'Conta'}: ${acc_.name}`,
  fixed?'Fixa mensal (lancei 24 meses)':n>1?`${n}x de ${R(added[n-1].val)}`:'',extra,'Se errou, diga "desfazer".'].filter(Boolean).join('\n')}

function registerNew(t){
 const isCard=/cartao/.test(t),bk=bankIn(t),final=t.match(/final\s*(\d{4})/)?.[1]||'';
 if(!bk)return'Diga o banco. Exemplo: "cadastrar cartão Nubank final 1234 fecha dia 28 vence dia 5".';
 if(!isCard){if(db.accounts.some(a=>bankOf(a)===bk))return`Você já tem uma conta do ${bk[1]}.`;const sd=t.match(new RegExp('saldo\\s+(?:de\\s+)?(?:r\\$\\s*)?'+NUM));db.accounts.push({id:id(),name:bk[1],bank:bk[0],final,initial:sd?cents(sd[1]):0});save();return`Conta ${bk[1]} cadastrada.`}
 const close=+t.match(/fech\w*\s+(?:no\s+)?(?:dia\s+)?(\d{1,2})/)?.[1],due=+t.match(/venc\w*\s+(?:no\s+)?(?:dia\s+)?(\d{1,2})/)?.[1];
 if(!(close>=1&&close<=31&&due>=1&&due<=31))return`Faltou o fechamento ou o vencimento. Mande: "cadastrar cartão ${bk[1]} final ${final||'1234'} fecha dia 28 vence dia 5".`;
 if(db.cards.some(c=>bankOf(c)===bk&&(c.final||'')===final))return'Esse cartão já está cadastrado.';
 const lim=t.match(new RegExp('limite\\s+(?:de\\s+)?(?:r\\$\\s*)?'+NUM+'(\\s*mil\\b)?')),pa=t.match(/(?:pag[ao]|debita\w*)\s+(?:pela|na|com a|da)\s+(?:conta\s+)?(?:do\s+)?(.+)/),pb=pa&&bankIn(pa[1]);
 const payer=(pb&&db.accounts.find(a=>bankOf(a)===pb))||db.accounts[0];
 const main=pa?bankIn(t.replace(pa[0],''))||bk:bk;
 db.cards.push({id:id(),name:main[1],bank:main[0],final,limit:lim?cents(lim[1])*(lim[2]?1000:1):0,close,due,acc:payer.id});save();
 return`Cartão ${main[1]}${final?' final '+final:''} cadastrado. Fecha dia ${close}, vence dia ${due}, pago pela conta ${payer.name}.`}

function aldoParar(){
 if(aldoEmail){const r=ALDO.avancarEmail(aldoEmail,'cancelar');aldoEmail=null;aldoChips=r.chips;return r.texto}
 if(aldoFluxo){const feitos=aldoFluxo.tipo?'tipo escolhido':aldoFluxo.valor?'valor informado':'nenhum passo concluído';aldoFluxo=null;aldoChips=null;return`Cancelei o lançamento guiado. Já feito: ${feitos}. Não foi feito: lançar. Nada foi alterado.`}
 if(aldoPendente){const p=aldoPendente;aldoPendente=null;aldoChips=null;return`Cancelei. Não foi feito: ${p.resumo} Nada foi alterado.`}
 if(aldoFormulario){const feitos=aldoFormulario.campos.slice(0,aldoFormulario.indice).map(c=>c.rotulo);aldoFormulario=null;aldoChips=null;return`Parei o preenchimento. Já feito: ${feitos.length?feitos.join(', '):'nenhum campo'}. Não foi feito: enviar o formulário.`}
 if(aldoClique){aldoClique=null;aldoChips=null;return'Parei: não cliquei em nada.'}
 return'Não havia ação em andamento. Nada foi alterado.'}
function aldoAplicar(r){if(r.email!==undefined)aldoEmail=r.email;if(r.resumoDescoberta)aldoResumo=r.resumoDescoberta;
 aldoChips=r.chips||aldoChips;if(r.link)chat.push({t:'',link:r.link});return r.texto}
function aldoConfirmarPendente(){const p=aldoPendente;aldoPendente=null;aldoChips=['Desfazer','O que posso fazer?'];
 const t=norm(p.msg.normalize('NFC'));
 if(p.tipo==='cartao')return registerNew(t);
 if(p.tipo==='saldo'){const aj=t.match(/(?:reajust|ajust|corrig)\w*\s+(?:o\s+)?saldo\b.*?\b(?:para|pra)\s+(?:r\$\s*)?(-?[\d.,]+)/);
  const bk=bankIn(t),a=(bk&&db.accounts.find(x=>bankOf(x)===bk))||db.accounts[0];
  adjustTo(a,money2(aj[1]));return`Saldo de ${a.name} agora é ${R(accBalance(a))}. Se errou, peça “desfazer” ou reajuste de novo.`}
 return register(p.msg,t)+' Se errou, toque em Desfazer.'}
function aldoTela(msg){const cmd=ALDO.interpretarComandoTela(msg,true);if(!cmd)return null;
 const destacar=el=>{if(!el)return;el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('aldo-destaque');setTimeout(()=>el.classList.remove('aldo-destaque'),2400)};
 const clicaveis=()=>[...document.querySelectorAll('a[href],button')].filter(el=>el.getBoundingClientRect().height>0&&!el.closest('#chat'));
 const achar=termo=>{const alvo=ALDO.norm(termo),rot=el=>ALDO.norm(el.getAttribute('aria-label')||el.textContent||'');
  return clicaveis().find(el=>rot(el)===alvo)||clicaveis().find(el=>rot(el).includes(alvo))||null};
 if(cmd.tipo==='topo'){scrollTo({top:0,behavior:'smooth'});return'Voltei ao topo da tela.'}
 if(cmd.tipo==='tela-cheia'){if(cmd.entrar)document.documentElement.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  return cmd.entrar?'Tela cheia aberta. Esc ou “sair da tela cheia” voltam ao normal.':'Saí da tela cheia. A conversa continua aqui.'}
 if(cmd.tipo==='minimizar'){setTimeout(()=>{view='Resumo';render();scrollTo(0,0)},500);return'Minimizei o ALDO — a conversa fica guardada na tela Agente.'}
 if(cmd.tipo==='cookies'){const b=document.querySelector('[data-cookies]');if(b)b.click();
  else{try{localStorage.removeItem('meucaixa.consent')}catch(e){}setTimeout(()=>location.reload(),600)}
  return'Abri as preferências de cookies: essenciais sempre ligados, medição só se você aceitar. Recusar é respeitado.'}
 if(cmd.tipo==='tema')return'Este app não tem troca de tema claro/escuro na interface, então não vou fingir que mudei.';
 if(cmd.tipo==='voltar'){setTimeout(()=>history.back(),400);return'Voltando para a página anterior…'}
 if(cmd.tipo==='imprimir'){setTimeout(()=>window.print(),400);return'Abrindo a impressão do navegador — quem confirma é você.'}
 if(cmd.tipo==='menu'){const b=document.querySelector('[data-a="menu"]');if(b){destacar(b);setTimeout(()=>b.click(),400);return cmd.abrir?'Menu aberto na tela.':'Menu fechado.'}return'Não achei o botão de menu nesta tela.'}
 if(cmd.tipo==='navegar'){view=cmd.view;setTimeout(()=>{render();scrollTo(0,0)},350);return`Abrindo ${cmd.rotulo} para você ver…`}
 if(cmd.tipo==='buscar'){query=cmd.termo;view='Transações';setTimeout(()=>{render();scrollTo(0,0)},350);
  return`Buscando “${cmd.termo}” nas transações (filtro aplicado na tela).`}
 if(cmd.tipo==='exportar'){view='Dados';const termo=cmd.termo;
  setTimeout(()=>{render();scrollTo(0,0);setTimeout(()=>{
   const alvo=/backup/.test(termo)?document.querySelector('[data-a="backup"]'):
    [...document.querySelectorAll('[data-a="exp"]')].find(el=>ALDO.norm(el.textContent).includes(ALDO.norm(termo).split(' ')[0]));
   if(alvo){destacar(alvo);setTimeout(()=>alvo.click(),600)}},500)},350);
  return'Abrindo Dados e baixando o que você pediu — o arquivo sai do seu aparelho, sem passar por servidor.'}
 if(cmd.tipo==='clicar'){const alvo=achar(cmd.termo);
  if(!alvo)return`Não achei um botão visível chamado “${cmd.termo}” nesta tela, e não vou inventar. Me diga a tela (ex.: “abrir cartões”) ou o nome exato do botão.`;
  destacar(alvo);
  if(cmd.destrutivo){aldoClique=cmd.termo;aldoChips=['Confirmar','Cancelar'];
   return'Destaquei o botão na tela. Isso altera dado, então confirmo antes: posso clicar? Nada foi feito ainda.'}
  setTimeout(()=>alvo.click(),700);return'Clicando para você ver…'}
 if(cmd.tipo==='preencher-formulario'){
  const forms=[...document.querySelectorAll('main form, form')].filter(f=>f.getBoundingClientRect().height>0&&f.id!=='chat');
  for(const form of forms){const campos=[];
   form.querySelectorAll('input,select,textarea').forEach(el=>{const tipo=el.type||el.tagName.toLowerCase();
    if(['hidden','submit','button','file','checkbox','radio'].includes(tipo))return;
    if(el.getBoundingClientRect().height===0||el.disabled)return;
    const label=el.id?form.querySelector(`label[for='${CSS.escape(el.id)}']`):el.closest('label');
    campos.push({rotulo:(label?.textContent||el.getAttribute('aria-label')||el.placeholder||el.name||'campo').replace(/\s+/g,' ').trim(),tipo})});
   if(campos.length){aldoFormulario={campos,indice:0,valores:campos.map(()=>'' )};aldoChips=['Cancelar'];
    return`Achei o formulário com ${campos.length} campo(s). Campo 1 de ${campos.length} — ${campos[0].rotulo}. Escreva o valor que eu preencho na tela; só envio depois do resumo e da sua confirmação.`}}
  return'Não há formulário visível nesta tela. Abra a tela do cadastro (ex.: Novo lançamento) e peça de novo que eu preencho campo a campo.'}
 if(cmd.tipo==='impossivel')return'Isso eu não consigo pelo navegador — e não vou fingir que fiz. Preparo a mensagem pronta no WhatsApp/e-mail para você enviar.';
 return null}
function aldoFormularioResponder(msg){const t=ALDO.norm(msg);
 if(aldoClique){if(/^(confirmar|sim|pode|isso)$/.test(t)){const alvo=[...document.querySelectorAll('a[href],button')]
   .find(el=>ALDO.norm(el.getAttribute('aria-label')||el.textContent||'').includes(ALDO.norm(aldoClique)));
   aldoClique=null;aldoChips=null;
   if(alvo){alvo.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>alvo.click(),600);return'Confirmado: clicando agora.'}
   return'O botão não está mais visível, então não cliquei em nada.'}
  if(/^(nao|nao pode)$/.test(t)){aldoClique=null;aldoChips=null;return'Cancelado: não cliquei em nada.'}}
 if(!aldoFormulario)return null;
 const f=aldoFormulario;
 const camposDOM=()=>{const forms=[...document.querySelectorAll('main form, form')].filter(x=>x.getBoundingClientRect().height>0&&x.id!=='chat');
  for(const form of forms){const lista=[...form.querySelectorAll('input,select,textarea')].filter(el=>{
   const tipo=el.type||el.tagName.toLowerCase();
   return!['hidden','submit','button','file','checkbox','radio'].includes(tipo)&&el.getBoundingClientRect().height>0&&!el.disabled});
   if(lista.length)return{form,lista}}return null};
 if(f.indice>=f.campos.length){
  if(/^(confirmar|sim|pode|enviar)$/.test(t)){const achado=camposDOM();aldoFormulario=null;aldoChips=null;
   const submit=achado?.form.querySelector("button[type='submit'],button:not([type])");
   if(submit){submit.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>submit.click(),600);return'Confirmado: enviando o formulário pela tela…'}
   return'Não achei o botão de enviar; confira a tela.'}
  if(t==='corrigir'){aldoChips=f.campos.slice(0,5).map(c=>'Corrigir '+c.rotulo);
   return'Corrigir só um campo, sem recomeçar. Qual? '+f.campos.map(c=>`“corrigir ${ALDO.norm(c.rotulo)}”`).join(', ')+'.'}
  const corrigir=t.match(/^corrigir (.+)$/);
  if(corrigir){const i=f.campos.findIndex(c=>ALDO.norm(c.rotulo).includes(corrigir[1]));
   if(i>=0){aldoFormulario={...f,indice:i};aldoChips=['Cancelar'];
    return`Campo ${i+1} de ${f.campos.length} — ${f.campos[i].rotulo}. Escreva o valor certo; o resto fica guardado.`}}
  aldoChips=['Confirmar','Corrigir','Cancelar'];return'No resumo é só Confirmar, Corrigir ou Cancelar.'}
 const campo=f.campos[f.indice],valor=msg.trim(),el=camposDOM()?.lista[f.indice];
 if(campo.tipo==='password'){if(!/^(pronto|digitei|feito)$/.test(t))return'Senha não vai pelo chat. Digite direto no campo e me diga “pronto”.'}
 else if(campo.tipo==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valor))
  return'Esse e-mail não parece válido (ex.: nome@empresa.com.br). Escreva de novo; nada foi enviado.';
 else if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.focus({preventScroll:true});
  const proto=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:
   el instanceof HTMLSelectElement?HTMLSelectElement.prototype:HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto,'value')?.set?.call(el,valor);
  el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
 const valores=[...f.valores],corrigindo=Boolean(f.valores[f.indice])&&f.valores.filter(Boolean).length>=f.campos.length-1;
 valores[f.indice]=campo.tipo==='password'?'(senha)':valor;
 aldoFormulario={campos:f.campos,indice:corrigindo?f.campos.length:f.indice+1,valores};
 if(aldoFormulario.indice>=f.campos.length){aldoChips=['Confirmar','Corrigir','Cancelar'];
  return'Resumo do formulário preenchido na tela:\n'+f.campos.map((c,i)=>`• ${c.rotulo}: ${c.tipo==='password'?'(senha digitada por você)':valores[i]||'(vazio)'}`).join('\n')+
   '\nÉ isso mesmo? Confirmar envia; Corrigir ajusta um campo; Cancelar não envia nada.'}
 aldoChips=['Cancelar'];
 return`Campo ${aldoFormulario.indice+1} de ${f.campos.length} — ${f.campos[aldoFormulario.indice].rotulo}. Escreva o valor que eu preencho na tela.`}
function answer(msg){const t=norm(msg.normalize('NFC')),m=today().slice(0,7);
 const tAldo=ALDO.norm(msg);
 if(/^(para|parar|cancela|cancelar|stop|chega)$/.test(tAldo))return aldoParar();
 if(aldoEmail)return aldoAplicar(ALDO.avancarEmail(aldoEmail,msg));
 if(aldoFluxo){const f=aldoFluxo;
  if(f.passo==='tipo'){if(/receita|recebi|entrada|ganhei/.test(tAldo))f.tipo='recebi';else if(/despesa|gastei|gasto|paguei/.test(tAldo))f.tipo='gastei';
   else{aldoChips=['Despesa','Receita','Cancelar'];return'É despesa ou receita? Toque numa opção ou escreva.'}
   f.passo='valor';aldoChips=['Cancelar'];return`Passo 2 de 3 — qual é o valor da ${f.tipo==='recebi'?'receita':'despesa'}? Ex.: 35,90`}
  if(f.passo==='valor'){const v=msg.match(/[\d.,]+/);if(!v||!(money2(v[0])>0))return'Não peguei o valor. Escreva assim: 35,90. Nada foi lançado ainda.';
   f.valor=v[0];f.passo='descricao';return'Passo 3 de 3 — descrição/categoria? Ex.: mercado, salário, aluguel.'}
  const descricao=msg.trim().slice(0,80);aldoFluxo=null;
  aldoPendente={tipo:'lancamento',msg:`${f.tipo} ${f.valor} ${f.tipo==='recebi'?'de':'no'} ${descricao}`,
   resumo:`lançar ${f.tipo==='recebi'?'receita':'despesa'} de R$ ${f.valor} (${descricao})`};
  aldoChips=['Confirmar','Cancelar'];
  return`Resumo do lançamento guiado: ${aldoPendente.resumo}. É isso mesmo? Nada foi lançado ainda.`}
 if(aldoPendente){if(/^(confirmar|sim|pode|isso|lancar)$/.test(tAldo))return aldoConfirmarPendente();
  if(/^(nao|nao pode|corrigir)$/.test(tAldo)){const p=aldoPendente;aldoPendente=null;aldoChips=null;
   return`Cancelado sem lançar: ${p.resumo}. Escreva de novo do jeito certo que eu resumo outra vez.`}
  return`Estou aguardando sua confirmação: ${aldoPendente.resumo}. Toque em Confirmar ou Cancelar — nada foi lançado ainda.`}
 const formResp=aldoFormularioResponder(msg);if(formResp!==null)return formResp;
 if(/enviar e-?mail guiado|montar e-?mail|falar com o allan por e-?mail/.test(tAldo))
  return aldoAplicar(ALDO.iniciarEmail(aldoResumo));
 if(/^(lancamento guiado|novo lancamento guiado|lancar guiado)$/.test(tAldo)){
  aldoFluxo={passo:'tipo'};aldoChips=['Despesa','Receita','Cancelar'];
  return'Lançamento guiado, passo 1 de 3 — é despesa ou receita?'}
 if(/o que vence|contas a pagar|contas a receber|vencimentos|pendentes/.test(tAldo)){
  const pend=db.tx.filter(x=>x.paid===false).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  aldoChips=['Lançamento guiado','Abrir transações','Posso gastar hoje?'];
  if(!pend.length)return'Nada pendente: nenhuma conta a pagar/receber em aberto nos seus lançamentos.';
  return`Contas em aberto (${pend.length}):\n`+pend.slice(0,10).map(x=>
   `• ${x.type==='r'?'a receber':'a pagar'}: ${x.desc||'lançamento'} ${R(x.val)} · vence ${x.date.split('-').reverse().join('/')}`).join('\n')+
   (pend.length>10?`\n…e mais ${pend.length-10}. Veja em Transações.`:'')}
 const legal=ALDO.legalResposta(msg,true);if(legal)return aldoAplicar(legal);
 const menu=ALDO.menuConsultivo(msg,true);if(menu)return aldoAplicar(menu);
 const tela=aldoTela(msg);if(tela!==null)return tela;
 aldoChips=null;
 if(/^\s*desfaz/.test(t)){if(!lastAdd.length)return'Não há nada recente para desfazer.';db.tx=db.tx.filter(o=>!lastAdd.includes(o.id));lastAdd=[];save();aldoChips=['O que posso fazer?'];return'Desfiz o último lançamento.'}
 if(/\b(cadastr\w*|adicion\w*|criar?|crie)\s+(?:um\s+|uma\s+)?(?:novo\s+|nova\s+)?(cartao|conta)\b/.test(t)&&(/cartao/.test(t)||bankIn(t))){
  aldoPendente={tipo:'cartao',msg,resumo:`cadastrar conforme: “${msg.trim()}”`};aldoChips=['Confirmar','Cancelar'];
  return`Resumo: ${aldoPendente.resumo}. É isso mesmo? Nada foi cadastrado ainda.`}
 const aj=t.match(/(?:reajust|ajust|corrig)\w*\s+(?:o\s+)?saldo\b.*?\b(?:para|pra)\s+(?:r\$\s*)?(-?[\d.,]+)/);
 if(aj){aldoPendente={tipo:'saldo',msg,resumo:`reajustar o saldo conforme: “${msg.trim()}”`};aldoChips=['Confirmar','Cancelar'];
  return`Resumo: ${aldoPendente.resumo}. É isso mesmo? Nada foi alterado ainda.`}
 if(/posso gastar/.test(t))return`Hoje você pode gastar ${R(canSpend())} e ainda fechar o mês sem ficar negativo.`;
 if(/economiz|\bdica|demais/.test(t)){const al=alerts(m),top=byCat(m)[0];return al.length?al.join('\n'):top?`Seu maior gasto é ${cat(top[0]).name}: ${R(top[1])}. Cortar 10% dele guarda ${R(Math.round(top[1]*.1))}.`:'Ainda não há gastos neste mês.'}
 if(/quanto.*(gastei|gasto)/.test(t)){const c=db.cats.find(c=>c.type==='d'&&t.includes(norm(c.name)));return c?`${c.name} neste mês: ${R(Object.fromEntries(byCat(m))[c.id]||0)}.`:`Despesas do mês: ${R(sum(inMonth(m,'d')))}.`}
 if(/\bsaldo\b/.test(t))return`Saldo atual ${R(balance(m,true))}. Previsto para o fim do mês ${R(balance(m))}.`;
 if(!/\d/.test(t)||(/\?/.test(t)&&!/\b(gastei|paguei|comprei|recebi|ganhei)\b/.test(t)))
  return'Não entendi — e não vou inventar. Exemplos: "gastei 35 reais no mercado hoje às 12:30", "recebi 400 de freela", ou toque em "O que posso fazer?" que eu conduzo.';
 aldoPendente={tipo:'lancamento',msg,resumo:`lançar conforme: “${msg.trim()}”`};aldoChips=['Confirmar','Cancelar'];
 return`Resumo do lançamento: ${aldoPendente.resumo}. É isso mesmo? Nada foi lançado ainda — Confirmar lança e oferece desfazer.`}

/* importação: lê OFX, CSV/TXT, XLSX, JSON e tabela HTML */
const money2=s=>{let x=String(s??'').trim();if(!x)return 0;const neg=/^\(.*\)$|-|−|\bD$/.test(x);x=x.replace(/[^\d.,]/g,'');const c=x.lastIndexOf(','),p=x.lastIndexOf('.');
 if(c>-1&&p>-1)x=c>p?x.replace(/\./g,'').replace(',','.'):x.replace(/,/g,'');else if(c>-1)x=x.replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(x))x=x.replace(/\./g,'');
 const n=Math.round(parseFloat(x)*100)||0;return neg?-n:n};
const MABR=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function anyDate(s){const x=norm(String(s??'').trim());let m;
 if(m=x.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))return validDate(+m[1],+m[2],+m[3]);
 if(m=x.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))return validDate(+m[3]<100?2000+ +m[3]:+m[3],+m[2],+m[1]);
 if(m=x.match(/^(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:de\s+)?(\d{4})/))return validDate(+m[3],MABR.indexOf(m[2])+1,+m[1]);
 if(/^\d{5}(\.\d+)?$/.test(x)){const d=new Date(Math.round((Math.floor(+x)-25569)*864e5));return d.toISOString().slice(0,10)}
 return''}
function anyTime(s){const x=String(s??'');let m=x.match(/\b([01]?\d|2[0-3]):([0-5]\d)/);if(m)return pad(m[1])+':'+m[2];
 if(/^0?\.\d+$/.test(x)||/^\d{5}\.\d+$/.test(x)){const min=Math.round((+x%1)*1440);return min?pad(Math.floor(min/60))+':'+pad(min%60):''}return''}
function anyInv(s){const x=norm(String(s??'').trim());let m;if(m=x.match(/^(\d{4})-(\d{2})/))return m[1]+'-'+m[2];if(m=x.match(/^(\d{1,2})\/(\d{4})$/))return m[2]+'-'+pad(m[1]);
 if(m=x.match(/(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\W*(?:de\s+)?(\d{2,4})/))return(+m[2]<100?2000+ +m[2]:m[2])+'-'+pad(MABR.indexOf(m[1])+1);const d=anyDate(x);return d.slice(0,7)}
function delimited(txt){const first=txt.split(/\r?\n/).filter(l=>l.trim()).slice(0,15),sep=[';','\t','|',','].map(s=>[s,first.reduce((n,l)=>n+l.split(s).length-1,0)]).sort((a,b)=>b[1]-a[1])[0][0];
 const rows=[];let row=[],cell='',q=false;txt=txt.replace(/^\uFEFF/,'');
 for(let i=0;i<txt.length;i++){const c=txt[i];if(q){if(c==='"'){if(txt[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
  else if(c==='"'&&!cell.trim())q=true,cell='';else if(c===sep){row.push(cell.trim());cell=''}else if(c==='\n'){row.push(cell.trim());rows.push(row);row=[];cell=''}else if(c!=='\r')cell+=c}
 row.push(cell.trim());rows.push(row);return rows.filter(r=>r.some(Boolean))}
async function xlsxRows(buf){const u=new Uint8Array(buf),v=new DataView(buf),files={};let e=u.length-22;while(e>0&&v.getUint32(e,true)!==0x06054b50)e--;
 let p=v.getUint32(e+16,true);for(let i=0,n=v.getUint16(e+10,true);i<n;i++){const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
  files[new TextDecoder().decode(u.subarray(p+46,p+46+nl))]={method,size,off};p+=46+nl+el+cl}
 const read=async name=>{const f=files[name];if(!f)return null;const start=f.off+30+v.getUint16(f.off+26,true)+v.getUint16(f.off+28,true);let data=u.subarray(start,start+f.size);
  if(f.method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());return new DOMParser().parseFromString(new TextDecoder().decode(data),'application/xml')};
 const tags=(x,n)=>[...x.getElementsByTagName('*')].filter(o=>o.localName===n);
 const ss=await read('xl/sharedStrings.xml'),strings=ss?tags(ss,'si').map(si=>tags(si,'t').map(t=>t.textContent).join('')):[];
 const sheetName=Object.keys(files).filter(n=>/^xl\/worksheets\/.*\.xml$/.test(n)).sort()[0],sh=await read(sheetName);if(!sh)return[];
 return tags(sh,'row').map(r=>{const out=[];tags(r,'c').forEach((c,i)=>{const ref=(c.getAttribute('r')||'').match(/^[A-Z]+/),col=ref?[...ref[0]].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1:i,type=c.getAttribute('t'),val=tags(c,type==='inlineStr'?'t':'v')[0]?.textContent??'';
  out[col]=type==='s'?strings[+val]??'':!type&&/^-?\d+\.\d{3,}(E-?\d+)?$/i.test(val)&&Math.abs(+val)<20000?(+val).toFixed(2):val});return Array.from(out,x=>String(x??'').trim())}).filter(r=>r.some(Boolean))}

const COLS=[['date','Data',/^data\b|^date|data d[aeo] (compra|lancamento|transacao|pagamento|movimenta)/],['val','Valor',/valor|amount|quantia|montante/],['desc','Descrição',/descri|historico|titulo|title|memo|estabelecimento|^nome|lancamento$/],
 ['cat','Categoria',/^categoria|category/],['sub','Subcategoria',/sub.?categoria/],['acc','Conta',/^conta|account|^banco|carteira/],['cardn','Cartão',/cartao|^card/],['type','Tipo (despesa/receita)',/^tipo|^type|natureza/],
 ['status','Situação (paga/pendente)',/situacao|status|efetivad|^pag[oa]|consolidad/],['inv','Fatura',/fatura/],['time','Hora',/^hora|time/]];
function detect(rows){let head=rows.slice(0,30).findIndex(r=>{const h=r.map(c=>norm(String(c)));return h.some(x=>COLS[0][2].test(x))&&h.some(x=>COLS[1][2].test(x))});
 const map={},width=Math.max(...rows.map(r=>r.length));
 if(head>-1){const h=rows[head].map(c=>norm(String(c)));COLS.forEach(([k,,re])=>{const i=h.findIndex((x,i)=>re.test(x)&&!Object.values(map).includes(i));if(i>-1)map[k]=i})}
 else{const body=rows.slice(0,40),score=(i,f)=>body.filter(r=>f(r[i]??'')).length/body.length;
  for(let i=0;i<width;i++){if(map.date===undefined&&score(i,anyDate)>.6)map.date=i;else if(map.val===undefined&&score(i,x=>/^[^a-z]*\d[.,]\d{2}\)?$/i.test(x))>.6)map.val=i;else if(map.desc===undefined&&score(i,x=>/[a-z]{3}/i.test(x))>.6)map.desc=i}}
 const names=head>-1?Array.from({length:width},(_,i)=>rows[head][i]||'Coluna '+(i+1)):Array.from({length:width},(_,i)=>'Coluna '+(i+1)+': '+String(rows[0][i]??'').slice(0,18));
 return{map,names,body:rows.slice(head+1)}}

function mapSheet(rows,dest){const{map,names,body}=detect(rows);if(!body.length)return toast('O arquivo não tem linhas para importar');
 const opts=[['','— não usar —'],...names.map((n,i)=>[String(i),n])];
 sheet(`<h2>Importar ${body.length} linhas</h2><p class="mut">Confira qual coluna é cada informação.</p>${COLS.map(([k,l])=>sel(k,l,opts,map[k]===undefined?'':String(map[k]))).join('')}
 ${sel('sign','Sem coluna de tipo e sem sinal negativo, os valores são',[['d','Despesas'],['r','Receitas']],'d')}
 <p class="mut">Primeira linha: ${esc(body[0].filter(Boolean).join(' · ').slice(0,160))}</p>`,
 f=>{const g=(r,k)=>f[k]===''?'':String(r[+f[k]]??'').trim();if(f.date===''||f.val===''){toast('Escolha as colunas de Data e Valor');return false}
  const anyNeg=body.some(r=>money2(g(r,'val'))<0);
  finishImport(body.map(r=>{let v=money2(g(r,'val'));const tp=norm(g(r,'type'));let type=/receita|entrada|credit|income|^r$/.test(tp)&&!/cartao/.test(tp)?'r':/despesa|saida|debit|expense|^d$|compra/.test(tp)?'d':'';const explicit=!!type;
    type=type||(v<0?'d':anyNeg?'r':f.sign);const st=norm(g(r,'status'));
    return{date:anyDate(g(r,'date')),time:anyTime(g(r,'time')||g(r,'date')),val:Math.abs(v),type,explicit,desc:g(r,'desc'),cat:g(r,'cat'),sub:g(r,'sub'),acc:g(r,'acc'),cardn:g(r,'cardn'),inv:anyInv(g(r,'inv')),paid:!/pendente|nao|false|aberto|^0$|previst/.test(st)}}),dest);return false})}

function finishImport(list,dest){const[dk,dref]=dest.split(':'),made={accounts:0,cards:0,cats:0};let bad=0,dup=0,skipped=0;
 const seen={};db.tx.forEach(t=>{const k=t.fit||t.date+'|'+t.type+'|'+t.val+'|'+norm(t.desc);seen[k]=(seen[k]||0)+1});
 const news=[],isCard=n=>db.cards.find(c=>norm(c.name)===norm(n.replace(/^cart[aã]o\s+(de cr[eé]dito\s+)?/i,'')));
 list.forEach(r=>{if(!r.date||!r.val){bad++;return}
  let card_=null,acc_=null;const cn=r.cardn&&!/^(-|nao|não)$/i.test(r.cardn)?r.cardn:(r.acc&&(isCard(r.acc)||/^cart[aã]o/i.test(r.acc))?r.acc:'');
  if(cn){card_=isCard(cn);if(!card_){const name=cn.replace(/^cart[aã]o\s+(de cr[eé]dito\s+)?/i,'')||cn;card_={id:id(),name,bank:bankOf({name})[0],final:'',limit:0,close:1,due:10,acc:db.accounts[0].id};db.cards.push(card_);made.cards++}}
  else if(r.acc){acc_=db.accounts.find(a=>norm(a.name)===norm(r.acc))||db.accounts.find(a=>bankIn(norm(r.acc))&&bankOf(a)===bankIn(norm(r.acc)));if(!acc_){acc_={id:id(),name:r.acc,bank:bankOf({name:r.acc})[0],final:'',initial:0};db.accounts.push(acc_);made.accounts++}}
  else if(dk==='c')card_=card(dref);else acc_=db.accounts.find(a=>a.id===dref)||db.accounts[0];
  if(card_&&!cn&&r.type==='r'&&!r.explicit){skipped++;return}
  const desc=r.desc||r.cat||'Importado';const key=r.fit?(card_||acc_).id+':'+r.fit:r.date+'|'+r.type+'|'+r.val+'|'+norm(desc);if(seen[key]>0){seen[key]--;dup++;return}
  let c,sub=r.sub;const parts=r.cat.split(/\s*[\/>:]\s*/);const cname=parts[0];if(!sub&&parts[1])sub=parts[1];
  if(cname){c=db.cats.find(x=>x.type===r.type&&norm(x.name)===norm(cname));if(!c){c={id:id(),name:cname,type:r.type,color:['#c4ada2','#b59ae0','#f6d479','#9da7df','#70d6e3','#86d9a4','#93b4f4','#f7b962'][db.cats.length%8],budget:0,subs:[]};db.cats.push(c);made.cats++}}
  else{const gs=guess(desc,r.type);c=gs.c;sub=sub||gs.sub}
  if(sub&&!c.subs.includes(sub))c.subs.push(sub);
  news.push({id:id(),type:r.type,desc,val:r.val,date:r.date,time:r.time||'',fit:r.fit?key:'',cat:c.id,sub:sub||'',acc:card_?'':acc_.id,card:card_?card_.id:'',inv:card_?r.inv||invoiceOf(r.date,card_):'',paid:r.paid!==false})});
 close();
 if(news.length){db.tx.push(...news);db.lastImport=news.map(t=>t.id);const past=news.map(eff).filter(m=>m<=today().slice(0,7)).sort();month=past.pop()||today().slice(0,7)}
 save();render();
 $('#modal').innerHTML=`<div class="shade"><div class="sheet"><h2>${news.length} lançamentos importados</h2><p>Saídas ${R(sum(news.filter(t=>t.type==='d')))}<br>Entradas ${R(sum(news.filter(t=>t.type==='r')))}</p>
 <p class="mut">Ignorados: ${dup} repetidos, ${bad} sem data ou valor, ${skipped} pagamentos de fatura.<br>Criados: ${made.accounts} contas, ${made.cards} cartões, ${made.cats} categorias.${made.cards?'<br>Ajuste fechamento e vencimento dos cartões novos.':''}<br>Confira o saldo e, se precisar, use Reajustar saldo em Contas. Para voltar atrás: Dados → Desfazer importação.</p><button class="btn" data-a="close">Ver</button></div></div>`}

async function importAny(file,dest){try{
 const buf=await file.arrayBuffer(),u=new Uint8Array(buf);
 if(u[0]===0x50&&u[1]===0x4B){const rows=await xlsxRows(buf);return rows.length?mapSheet(rows,dest):toast('Não achei linhas na planilha')}
 if(u[0]===0x25&&u[1]===0x50)return toast('PDF ainda não leio. Exporte em CSV, Excel ou OFX.');
 if(u[0]===0xD0&&u[1]===0xCF)return toast('Excel antigo (.xls): salve como .xlsx ou CSV.');
 if(/^image\//.test(file.type))return toast('Imagem ou print ainda não leio.');
 let txt=new TextDecoder().decode(u);if(txt.includes('\uFFFD'))txt=new TextDecoder('windows-1252').decode(u);
 if(/<STMTTRN>/i.test(txt))return finishImport(txt.split(/<STMTTRN>/i).slice(1).map(b=>{const g=n=>(b.match(new RegExp('<'+n+'>([^<\r\n]*)','i'))||[])[1]?.trim()||'',d=g('DTPOSTED'),v=money2(g('TRNAMT'));
   const onCard=dest[0]==='c',inverted=/<CCSTMTRS>/i.test(txt)&&(txt.match(/<TRNAMT>\s*-/gi)||[]).length<(txt.match(/<TRNAMT>/gi)||[]).length/2;
   return{date:anyDate(d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6,8)),val:Math.abs(v),type:(inverted&&onCard?-v:v)<0?'d':'r',desc:g('MEMO')||g('NAME'),fit:g('FITID'),cat:'',sub:'',acc:'',cardn:'',paid:true}}),dest);
 const s=txt.trim();
 if(s[0]==='{'||s[0]==='['){const d=JSON.parse(s);if(d.tx&&d.accounts)return toast('É um backup: use Restaurar, logo abaixo.');
  const arr=Array.isArray(d)?d:Object.values(d).find(Array.isArray);if(!arr?.length)return toast('JSON sem lista de lançamentos');const keys=[...new Set(arr.flatMap(o=>Object.keys(o)))];return mapSheet([keys,...arr.map(o=>keys.map(k=>String(o[k]??'')))],dest)}
 if(/<table/i.test(s)){const doc=new DOMParser().parseFromString(s,'text/html');return mapSheet([...doc.querySelectorAll('tr')].map(tr=>[...tr.cells].map(c=>c.textContent.trim())),dest)}
 const rows=delimited(txt);return rows.length>1?mapSheet(rows,dest):toast('Não reconheci o arquivo')
 }catch(e){console.error(e);toast('Não consegui ler esse arquivo')}}

function showText(title,text){$('#modal').innerHTML=`<div class="shade"><div class="sheet"><h2>${title}</h2><textarea id="out" rows="10" readonly aria-label="${title}">${esc(text)}</textarea><button class="btn" data-a="copy">Copiar</button><button class="btn sec" data-a="close">Fechar</button></div></div>`}

document.addEventListener('click',e=>{if(e.target.classList.contains('shade'))return close();const b=e.target.closest('[data-a]');if(!b)return;const{a,v,id:i}=b.dataset;
 if(a==='menu')$('#modal').innerHTML=`<div class="shade js"><nav class="drawer"><span class="wm">&lt;meu<span class="fw400">/caixa</span>&gt;</span>${MENU.map(n=>`<button class="${n===view?'on':''}" data-a="go" data-v="${n}">${n}</button>`).join('')}</nav></div>`;
 else if(a==='go'){view=v;close();render();scrollTo(0,0)}
 else if(a==='month'){month=addM(month,+v);render()}
 else if(a==='close')close();
 else if(a==='filter'){filter=v;render()}
 else if(a==='new')txForm(null,'d');
 else if(a==='type')txForm(null,v);
 else if(a==='edit'){const t=db.tx.find(t=>t.id===i);if(t.type==='t'||t.type==='a')sheet('<h2>'+(t.type==='a'?'Reajuste de saldo':'Transferência')+'</h2><p class="mut">Use Excluir para desfazer.</p>',()=>{},()=>{db.tx=db.tx.filter(o=>o!==t)});else txForm(t)}
 else if(a==='pay'){const t=db.tx.find(t=>t.id===i);if(t.type==='a')return;if(t.card)return toast('No cartão, marque a fatura como paga');t.paid=!t.paid;save();render()}
 else if(a==='payinv'){const k=i+'|'+month;db.invPaid[k]=!db.invPaid[k];save();render()}
 else if(forms[a])forms[a](i);
 else if(a==='tip'){$('#say').value=b.textContent;$('#chat').requestSubmit()}
 else if(a==='sim'){const v=cents($('#simv').value),n=+$('#simn').value||1;if(!v)return toast('Informe o valor');const p=Math.ceil(v/n);let neg;for(let k=0;k<Math.min(n,36);k++){const m=addM(month,k),s=balance(m)-p*(k+1);if(s<0&&!neg)neg=m}$('#simr').innerHTML=`<p class="${neg?'out':'in'}">${n}x de ${R(p)}. ${neg?'Atenção: o saldo previsto fica negativo em '+mName(neg)+'.':'O saldo previsto continua positivo, considerando o que já está lançado.'}</p>`}
 else if(a==='ai'){showText('Resumo para IA',`Analise minhas finanças de ${mName(month)} e sugira onde economizar.\nSaldo atual: ${R(balance(month,true))}\nPrevisto: ${R(balance(month))}\nReceitas: ${R(sum(inMonth(month,'r')))}\nDespesas: ${R(sum(inMonth(month,'d')))}\n\nPor categoria:\n${byCat(month).map(([k,v])=>`- ${cat(k).name}: ${R(v)}${cat(k).budget?' (limite '+R(cat(k).budget)+')':''}`).join('\n')}`)}
 else if(a==='undoimp'){const ids=new Set(db.lastImport);db.tx=db.tx.filter(t=>!ids.has(t.id));db.lastImport=[];save();render();toast('Importação desfeita')}
 else if(a==='backup'){const s=JSON.stringify(db);try{const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([s],{type:'application/json'}));l.download='meucaixa-'+today()+'.json';l.click()}catch(e){}showText('Backup (copie se o download não abrir)',s)}
 else if(a==='copy'){const t=$('#out');t.select();(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>toast('Copiado'),()=>toast('Selecione e copie o texto'))}
 else if(a==='aldo-parar'){chat.push({t:aldoParar()});chat=chat.slice(-12);render()}
 else if(a==='aldo-cheia'){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>toast('Tela cheia não disponível neste aparelho'))}
 else if(a==='wipe'){if(b.dataset.armed){db=fresh();save();render();toast('Apagado')}else{b.dataset.armed=1;b.textContent='Toque de novo para apagar tudo'}}});
document.addEventListener('submit',e=>{if(e.target.id!=='chat')return;e.preventDefault();const v=$('#say').value.trim();if(!v)return;chat.push({me:1,t:v},{t:answer(v)});chat=chat.slice(-12);render();scrollTo(0,document.body.scrollHeight)});
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;render();const q=$('#q');q.focus();q.setSelectionRange(query.length,query.length)}});
document.addEventListener('change',e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();
 if(e.target.id==='file')importAny(f,$('#dest').value);
 if(e.target.id==='rest'){r.onload=()=>{try{const d=JSON.parse(r.result);if(!Array.isArray(d.tx)||!Array.isArray(d.accounts)||!d.accounts.length||!Array.isArray(d.cats)||[...d.tx,...d.accounts,...d.cats,...d.cards,...d.goals].some(o=>!/^[a-z0-9]+$/i.test(o.id)))throw 0;db=d;save();view='Resumo';render();toast('Backup restaurado')}catch(e){toast('Arquivo de backup inválido')}};r.readAsText(f)}
 e.target.value=''});

/* estilos dinâmicos (largura/cor) sem style= inline: CSP style-src 'self' */
const corOk=v=>/^(#[0-9a-fA-F]{3,8}|var\(--[a-z-]+\)|transparent)$/.test(v||'');
function aplicarEstilos(raiz){(raiz||document).querySelectorAll('[data-w],[data-bg],[data-fg],[data-bd]').forEach(e=>{
 if(e.dataset.w!==undefined)e.style.width=Math.max(0,Math.min(100,parseFloat(e.dataset.w)||0))+'%';
 if(corOk(e.dataset.bg))e.style.background=e.dataset.bg;
 if(corOk(e.dataset.fg))e.style.color=e.dataset.fg;
 if(corOk(e.dataset.bd))e.style.border='2px solid '+e.dataset.bd})}
new MutationObserver(()=>aplicarEstilos()).observe(document.body,{childList:true,subtree:true});
render();aplicarEstilos();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
