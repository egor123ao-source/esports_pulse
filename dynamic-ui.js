(function(){var d=document,w=window,R=w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches,q=function(s,r){return[].slice.call((r||d).querySelectorAll(s))};
var P=d.createElement('div');P.id='dyProgress';d.body.appendChild(P);
var prog=function(){var h=d.documentElement,m=Math.max(1,h.scrollHeight-h.clientHeight);P.style.width=Math.min(100,h.scrollTop/m*100)+'%'};
w.addEventListener('scroll',prog,{passive:true});w.addEventListener('resize',prog);prog();
if(!R){var o=d.createElement('div');o.className='dy-orbs';o.setAttribute('aria-hidden','true');o.innerHTML='<i style="top:-12%;left:-10%;width:46vw;height:46vw;background:#22d3ee"></i><i style="bottom:-18%;right:-12%;width:52vw;height:52vw;background:#8b5cf6;animation-delay:-8s"></i><i style="top:40%;left:55%;width:30vw;height:30vw;background:#f472b6;animation-delay:-4s"></i>';d.body.insertBefore(o,d.body.firstChild)}
var io='IntersectionObserver'in w?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('dy-in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -6% 0px',threshold:.08}):null;
var SEL='main>section,main>.wrap>*,main article,main .card,main .mcard,main .pcard,main .tcard,main .gcard,main .panel,main .stat,main .box,main .grid>*';
var CARDS='.card,.mcard,.pcard,.tcard,.gcard,.panel,article';
var tag=function(el){if(!el||!el.classList||el.getAttribute('data-dy'))return;el.setAttribute('data-dy','1');el.classList.add('dy-reveal');var n=0,par=el.parentElement;if(par)for(var i=0;i<par.children.length;i++)if(par.children[i].classList.contains('dy-reveal'))n++;el.style.setProperty('--dy-d',Math.min(n,8)*55+'ms');if(el.matches(CARDS))el.classList.add('dy-spot','dy-lift','dy-beam');if(io)io.observe(el);else el.classList.add('dy-in')};
var scan=function(r){q(SEL,r||d).forEach(tag)};
scan();
new MutationObserver(function(ms){ms.forEach(function(m){for(var i=0;i<m.addedNodes.length;i++){var n=m.addedNodes[i];if(n.nodeType===1){if(n.matches&&n.matches(SEL))tag(n);scan(n)}}})}).observe(d.documentElement,{childList:true,subtree:true});
d.addEventListener('pointermove',function(e){var t=e.target;if(!t||!t.closest)return;var c=t.closest('.dy-spot');if(!c)return;var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')},{passive:true});
q('h1').forEach(function(h){if(R||h.children.length||h.closest('.dy-split'))return;h.classList.add('dy-split');var ws=h.textContent.trim().split(/\s+/);h.textContent='';ws.forEach(function(wd,i){var s=d.createElement('span');s.className='dy-w';var it=d.createElement('i');it.textContent=wd;s.appendChild(it);s.style.setProperty('--dy-d',i*45+'ms');h.appendChild(s);h.appendChild(d.createTextNode(i<ws.length-1?' ':''))});if(io)io.observe(h);else h.classList.add('dy-in')});
var inkOf=function(nav){if(nav.dataset.dy)return;nav.dataset.dy='1';nav.classList.add('dy-tabs');var ink=d.createElement('span');ink.className='dy-ink';nav.appendChild(ink);var move=function(){var t=nav.querySelector('a.active,a[aria-current="page"],button.active');if(!t){ink.style.width='0px';return}var r=t.getBoundingClientRect(),n=nav.getBoundingClientRect();ink.style.left=(r.left-n.left+(nav.scrollLeft||0))+'px';ink.style.width=r.width+'px'};move();setTimeout(move,250);w.addEventListener('resize',move);nav.addEventListener('click',function(){setTimeout(move,60)})};
q('header nav,nav.tabs,.tabbar,.seg').forEach(inkOf);
q('button,.btn,a.btn').forEach(function(b){b.classList.add('dy-btn')});
w.DyMarquee=function(el,speed){var tr=el.querySelector('.dy-marquee-track');if(!tr){tr=d.createElement('div');tr.className='dy-marquee-track';while(el.firstChild)tr.appendChild(el.firstChild);el.appendChild(tr);el.classList.add('dy-marquee')}tr.innerHTML+=tr.innerHTML;if(speed)tr.style.setProperty('--dy-speed',speed);return tr};

  /* === v2: magnetic, tilt, chip ink, page wipe === */
  const fine=matchMedia("(pointer:fine)").matches;
  if(fine&&!R.matches){
    
    const mag=".icon-button,.account-button,#tg,#menu-toggle,.mo,.text-link";
    document.addEventListener("pointermove",e=>{const b=e.target.closest(mag);if(!b)return;b.style.transition="transform .18s ease";const r=b.getBoundingClientRect();b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.18}px,${(e.clientY-r.top-r.height/2)*.18}px)`},{passive:true});
    document.addEventListener("pointerout",e=>{const b=e.target.closest(mag);if(b){b.style.transition="transform .45s cubic-bezier(.2,.8,.2,1)";b.style.transform=""}},{passive:true});
    const tiltSel=".guide-card,.tournament-card,.player-card,.fx-card,.state-box";
    document.addEventListener("pointermove",e=>{const c=e.target.closest(tiltSel);if(!c)return;const r=c.getBoundingClientRect();const rx=((e.clientY-r.top)/r.height-.5)*-6,ry=((e.clientX-r.left)/r.width-.5)*6;c.style.transition="transform .1s linear";c.style.transform=`perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`},{passive:true});
    document.addEventListener("pointerout",e=>{const c=e.target.closest(tiltSel);if(c){c.style.transition="transform .5s cubic-bezier(.2,.8,.2,1)";c.style.transform=""}},{passive:true});
  }
  /* chip ink for .ch groups */
  function inkOf(g){let ink=g.querySelector(".dy-ink");if(!ink){ink=document.createElement("span");ink.className="dy-ink";g.appendChild(ink)}const on=g.querySelector(".on");if(!on){ink.classList.remove("on");return}const gr=g.getBoundingClientRect(),or=on.getBoundingClientRect();ink.style.left=(or.left-gr.left+g.scrollLeft)+"px";ink.style.width=or.width+"px";ink.classList.add("on")}
  function refreshInk(){document.querySelectorAll(".ch").forEach(inkOf)}
  document.addEventListener("click",e=>{const c=e.target.closest(".ch .on");if(c)requestAnimationFrame(()=>inkOf(c.parentElement))},true);
  const mo2=new MutationObserver(()=>{clearTimeout(mo2.t);mo2.t=setTimeout(refreshInk,60)});
  mo2.observe(document.body,{childList:true,subtree:true});
  setTimeout(refreshInk,400);
  /* page wipe when View Transitions unsupported */
  if(!("viewTransition" in document)){
    let wipe=null;
    document.addEventListener("click",e=>{const a=e.target.closest("a[href]");if(!a)return;const h=a.getAttribute("href")||"";if(a.target==="_blank"||h.startsWith("#")||h.startsWith("mailto")||a.download)return;try{const u=new URL(a.href,location.href);if(u.origin!==location.origin)return}catch(_){return}if(R){location.assign(a.href);e.preventDefault();return}wipe=wipe||Object.assign(document.createElement("div"),{className:"dy-wipe"});wipe.setAttribute("aria-hidden","true");if(!wipe.parentNode)document.body.appendChild(wipe);wipe.classList.remove("go");void wipe.offsetWidth;wipe.classList.add("go");var dyDone=false;var dyGo=function(){if(dyDone)return;dyDone=true;location.assign(a.href)};wipe.addEventListener("animationend",dyGo,{once:true});setTimeout(dyGo,750);e.preventDefault()},true);
  }
})();

/*#DY-V3-JS*/
(function(){
"use strict";
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --- header: sticky (in flow, no padding compensation) + scrolled shadow --- */
function fixHeader(){
  const h=document.querySelector('header'); if(!h) return;
  document.body.style.paddingTop='';
  document.documentElement.style.setProperty('--header-h',h.offsetHeight+'px');
  if(!fixHeader.on){fixHeader.on=()=>h.classList.toggle('dy-scrolled',scrollY>6);addEventListener('scroll',fixHeader.on,{passive:true})}
  fixHeader.on();
}
function ready(fn){ if(document.readyState!=='loading')fn(); else addEventListener('DOMContentLoaded',fn); }
ready(()=>{ fixHeader(); addEventListener('resize',()=>{fixHeader()}); });

/* --- menu drawer: lock body scroll while open --- */
ready(()=>{
  const nav=document.getElementById('main-nav'); if(!nav) return;
  new MutationObserver(()=>document.body.classList.toggle('nav-open',nav.classList.contains('open'))).observe(nav,{attributes:true,attributeFilter:['class']});
});

/* --- FAQ: smooth expand/collapse (WAAPI height animation) --- */
function faqInit(){
  document.querySelectorAll('details').forEach(d=>{
    const s=d.querySelector(':scope > summary'); if(!s||d.dataset.dyFaq)return;
    d.dataset.dyFaq='1';
    s.addEventListener('click',e=>{
      if(reduce||!d.animate)return;           // native instant behavior
      e.preventDefault(); e.stopPropagation();
      if(d.dataset.busy)return; d.dataset.busy='1';
      const finish=()=>{delete d.dataset.busy;d.style.height='';d.style.overflow='';};
      if(!d.open){
        d.open=true;
        const h=d.scrollHeight;
        d.style.overflow='hidden'; d.style.height='0px';
        d.animate([{height:'0px',opacity:.35},{height:h+'px',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.7,.2,1)'})
         .onfinish=finish;
      }else{
        const h=d.getBoundingClientRect().height;
        d.style.overflow='hidden'; d.style.height=h+'px';
        d.animate([{height:h+'px',opacity:1},{height:'0px',opacity:.35}],{duration:240,easing:'cubic-bezier(.4,0,.2,1)'})
         .onfinish=()=>{d.open=false;finish()};
      }
    },true);
  });
}
ready(faqInit);

/* --- safety net: never leave an interactive button without a visible label --- */
function fillLabels(root){
  (root||document).querySelectorAll('button, a.btn, .btn, .dy-btn').forEach(b=>{
    if((b.textContent||'').trim())return;
    if(b.querySelector('svg,img'))return;      // icon-only is intentional
    // .icon-button squares (quick search, prefs, theme, menu) are icon-only BY DESIGN:
    // pouring their aria-label/title into a 32x32 box wrapped the label to 3 lines and
    // overlapped the account button in the header (prod bug, screenshots 2026-12-27).
    if(b.matches('.icon-button')||b.hasAttribute('data-icon-only')||(b.closest&&b.closest('[data-icon-only]')))return;
    const lab=(b.getAttribute('data-label')||b.getAttribute('aria-label')||b.getAttribute('title')||'').trim();
    if(lab)b.textContent=lab;
    else if(b.closest('[data-dy-label-fallback]'))b.textContent='OK';
  });
}
ready(()=>{ fillLabels();
  const mo=new MutationObserver(ms=>{let q=false;ms.forEach(m=>{if(m.addedNodes&&m.addedNodes.length){q=true}});if(q){clearTimeout(mo.t);mo.t=setTimeout(()=>fillLabels(),120)}});
  mo.observe(document.body,{childList:true,subtree:true});
});
})();
