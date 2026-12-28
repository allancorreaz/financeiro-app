'use strict';
/* Importar e Exportar: todos os módulos. Excel, CSV, JSON, PDF, OFX. Importa também ODS e QIF. */
const num=c=>(c/100).toFixed(2);
const MOD={
 contas:{lista:'accounts',cols:['id','name','bank','final','initial'],din:['initial']},
 cartoes:{lista:'cards',cols:['id','name','bank','final','limit','close','due','acc'],din:['limit'],int:['close','due']},
 categorias:{lista:'cats',cols:['id','name','type','color','subs','budget'],din:['budget']},
 orcamentos:{lista:'cats',cols:['id','name','budget'],din:['budget']},
 transacoes:{lista:'tx',cols:['id','date','time','type','desc','val','acc','to','card','inv','paid','cat','sub','group','n','of','fit','conta','categoria','cartao'],din:['val'],int:['n','of']},
 objetivos:{lista:'goals',cols:['id','name','target','saved'],din:['target','saved']},
 faturas:{lista:'invPaid',cols:['chave'],din:[]}};
const TEXTO=['name','desc','sub','conta','categoria','cartao','final','subs','fit'];
/* linhas de um módulo: 1ª coluna "modulo" identifica o arquivo na volta */
function linhas(m){const d=MOD[m],head=['modulo',...d.cols];
 const src=m==='faturas'?Object.keys(db.invPaid).filter(k=>db.invPaid[k]).map(chave=>({chave})):m==='orcamentos'?db.cats.filter(c=>c.budget):db[d.lista];
 return[head,...src.map(o=>[m,...d.cols.map(c=>{let v=o[c];
  if(m==='transacoes'){if(c==='conta')v=db.accounts.find(a=>a.id===o.acc)?.name;if(c==='categoria')v=db.cats.find(a=>a.id===o.cat)?.name;if(c==='cartao')v=db.cards.find(a=>a.id===o.card)?.name}
  if(v===undefined||v===null)return'';if(d.din.includes(c))return+num(v);if(c==='subs')v=v.join('|');if(c==='paid')return v?1:0;return v})])]}
