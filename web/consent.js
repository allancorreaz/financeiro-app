'use strict';
/* Cookies/armazenamento: nada não essencial carrega antes do aceite; dá para revogar. */
const CONSENT='meucaixa.consent';
/* folha própria do banner, sem estilo inline (CSP) */
(()=>{const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('consent.css',document.currentScript.src).href;document.head.appendChild(l)})();
const lerConsent=()=>{try{return JSON.parse(localStorage.getItem(CONSENT))}catch(e){return null}};
function carregarMedicao(){if(document.getElementById('va')||!lerConsent()?.medicao)return;window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
 const s=document.createElement('script');s.id='va';s.defer=true;s.src='/_vercel/insights/script.js';document.head.appendChild(s)}
function decidir(medicao){const tinha=lerConsent()?.medicao;try{localStorage.setItem(CONSENT,JSON.stringify({medicao,em:new Date().toISOString()}))}catch(e){}
 document.getElementById('cookies')?.remove();if(medicao)carregarMedicao();else if(tinha)location.reload()}
function banner(config){document.getElementById('cookies')?.remove();const d=document.createElement('div');d.id='cookies';d.setAttribute('role','dialog');d.setAttribute('aria-label','Cookies');
 d.innerHTML=`<p>Usamos armazenamento no aparelho para o app funcionar. A medição de visitas é opcional. <a href="/cookies.html">Saiba mais</a></p>${config?'<label><input type="checkbox" checked disabled> Essenciais (sempre)</label><label><input type="checkbox" id="c-med"> Medição de visitas</label>':''}<div class="acoes"><button data-c="1">Aceitar</button><button data-c="0">Recusar</button><button data-c="cfg">${config?'Salvar escolha':'Personalizar'}</button></div>`;
 d.onclick=e=>{const v=e.target.dataset?.c;if(v===undefined)return;e.stopPropagation();if(v==='1')decidir(true);else if(v==='0')decidir(false);else if(config)decidir(d.querySelector('#c-med').checked);else banner(true)};
 document.body.appendChild(d);if(config)d.querySelector('#c-med').checked=!!lerConsent()?.medicao}
document.addEventListener('click',e=>{if(e.target.closest('[data-cookies]')){e.preventDefault();banner(true)}});
if(lerConsent())carregarMedicao();else banner(false);
