/* MultMix: instalação como aplicativo (PWA) */
(()=>{
  if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{}));
  const cat=/catalogo/.test(location.pathname),KEY='mm_inst_x';
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const dismissed=()=>Date.now()-(+localStorage[KEY]||0)<7*864e5;
  let dip=null,el=null;
  function bar(ios){
    if(el||standalone()||dismissed())return;
    const s=document.createElement('style');
    s.textContent=`#instbar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;align-items:center;gap:12px;background:#fff;color:#101828;border-radius:16px;padding:12px 14px;box-shadow:0 10px 40px rgba(0,0,0,.35);max-width:520px;margin:0 auto;font:14px/1.35 system-ui,sans-serif}
#instbar img{width:44px;height:44px;border-radius:10px;flex:none}#instbar div{flex:1}#instbar b{display:block}#instbar span{color:#667085;font-size:13px}
#instbar .ib{background:#00539f;color:#fff;border:0;border-radius:10px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer}
#instbar .ix{background:none;border:0;color:#667085;font-size:18px;cursor:pointer;padding:4px 6px}
@media(prefers-color-scheme:dark){#instbar{background:#161d30;color:#eef1f8}#instbar span,#instbar .ix{color:#98a2b8}}`;
    document.head.appendChild(s);
    el=document.createElement('div');el.id='instbar';el.setAttribute('role','dialog');el.setAttribute('aria-label','Instalar aplicativo');
    el.innerHTML=`<img src="${new URL('icon-192.png',location.href).href}" alt=""><div><b>Instalar ${cat?'o catálogo':'o sistema'} MultMix</b><span>${ios?'Toque em Compartilhar e depois em “Adicionar à Tela de Início”.':'Abra direto da tela inicial, como um aplicativo.'}</span></div>${ios?'':'<button class="ib">Instalar</button>'}<button class="ix" aria-label="Agora não">✕</button>`;
    document.body.appendChild(el);
    el.querySelector('.ix').onclick=()=>{localStorage[KEY]=Date.now();hide()};
    const b=el.querySelector('.ib');
    if(b)b.onclick=async()=>{if(!dip)return;dip.prompt();await dip.userChoice.catch(()=>{});dip=null;hide()};
  }
  const hide=()=>{if(el){el.remove();el=null}};
  const btns=()=>document.querySelectorAll('[data-install]');
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function wire(){if(standalone())return;btns().forEach(b=>{if(!dip&&!ios)return;b.hidden=false;b.onclick=async()=>{
    if(dip){dip.prompt();await dip.userChoice.catch(()=>{});dip=null;btns().forEach(x=>x.hidden=true);hide()}
    else alert('No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.')}})}
  addEventListener('DOMContentLoaded',wire);
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e;bar(false);wire()});
  addEventListener('appinstalled',()=>{hide();btns().forEach(x=>x.hidden=true)});
  if(ios)setTimeout(()=>bar(true),2500);
})();

