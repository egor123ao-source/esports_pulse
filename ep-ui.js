/* EP UI v3 shared (all pages) */
if(!window.__epUI3){window.__epUI3=1;
(function(){
 try{
  if(!document.getElementById("ep-bg")){var b=document.createElement("div");b.id="ep-bg";b.className="ep-bg";document.body.appendChild(b);}
  /* scrolled outline */
  var onS=function(){document.documentElement.classList.toggle("ep-scrolled",window.scrollY>8);};
  window.addEventListener("scroll",onS,{passive:true});onS();
  /* empty interactive-button safety net */
  var fixLabels=function(){
    document.querySelectorAll("a,button").forEach(function(el){
      if(el.offsetParent===null)return;
      if(el.querySelector("svg,img,canvas"))return;
      if((el.textContent||"").trim())return;
      var lab=el.getAttribute("data-label")||el.getAttribute("title")||el.getAttribute("aria-label");
      if(lab){lab=lab.trim();if(lab&&!el.closest(".ep-drawer")&&el.id!=="tg"&&el.id!=="menu-toggle"){var s=document.createElement("span");s.textContent=lab;el.appendChild(s);}}
    });
  };
  fixLabels();setTimeout(fixLabels,900);
  /* FAQ smooth animation (owns the toggle; blocks old handlers via capture) */
  var openFaq=function(ans,trigger){
    if(ans.dataset.epState==="open")return;
    ans.dataset.epState="open";trigger.setAttribute("aria-expanded","true");
    var det=ans.closest("details");if(det)det.open=true;
    var d=ans.style.display;ans.style.display="block";
    var h=ans.scrollHeight;ans.classList.add("ep-collapsing");
    var a1=ans.animate([{height:"0px",opacity:0},{height:h+"px",opacity:1}],{duration:380,easing:"cubic-bezier(.25,1,.35,1)"});
    a1.onfinish=function(){ans.style.height="";ans.classList.remove("ep-collapsing");};
  };
  var closeFaq=function(ans,trigger){
    if(ans.dataset.epState!=="open")return;
    ans.dataset.epState="";trigger.setAttribute("aria-expanded","false");
    var h=ans.scrollHeight;ans.classList.add("ep-collapsing");
    var a1=ans.animate([{height:h+"px",opacity:1},{height:"0px",opacity:0}],{duration:320,easing:"cubic-bezier(.4,0,.2,1)"});
    a1.onfinish=function(){ans.style.display="none";ans.classList.remove("ep-collapsing");var det=ans.closest("details");if(det)det.open=false;};
  };
  document.querySelectorAll(".faq-section").forEach(function(sec){
    var answers=sec.querySelectorAll('[class*="faq-a"],[class*="faq-ans"],[class*="faq-body"],[class*="faq-content"],[class*="faq-panel"],[class*="answer"]');
    answers.forEach(function(ans){
      if(ans.dataset.epBound)return;ans.dataset.epBound="1";
      if(!ans.dataset.epState)ans.dataset.epState=ans.offsetParent?"open":"";
      if(!ans.dataset.epState)ans.style.display=ans.dataset.epState==="open"?"":"none";
      var trig=ans.parentElement&&ans.parentElement.querySelector("button,summary,[class*='faq-q'],[class*='question'],[role='button'],h3,h4")||ans.previousElementSibling;
      if(!trig)return;
      trig.addEventListener("click",function(e){
        e.preventDefault();e.stopImmediatePropagation();
        if(ans.dataset.epState==="open")closeFaq(ans,trig);else openFaq(ans,trig);
      },true);
    });
  });
  /* mobile drawer: menu + account + theme/settings from the left */
  var drawer=document.createElement("aside");drawer.id="epDrawer";drawer.className="ep-drawer";drawer.setAttribute("aria-hidden","true");drawer.setAttribute("aria-label","Меню");
  drawer.innerHTML='<div class="ep-drawer-head"><strong>Esports Pulse</strong><button type="button" class="ep-drawer-close" aria-label="Закрыть меню">&times;</button></div><nav class="ep-drawer-nav"></nav>';
  var scrim=document.createElement("div");scrim.className="ep-scrim";scrim.setAttribute("aria-hidden","true");
  document.body.appendChild(drawer);document.body.appendChild(scrim);
  var navBox=drawer.querySelector(".ep-drawer-nav");
  var mainNav=document.getElementById("main-nav");
  if(mainNav){
    var links=mainNav.querySelectorAll("a");
    if(links.length){links.forEach(function(a){var c=a.cloneNode(true);c.addEventListener("click",function(){closeDrawer();});navBox.appendChild(c);});}
    else navBox.innerHTML=mainNav.innerHTML;
  }
  var sep=document.createElement("div");sep.className="ep-sep";navBox.appendChild(sep);
  var accBtn=document.getElementById("account-button");
  if(accBtn){var ab=document.createElement("button");ab.type="button";ab.className="ep-accent";ab.textContent=(accBtn.textContent||"Личный кабинет").trim()||"Личный кабинет";
    ab.addEventListener("click",function(){closeDrawer();setTimeout(function(){accBtn.click();},60);});navBox.appendChild(ab);}
  var tg=document.getElementById("tg");
  if(tg){var tb=document.createElement("button");tb.type="button";tb.textContent=(tg.getAttribute("title")||tg.getAttribute("aria-label")||"Сменить тему");
    tb.addEventListener("click",function(){tg.click();});navBox.appendChild(tb);}
  var openDrawer=function(){drawer.classList.add("open");scrim.classList.add("show");drawer.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";};
  var closeDrawer=function(){if(!drawer.classList.contains("open"))return;drawer.classList.remove("open");scrim.classList.remove("show");drawer.setAttribute("aria-hidden","true");document.body.style.overflow="";};
  window.epCloseDrawer=closeDrawer;
  var mt=document.getElementById("menu-toggle");
  if(mt)mt.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();openDrawer();},true);
  drawer.querySelector(".ep-drawer-close").addEventListener("click",closeDrawer);
  scrim.addEventListener("click",closeDrawer);
  document.addEventListener("keydown",function(e){if(e.key==="Escape")closeDrawer();});
 }catch(err){console.warn("EP-DRAWER-V3",err);}
})();
}
