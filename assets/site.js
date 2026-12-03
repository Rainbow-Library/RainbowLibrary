(() => {
  "use strict";
  const languages = ["en","fr","de","ja"];
  const params = new URLSearchParams(location.search);
  function stored(key, storage) {
    try {return window[storage].getItem(key);} catch {return null;}
  }
  function remember(key, value, storage) {
    try {window[storage].setItem(key,value);} catch { /* File previews can disable storage. */ }
  }
  const requested=params.get("lang") || stored("rl_language","localStorage") || "en";
  const lang=languages.includes(requested)?requested:"en";
  const lookup=window.RL_TRANSLATIONS || {};
  function text(key) {return lookup[key]?.[lang] || key;}
  function count(n) {
    if (lang==="de") return n+" "+(n===1?"Organisation":"Organisationen");
    if (lang==="fr") return n+" "+(n===1?"organisme":"organismes");
    if (lang==="ja") return n+" 団体";
    return n+" "+(n===1?"organization":"organizations");
  }
  window.RL={lang,text,count};
  document.documentElement.lang=lang;
  document.documentElement.classList.add("has-script");
  remember("rl_language",lang,"localStorage");

  function setArticleCopy() {
    const labels=window.RL_ARTICLE_LABELS;
    if (!labels) return;
    for (const el of document.querySelectorAll("[data-article-slug]")) {
      const value=labels[el.dataset.articleSlug]?.[lang];
      if (value) el.textContent=value[el.dataset.articleField==="summary" ? 1 : 0];
    }
    const body=document.querySelector("[data-article-body]");
    if (!body) return;
    const slug=body.dataset.articleBody;
    if (lang!=="en") {
      const translated=JSON.parse(document.getElementById("article-locales").textContent)[lang];
      if(translated) body.innerHTML=translated;
    }
    if(labels[slug]?.[lang]) {
      document.title=labels[slug][lang][0]+" · Rainbow Library";
      document.querySelector('meta[name="description"]').content=labels[slug][lang][1];
    }
  }
  function applyStaticTranslations() {
    if(lang==="en") return;
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{
      acceptNode(node) {
        return node.parentElement?.closest("script,style,noscript,.language-switcher,[data-localized-copy],[data-article-slug]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    let node;
    while(node=walker.nextNode()){
      const raw=node.nodeValue;const key=raw.trim().replace(/\s+/g," ");
      if (lookup[key]?.[lang]) node.nodeValue=raw.replace(raw.trim(),lookup[key][lang]);
    }
    for(const el of document.querySelectorAll("[aria-label],[placeholder],[title]")){
      if(el.closest(".language-switcher")) continue;
      for(const attr of ["aria-label","placeholder","title"]){
        if(el.hasAttribute(attr)) el.setAttribute(attr,text(el.getAttribute(attr)));
      }
    }
  }
  const featured=document.getElementById("featured-articles");
  const pool=document.getElementById("featured-article-pool");
  if(featured && pool){
    const cards=[...pool.content.querySelectorAll(".article-card")];
    for(let i=cards.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    featured.replaceChildren(...cards.slice(0,3).map(card=>card.cloneNode(true)));
  }
  setArticleCopy();
  applyStaticTranslations();
  for (const button of document.querySelectorAll(".language-switcher button")) {
    const active=button.dataset.lang===lang;
    button.classList.toggle("active",active);
    button.setAttribute("aria-pressed",String(active));
    button.addEventListener("click",()=>{
      const next=button.dataset.lang;
      if(!languages.includes(next)||next===lang)return;
      remember("rl_language",next,"localStorage");
      const url=new URL(location.href);url.searchParams.set("lang",next);
      location.assign(url.href);
    });
  }
  // Keep live section targets and any existing parameters when following a language preference.
  for(const link of document.querySelectorAll("a[href]")){
    const raw=link.getAttribute("href");
    if(!raw || raw[0]==="#" || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(raw)) continue;
    const m=raw.match(/^([^?#]*\.html)(?:\?([^#]*))?(#.*)?$/i);
    if(!m)continue;
    const query=new URLSearchParams(m[2]||"");
    if(lang==="en")query.delete("lang");else query.set("lang",lang);
    const str=query.toString();link.setAttribute("href",m[1]+(str?"?"+str:"")+(m[3]||""));
  }
  const menu=document.querySelector(".menu-button"),nav=document.querySelector(".site-header nav");
  function setMenu(open,returnFocus=false){
    if(!menu||!nav)return;
    menu.setAttribute("aria-expanded",String(open));
    menu.setAttribute("aria-label",text(open?"Close navigation":"Open navigation"));
    nav.classList.toggle("is-open",open);
    if(returnFocus)menu.focus();
  }
  if(menu && nav){
    menu.addEventListener("click",()=>setMenu(menu.getAttribute("aria-expanded")!=="true"));
    document.addEventListener("keydown",event=>{if(event.key==="Escape"&&menu.getAttribute("aria-expanded")==="true")setMenu(false,true);});
    document.addEventListener("click",event=>{if(!event.target.closest(".nav-wrap"))setMenu(false);});
    nav.addEventListener("click",()=>setMenu(false));
    window.matchMedia("(min-width: 1161px)").addEventListener?.("change",()=>setMenu(false));
  }
  const invite=document.querySelector(".rl-map-invite");
  if(invite){
    if(!stored("rl_map_invite_dismissed","sessionStorage")){
      invite.hidden=false;
      invite.querySelector("button").addEventListener("click",()=>{
        remember("rl_map_invite_dismissed","1","sessionStorage");
        invite.hidden=true;
      });
    }
  }
  for(const video of document.querySelectorAll("[data-art-player]")){
    const opener=video.querySelector("a.video-link");
    if(!opener||location.protocol==="file:")continue;
    opener.addEventListener("click",event=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
      const id=video.dataset.artPlayer;
      if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;
      event.preventDefault();
      const frame=document.createElement("iframe");
      frame.title=opener.getAttribute("aria-label") || "YouTube video";
      frame.src="https://www.youtube.com/embed/"+id+"?autoplay=1";
      frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen";
      frame.referrerPolicy="strict-origin-when-cross-origin";frame.allowFullscreen=true;
      video.replaceChildren(frame);frame.focus();
    });
  }
  for(const box of document.querySelectorAll("[data-article-search]")){
    const cards=[...document.querySelectorAll(".article-list .article-card")];
    const empty=document.getElementById("article-empty");
    const filter=()=>{
      const needle=box.value.normalize("NFKD").toLocaleLowerCase(lang).trim().split(/\s+/g);
      let visible=0;
      for(const item of cards){
        const words=(item.textContent+" "+item.dataset.topic).normalize("NFKD").toLocaleLowerCase(lang);
        item.hidden=!needle.every(k=>words.includes(k));
        if(!item.hidden)visible++;
      }
      if(empty)empty.hidden=visible>0;
    };
    box.addEventListener("input",filter);
  }
})();