/* ========= Controle de versão e atualização automática ========= */
(()=>{
  const V=String(window.APP_VERSION||'0'),K='mm_upd_try_';
  let applying=false,busyTimer=null,hadCtl=false,barEl=null;
  try{const u=new URL(location.href);if(u.searchParams.has('v')){u.searchParams.delete('v');history.replaceState(history.state,'',u.pathname+u.search+u.hash)}}catch(e){}
  const css=document.createElement('style');
  css.textContent=`#updbar{position:fixed;top:0;left:0;right:0;z-index:100;background:#00468f;color:#fff;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;text-align:center;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35)}
#updbar button{margin-left:10px;background:#ffc21a;color:#101828;border:0;border-radius:99px;padding:6px 14px;font:inherit;font-weight:800;cursor:pointer}
#updtoast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100;background:#101828;color:#fff;padding:10px 16px;border-radius:99px;font:600 13px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.4);max-width:90vw;text-align:center}`;
  document.head.appendChild(css);
  function show(msg,btn){
    if(!barEl){barEl=document.createElement('div');barEl.id='updbar';barEl.setAttribute('role','status');document.body.appendChild(barEl)}
    barEl.textContent=msg;
    if(btn){const b=document.createElement('button');b.textContent=btn.label;b.onclick=btn.fn;barEl.appendChild(b)}
  }
  function toast(m){const old=document.getElementById('updtoast');if(old)old.remove();const t=document.createElement('div');t.id='updtoast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),3500)}
  async function hard(v){
    try{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}catch(e){}
    try{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}catch(e){}
    const u=new URL(location.href);u.searchParams.set('v',v||Date.now());location.replace(u.toString());
  }
  async function remote(){
    if(window.mmDesk&&window.mmDesk.latest){ // programa do Windows: o próprio programa consulta o site publicado e diz o motivo se falhar
      const x=await window.mmDesk.latest((location.pathname.split('/')[1]||'')+'/version.json');
      if(x&&x.ok)return{version:x.version};throw new Error((x&&x.err)||'sem resposta');
    }
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw new Error('http '+r.status);return r.json();
  }
  function apply(info,manual){
    if(applying)return;
    const nv=String(info.version),k=K+nv,n=+sessionStorage.getItem(k)||0,busy=window.appBusy&&window.appBusy();
    if(n>=2&&!manual){show('Há uma versão nova ('+nv+') que não carregou. Feche e abra o aplicativo.');return}
    const go=()=>{applying=true;sessionStorage.setItem(k,n+1);show('Atualizando para a versão '+nv+'...');setTimeout(()=>hard(nv),900)};
    if(busy){
      if(manual){if(confirm('Há uma operação em andamento (venda ou janela aberta). Atualizar agora vai interrompê-la. Continuar?'))go();return}
      show('Nova versão '+nv+' disponível. Termine o que está fazendo e atualize.',{label:'Atualizar agora',fn:go});
      clearTimeout(busyTimer);busyTimer=setTimeout(()=>apply(info,false),15000);return;
    }
    go();
  }
  async function check(manual){
    if(applying)return;
    try{
      if(manual)toast('Verificando atualização...');
      try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();if(reg)reg.update().catch(()=>{})}}catch(e){} // no programa do Windows não há service worker
      const info=await remote();
      if(info&&info.version&&String(info.version)!==V){apply(info,manual);return}
      if(manual)toast('Você está na versão mais recente ('+V+').');
    }catch(e){if(manual)toast('Não foi possível verificar agora ('+String((e&&e.message)||e).slice(0,70)+').')}
  }
  window.appCheck=()=>check(true);
  function label(){document.querySelectorAll('[data-appver]').forEach(b=>{b.textContent='Versão '+V;b.title='Toque para verificar atualização';b.onclick=()=>check(true)})
    document.querySelectorAll('[data-appforce]').forEach(b=>{b.textContent='⟳ Buscar atualização';b.title='Apaga o cache do aplicativo e baixa tudo de novo (seus dados não são apagados)';b.onclick=()=>force()})}
  function force(){
    if(window.appBusy&&window.appBusy()&&!confirm('Há uma operação em andamento (venda ou janela aberta). Continuar vai interrompê-la. Continuar?'))return;
    if(!confirm('Buscar atualização: o aplicativo vai apagar o cache e baixar tudo de novo. Seus dados e vendas não são apagados. Continuar?'))return;
    applying=true;show('Forçando atualização... versão atual '+V);setTimeout(()=>hard(Date.now()),600);
  }
  window.appForce=force;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',label);else label();
  if('serviceWorker' in navigator){
    hadCtl=!!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadCtl)check(false)});
  }
  setTimeout(()=>check(false),1500);
  setInterval(()=>check(false),5*60*1000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check(false)});
  addEventListener('online',()=>check(false));
})();

/* Programa do Windows: links do WhatsApp (wa.me) abrem direto o WhatsApp instalado, não o navegador */
(()=>{
  if(!window.mmDesk)return;
  const cv=u=>{const m=/^https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\/?)\/?(\d*)(?:\?(.*))?$/i.exec(String(u||''));if(!m)return null;
    const q=new URLSearchParams(m[2]||'');const ph=(m[1]||q.get('phone')||'').replace(/\D/g,''),tx=q.get('text');
    return'whatsapp://send?'+(ph?'phone='+ph:'')+(tx?(ph?'&':'')+'text='+encodeURIComponent(tx):'')};
  const wo=window.open;
  window.open=function(u,t,f){const w=cv(u);return wo.call(window,w||u,t,f)};
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const w=cv(a.href);if(w){e.preventDefault();wo.call(window,w,'_blank')}},true);
})();

/* Ícone do WhatsApp nos botões que enviam pelo WhatsApp */
(function(){
  const SRC='data:image/png;base64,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';window.WA_ICO=SRC;
  const css=document.createElement('style');
  css.textContent='img.waico{width:1.25em;height:1.25em;vertical-align:-.28em;margin:0 7px 0 0;border-radius:50%;background:#fff;padding:1px;box-sizing:content-box;flex:none}';
  (document.head||document.documentElement).appendChild(css);
  function mark(root){
    const L=(root&&root.querySelectorAll)?root.querySelectorAll('button,a.btn,a[href*="wa.me"],a[href^="whatsapp:"]'):[];
    for(const b of L){
      if(b.dataset.waico)continue;
      const t=(b.textContent||'').trim();
      if(!/whats|zap/i.test(t)||t.length>70)continue;
      b.dataset.waico='1';
      if(b.querySelector('img.waico'))continue;
      const i=document.createElement('img');i.className='waico';i.src=SRC;i.alt='';i.setAttribute('aria-hidden','true');
      b.insertBefore(i,b.firstChild);
    }
  }
  let q=0;
  function run(){if(q)return;q=requestAnimationFrame(()=>{q=0;try{mark(document)}catch(e){}})}
  new MutationObserver(run).observe(document.documentElement,{childList:true,subtree:true});
  addEventListener('DOMContentLoaded',run);run();
})();
