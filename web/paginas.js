'use strict';
/* preenche dados da empresa (config.js) e o formulário das páginas públicas */
document.querySelectorAll('[data-emp]').forEach(e=>e.textContent=CFG.EMPRESA[e.dataset.emp]);
const f=document.getElementById('lead');
if(f&&CFG.SUPABASE_URL&&CFG.SUPABASE_KEY){f.hidden=false;f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f);
 const r=await fetch(CFG.SUPABASE_URL+'/rest/v1/rpc/registrar_interesse',{method:'POST',headers:{apikey:CFG.SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_email:d.get('email'),p_versao:CFG.VERSAO_TERMOS,p_site:d.get('site')})}).catch(()=>null);
 if(r?.ok)location.href='/obrigado.html';else document.getElementById('msg').textContent='Não foi possível enviar. Confira o e-mail e tente de novo.'}}
