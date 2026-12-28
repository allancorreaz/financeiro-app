'use strict';
/* Cookies/armazenamento: nada não essencial carrega antes do aceite; dá para revogar. */
const CONSENT='meucaixa.consent';
const lerConsent=()=>{try{return JSON.parse(localStorage.getItem(CONSENT))}catch(e){return null}};
function carregarMedicao(){if(document.getElementById('va')||!lerConsent()?.medicao)return;window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
 const s=document.createElement('script');s.id='va';s.defer=true;s.src='/_vercel/insights/script.js';document.head.appendChild(s)}
function decidir(medicao){const tinha=lerConsent()?.medicao;try{localStorage.setItem(CONSENT,JSON.stringify({medicao,em:new Date().toISOString()}))}catch(e){}
 document.getElementById('cookies')?.remove();if(medicao)carregarMedicao();else if(tinha)location.reload()}
function banner(config){document.getElementById('cookies')?.remove();const d=document.createElement('div');d.id='cookies';d.setAttribute('role','dialog');d.setAttribute('aria-label','Cookies');
 const b='style="flex:1;min-height:46px;border:1px solid #d4d4d8;border-radius:5px;background:#29292c;color:#ededed;font:600 14px sans-serif;cursor:pointer"';
 d.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;max-width:520px;margin:auto;z-index:30;background:#1c1c1c;color:#ededed;border:1px solid #555;border-radius:8px;padding:14px;font:14px/1.4 sans-serif';
 d.innerHTML=`<p style="margin-bottom:10px">Usamos armazenamento no aparelho para o app funcionar. A medição de visitas é opcional. <a href="/cookies.html" style="color:#ededed">Saiba mais</a></p>${config?'<label style="display:flex;gap:8px;margin-bottom:6px"><input type="checkbox" checked disabled style="width:20px;min-height:20px"> Essenciais (sempre)</label><label style="display:flex;gap:8px;margin-bottom:10px"><input type="checkbox" id="c-med" style="width:20px;min-height:20px"> Medição de visitas</label>':''}<div style="display:flex;gap:8px"><button ${b} data-c="1">Aceitar</button><button ${b} data-c="0">Rejeitar</button><button ${b} data-c="cfg">${config?'Salvar escolha':'Configurar'}</button></div>`;
 d.onclick=e=>{const v=e.target.dataset?.c;if(v===undefined)return;e.stopPropagation();if(v==='1')decidir(true);else if(v==='0')decidir(false);else if(config)decidir(d.querySelector('#c-med').checked);else banner(true)};
 document.body.appendChild(d);if(config)d.querySelector('#c-med').checked=!!lerConsent()?.medicao}
document.addEventListener('click',e=>{if(e.target.closest('[data-cookies]')){e.preventDefault();banner(true)}});
if(lerConsent())carregarMedicao();else banner(false);