const protege=v=>typeof v==='string'&&/^[=+\-@\t]/.test(v)?"'"+v:v;
const csv=rows=>'\uFEFF'+rows.map((r,i)=>r.map(v=>{let s=typeof v==='number'&&i?String(v).replace('.',','):String(protege(v));return/[;"\r\n]|^\s|\s$/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(';')).join('\r\n');

/* ---- ZIP (xlsx/ods) ---- */
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return~c>>>0};
function zip(files){const enc=new TextEncoder(),parts=[],dir=[];let off=0;
 const h=(n,sig,f)=>{const b=new Uint8Array(n),v=new DataView(b.buffer);v.setUint32(0,sig,true);f(v);return b};
 for(const[nome,txt]of Object.entries(files)){const n=enc.encode(nome),d=enc.encode(txt),c=crc(d);
  const l=h(30,0x04034b50,v=>{v.setUint16(4,20,true);v.setUint32(14,c,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true)});
  dir.push(h(46,0x02014b50,v=>{v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint32(16,c,true);v.setUint32(20,d.length,true);v.setUint32(24,d.length,true);v.setUint16(28,n.length,true);v.setUint32(42,off,true)}),n);
  parts.push(l,n,d);off+=30+n.length+d.length}
 const size=dir.reduce((s,x)=>s+x.length,0),count=Object.keys(files).length;
 return new Blob([...parts,...dir,h(22,0x06054b50,v=>{v.setUint16(8,count,true);v.setUint16(10,count,true);v.setUint32(12,size,true);v.setUint32(16,off,true)})])}
async function unzip(buf){const u=new Uint8Array(buf),v=new DataView(buf),out={};let e=u.length-22;while(e>0&&v.getUint32(e,true)!==0x06054b50)e--;
 let p=v.getUint32(e+16,true);for(let i=0,n=v.getUint16(e+10,true);i<n;i++){const met=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
  const nome=new TextDecoder().decode(u.subarray(p+46,p+46+nl)),ini=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);
  out[nome]=async()=>{let d=u.subarray(ini,ini+size);if(met===8)d=new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());return new DOMParser().parseFromString(new TextDecoder().decode(d),'text/xml')};
  p+=46+nl+el+cl}return out}
const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function xlsx(){const ms=Object.keys(MOD),ns='http://schemas.openxmlformats.org',files={
 '[Content_Types].xml':`<?xml version="1.0"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${ms.map((m,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
 '_rels/.rels':`<?xml version="1.0"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="r1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
 'xl/workbook.xml':`<?xml version="1.0"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${ms.map((m,i)=>`<sheet name="${m}" sheetId="${i+1}" r:id="r${i+1}"/>`).join('')}</sheets></workbook>`,
 'xl/_rels/workbook.xml.rels':`<?xml version="1.0"?><Relationships xmlns="${ns}/package/2006/relationships">${ms.map((m,i)=>`<Relationship Id="r${i+1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}</Relationships>`};
 ms.forEach((m,i)=>files[`xl/worksheets/sheet${i+1}.xml`]=`<?xml version="1.0"?><worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${linhas(m).map(r=>'<row>'+r.map(v=>typeof v==='number'?`<c><v>${v}</v></c>`:`<c t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')+'</row>').join('')}</sheetData></worksheet>`);
 return zip(files)}
/* leitor de todas as abas (xlsx salvo por Excel/LibreOffice/este app) e de ODS */
async function abas(buf){const z=await unzip(buf),tags=(x,n)=>[...x.getElementsByTagName('*')].filter(o=>o.localName===n);
 if(z['content.xml']){const d=await z['content.xml']();return tags(d,'table').map(t=>tags(t,'table-row').map(r=>{const out=[];for(const c of r.children){const rep=Math.min(+c.getAttribute('table:number-columns-repeated')||1,40);const val=c.getAttribute('office:date-value')||c.getAttribute('office:value')||tags(c,'p').map(p=>p.textContent).join('\n');for(let i=0;i<rep;i++)out.push(val)}while(out.length&&!out[out.length-1])out.pop();return out}).filter(r=>r.length))}
 const ss=z['xl/sharedStrings.xml'],str=ss?tags(await ss(),'si').map(s=>tags(s,'t').map(t=>t.textContent).join('')):[];
 const out=[];for(const n of Object.keys(z).filter(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()){const d=await z[n]();out.push(tags(d,'row').map(r=>{const a=[];tags(r,'c').forEach((c,i)=>{const ref=(c.getAttribute('r')||'').match(/^[A-Z]+/),col=ref?[...ref[0]].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1:i,t=c.getAttribute('t'),v=tags(c,'v')[0]?.textContent??'';a[col]=t==='s'?str[+v]:t==='inlineStr'?tags(c,'t').map(x=>x.textContent).join(''):v});return Array.from(a,x=>x??'')}))}
 return out}

/* ---- volta: atualiza pelo id (não duplica) ---- */
const nossa=rows=>rows[0]?.[0]==='modulo'&&rows[0].includes(rows[1]?.[0]==='faturas'?'chave':'id');
function restaurar(tabelas){let novos=0,atual=0,ignorados=0;const troca={};  /* id do arquivo -> id que já existe aqui com o mesmo nome */
 const ordem=Object.keys(MOD),itens=tabelas.filter(nossa).flatMap(rows=>rows.slice(1).map(r=>Object.fromEntries(rows[0].map((h,i)=>[h,String(r[i]??'')])))).sort((a,b)=>ordem.indexOf(a.modulo)-ordem.indexOf(b.modulo));
 for(const r of itens){const m=r.modulo,d=MOD[m];if(!d){ignorados++;continue}
  if(m==='faturas'){const[c,mes]=r.chave.split('|'),k=(troca[c]||c)+'|'+mes;if(mes&&!db.invPaid[k]){db.invPaid[k]=true;novos++}continue}
  const o={};for(const c of d.cols){if(!(c in r)||['conta','categoria','cartao'].includes(c))continue;let v=r[c];if(TEXTO.includes(c)&&/^'[=+\-@\t]/.test(v))v=v.slice(1);
   if(d.din.includes(c))v=money2(v);else if(d.int?.includes(c))v=v===''?undefined:+v;else if(c==='paid')v=v==='1'||/^(sim|true|paga)/i.test(v);else if(c==='subs')v=v?v.split('|'):[];
   if(v!==undefined)o[c]=v}
  if(m==='transacoes'){o.date=anyDate(o.date);if(!o.date||!['r','d','t','a'].includes(o.type)){ignorados++;continue}
   /* referência que não existe aqui: procura pelo nome, senão cria */
   const liga=(campo,lista,nome,cria)=>{if(!o[campo]||db[lista].some(x=>x.id===o[campo]))return;let x=nome&&db[lista].find(x=>norm(x.name)===norm(nome)&&(lista!=='cats'||x.type===o.type));if(!x){x={id:o[campo],...cria(nome||'Importado')};db[lista].push(x);novos++}o[campo]=x.id};
   liga('acc','accounts',r.conta,n=>({name:n,initial:0}));liga('to','accounts','',n=>({name:n,initial:0}));liga('card','cards',r.cartao,n=>({name:n,final:'',limit:0,close:1,due:10,acc:db.accounts[0].id}));liga('cat','cats',r.categoria,n=>({name:n,type:o.type,color:'#b9bec7',budget:0,subs:[]}))}
  if(!o.id)o.id=id();
  for(const f of ['acc','to','card','cat'])if(m!=='faturas'&&troca[o[f]])o[f]=troca[o[f]];
  if(troca[o.id])o.id=troca[o.id];
  if(['contas','cartoes','categorias'].includes(m)&&!db[d.lista].some(x=>x.id===o.id)){const y=db[d.lista].find(y=>norm(y.name)===norm(o.name||'')&&y.type===o.type&&!itens.some(i=>i.modulo===m&&i.id===y.id));if(y){troca[o.id]=y.id;o.id=y.id}}
  const l=db[d.lista],x=l.find(x=>x.id===o.id);
  if(x){if(Object.keys(o).some(k=>estavel(x[k]??'')!==estavel(o[k]??''))){Object.assign(x,o);atual++}}
  else if(m==='orcamentos'){const c=l.find(c=>norm(c.name)===norm(o.name||''));if(c){c.budget=o.budget;atual++}else ignorados++}
  else{if(m==='categorias')o.subs=o.subs||[];l.push(o);novos++}}
 return{novos,atual,ignorados}}
function juntarBackup(d){if(!Array.isArray(d.tx)||!Array.isArray(d.accounts)||!Array.isArray(d.cats))throw new Error('backup inválido');
 let novos=0,atual=0;const limpo=vazio(db);if(!limpo)d=alinhar(d,db);
 for(const k of LISTAS){if(limpo)db[k]=[];for(const o of d[k]||[]){if(!o||typeof o.id!=='string')continue;const i=db[k].findIndex(x=>x.id===o.id);if(i<0){db[k].push(o);novos++}else if(estavel(db[k][i])!==estavel(o)){db[k][i]=o;atual++}}}
 Object.assign(db.invPaid,d.invPaid||{});return{novos,atual,ignorados:0}}

/* ---- OFX ---- */
function ofx(){const dt=d=>d.replace(/-/g,''),st=(tx,sinal,ini)=>`<BANKTRANLIST>\n${tx.map(t=>{const v=sinal(t);return`<STMTTRN>\n<TRNTYPE>${v<0?'DEBIT':'CREDIT'}\n<DTPOSTED>${dt(t.date)}\n<TRNAMT>${num(v)}\n<FITID>${t.id}\n<MEMO>${xml(t.desc).replace(/[\r\n]+/g,' ')}\n</STMTTRN>`}).join('\n')}\n</BANKTRANLIST>`;
 const contas=db.accounts.map(a=>`<STMTTRNRS><STMTRS>\n<CURDEF>BRL\n<BANKACCTFROM>\n<ACCTID>${a.id}\n</BANKACCTFROM>\n${st(db.tx.filter(t=>!t.card&&(t.acc===a.id||t.to===a.id)),t=>t.type==='t'?(t.to===a.id?t.val:-t.val):sign(t))}\n</STMTRS></STMTTRNRS>`).join('\n');
 const cart=db.cards.map(c=>`<CCSTMTTRNRS><CCSTMTRS>\n<CURDEF>BRL\n<CCACCTFROM>\n<ACCTID>${c.id}\n</CCACCTFROM>\n${st(db.tx.filter(t=>t.card===c.id),sign)}\n</CCSTMTRS></CCSTMTTRNRS>`).join('\n');
 return`OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nENCODING:UTF-8\n\n<OFX>\n<SIGNONMSGSRSV1><SONRS><FI><ORG>MeuCaixa\n</FI></SONRS></SIGNONMSGSRSV1>\n<BANKMSGSRSV1>\n${contas}\n</BANKMSGSRSV1>\n<CREDITCARDMSGSRSV1>\n${cart}\n</CREDITCARDMSGSRSV1>\n</OFX>\n`}
function voltaOfx(txt){let novos=0,iguais=0;const have=new Set(db.tx.map(t=>t.id));
 for(const bloco of txt.split(/<(?:CC)?STMTTRNRS>/).slice(1)){const acct=bloco.match(/<ACCTID>([^<\r\n]+)/)?.[1]?.trim(),isCard=bloco.includes('<CCSTMTRS>'),dono=(isCard?db.cards:db.accounts).find(x=>x.id===acct)||(isCard?db.cards[0]:db.accounts[0]);if(!dono)continue;
  for(const b of bloco.split('<STMTTRN>').slice(1)){const g=n=>b.match(new RegExp('<'+n+'>([^<\\r\\n]*)'))?.[1]?.trim()||'',fit=g('FITID'),v=money2(g('TRNAMT')),d=g('DTPOSTED');if(have.has(fit)){iguais++;continue}
   const type=v<0?'d':'r',desc=g('MEMO').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&'),date=anyDate(d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6,8));if(!date||!v)continue;have.add(fit);
   db.tx.push({id:fit||id(),type,desc,val:Math.abs(v),date,time:'',acc:isCard?'':dono.id,card:isCard?dono.id:'',inv:isCard?invoiceOf(date,dono):'',cat:guess(desc,type).c.id,sub:'',paid:true});novos++}}
 return{novos,atual:0,ignorados:iguais}}

/* ---- QIF ---- */
function qif(txt){const rows=[['Data','Valor','Descrição','Categoria']];for(const b of txt.split(/^\^/m)){const g=k=>b.match(new RegExp('^'+k+'(.*)$','m'))?.[1]?.trim()||'';if(g('D')&&g('T'))rows.push([g('D').replace(/'/,'/'),g('T'),g('P')||g('M'),g('L')])}return rows}

/* ---- PDF simples (Helvetica) ---- */
function pdf(titulo,linhasTxt){const latin=s=>[...s.normalize('NFC')].map(c=>c.charCodeAt(0)<256?c:c==='—'||c==='–'?'-':'?').join('').replace(/[\\()]/g,'\\$&').replace(/[\r\n]/g,' ');
 const pags=[];for(let i=0;i<linhasTxt.length;i+=50)pags.push(linhasTxt.slice(i,i+50));if(!pags.length)pags.push([]);
 const objs=['<</Type/Catalog/Pages 2 0 R>>','',"<</Type/Font/Subtype/Type1/BaseFont/Courier/Encoding/WinAnsiEncoding>>"];
 pags.forEach((p,i)=>{const s=`BT /F1 13 Tf 40 805 Td (${latin(titulo)} - ${i+1}/${pags.length}) Tj /F1 9 Tf 0 -10 Td\n${p.map(l=>`0 -14 Td (${latin(l.slice(0,95))}) Tj`).join('\n')}\nET`;
  objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ${objs.length+2} 0 R>>`,`<</Length ${s.length}>>\nstream\n${s}\nendstream`)});
 objs[1]=`<</Type/Pages/Kids[${pags.map((_,i)=>4+i*2+' 0 R').join(' ')}]/Count ${pags.length}>>`;
 let out='%PDF-1.4\n';const off=objs.map((o,i)=>{const p=out.length;out+=`${i+1} 0 obj\n${o}\nendobj\n`;return p});const x=out.length;
 out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${off.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${objs.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
 return new Blob([Uint8Array.from(out,c=>c.charCodeAt(0))],{type:'application/pdf'})}
function relatorio(){const p=(s,n)=>String(s??'').slice(0,n).padEnd(n),dir=(c,n=14)=>R(c).replace(/\u00a0/g,' ').padStart(n);
 return['CONTAS',...db.accounts.map(a=>p(a.name,40)+dir(accBalance(a))),'','CARTÕES',...db.cards.map(c=>p(c.name,30)+`fecha ${c.close} vence ${c.due}`+dir(c.limit||0)),'','ORÇAMENTOS',...db.cats.filter(c=>c.budget).map(c=>p(c.name,40)+dir(c.budget)),'','OBJETIVOS',...db.goals.map(g=>p(g.name,36)+dir(g.saved)+' de'+dir(g.target)),'','CATEGORIAS',...db.cats.map(c=>p(c.name,30)+(c.type==='d'?'despesa':'receita')),'','TRANSAÇÕES',
  ...[...db.tx].sort((a,b)=>when(a).localeCompare(when(b))).map(t=>p(t.date.split('-').reverse().join('/'),11)+p(t.desc,34)+p(cat(t.cat).name,18)+dir(t.type==='t'?t.val:sign(t)))]}

function baixar(nome,conteudo,tipo){const l=document.createElement('a');l.href=URL.createObjectURL(conteudo instanceof Blob?conteudo:new Blob([conteudo],{type:tipo}));l.download=nome;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),5000)}
const nomeArq=ext=>'meucaixa-'+today()+'.'+ext;
async function importarTudo(file,dest){try{
 const buf=await file.arrayBuffer(),u=new Uint8Array(buf);let r;
 if(u[0]===0x50&&u[1]===0x4B){const t=await abas(buf);if(t.some(nossa))r=restaurar(t);else{const rows=t.find(x=>x.length>1);if(!rows)return toast('Não achei linhas na planilha');return /\.ods$/i.test(file.name)?mapSheet(rows.map(l=>l.map(String)),dest):importAny(file,dest)}}
 else{const txt=new TextDecoder().decode(u),s=txt.trim();
  if(s[0]==='{'&&s.includes('"accounts"'))r=juntarBackup(JSON.parse(s));
  else if(s.includes('<ORG>MeuCaixa'))r=voltaOfx(s);
  else if(/^!Type:/mi.test(s))return mapSheet(qif(s),dest);
  else if(/^modulo;/.test(s.replace(/^\uFEFF/,''))){const rows=delimitedExato(txt);r=restaurar([rows])}
  else return importAny(file,dest)}
 save();render();toast(`${r.novos} novos, ${r.atual} atualizados, ${r.ignorados} ignorados`)}
 catch(e){console.error(e);toast('Não consegui ler esse arquivo')}}
/* CSV nosso: separador ; fixo e sem cortar espaços */
function delimitedExato(txt){const rows=[];let row=[],c='',q=false;txt=txt.replace(/^\uFEFF/,'');for(let i=0;i<txt.length;i++){const x=txt[i];if(q){if(x==='"'){if(txt[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c)q=true;else if(x===';'){row.push(c);c=''}else if(x==='\n'){row.push(c);rows.push(row);row=[];c=''}else if(x!=='\r')c+=x}row.push(c);rows.push(row);return rows.filter(r=>r.some(Boolean))}

V['Importar e Exportar']=()=>`<section class="card"><h2>Exportar</h2><p class="mut">Contas, cartões, lançamentos, categorias, orçamentos e objetivos.</p>
 <div class="two" style="margin-top:10px"><button class="btn" data-a="exp" data-v="xlsx">Excel</button><button class="btn" data-a="exp" data-v="json">JSON (backup)</button><button class="btn sec" data-a="exp" data-v="pdf">PDF</button><button class="btn sec" data-a="exp" data-v="ofx">OFX (lançamentos)</button></div>
 <div style="margin-top:12px">${sel('modcsv','CSV de um módulo',Object.keys(MOD).map(m=>[m,m]),'transacoes')}</div><button class="btn sec" style="margin-top:8px" data-a="exp" data-v="csv">Baixar CSV</button></section>
 <section class="card"><h2>Importar</h2><label for="dest">Destino (se o arquivo não disser a conta)</label><select id="dest">${db.accounts.map(a=>`<option value="a:${esc(a.id)}">${esc(a.name)}</option>`).join('')}${db.cards.map(c=>`<option value="c:${esc(c.id)}">Cartão ${esc(c.name)}</option>`).join('')}</select>
 <label for="arq" style="margin-top:10px">Arquivo</label><input id="arq" type="file" accept=".xlsx,.ods,.csv,.tsv,.txt,.ofx,.qfx,.qif,.json,.html,.htm">
 <p class="mut" style="margin-top:8px">Lê: Excel (.xlsx), ODS, CSV, TSV, TXT, OFX/QFX, QIF, JSON e tabela HTML. <b>Não lê:</b> PDF, foto ou print, Excel antigo (.xls) e arquivos com senha.</p>
 <p class="mut">OFX não guarda categoria nem tipo de transferência. Para uma cópia completa use Excel ou JSON.</p>${db.lastImport?.length?'<button class="btn sec" style="margin-top:10px" data-a="undoimp">Desfazer última importação</button>':''}</section>`;
MENU.push('Importar e Exportar');
document.addEventListener('change',e=>{if(e.target.id==='arq'&&e.target.files[0]){importarTudo(e.target.files[0],$('#dest').value)}},true);  /* captura: roda antes do handler antigo limpar o campo */
document.addEventListener('click',e=>{const b=e.target.closest('[data-a="exp"]');if(!b)return;const v=b.dataset.v;
 if(v==='xlsx')baixar(nomeArq('xlsx'),xlsx(),'');if(v==='json')baixar(nomeArq('json'),JSON.stringify(db),'application/json');
 if(v==='pdf')baixar(nomeArq('pdf'),pdf('Meu Caixa '+br(today())+'/'+today().slice(0,4),relatorio()));if(v==='ofx')baixar(nomeArq('ofx'),ofx(),'application/x-ofx');
 if(v==='csv'){const m=$('#modcsv').value;baixar('meucaixa-'+m+'-'+today()+'.csv',csv(linhas(m)),'text/csv;charset=utf-8')}});
