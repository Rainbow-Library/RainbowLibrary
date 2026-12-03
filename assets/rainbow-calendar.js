(() => {
  'use strict';
  const root = document.getElementById('calendar-events');
  if (!root) return;
  const status = document.getElementById('calendar-status');
  const source = 'https://raw.githubusercontent.com/4k1m80/4k1m80.github.io/main/vrc/pages/Page_1.rlml';
  const locale = ({en:'en-GB',de:'de-DE',fr:'fr-FR',ja:'ja-JP'})[document.documentElement.lang] || 'en-GB';
  const format = (date, options) => new Intl.DateTimeFormat(locale,options).format(date);
  const dateLabel = d => format(d,{day:'2-digit',month:'2-digit',year:'2-digit'});
  const timeLabel = d => format(d,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const el = (tag, cls, text) => {const node=document.createElement(tag); if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  function parse(text) {
    const page=text.match(/<SysPage\s*=\s*["']RAINBOW CALENDAR["']\s*>([\s\S]*?)<\/SysPage>/i);
    if(!page)throw Error('Calendar section missing');
    const events=[];
    for(const line of page[1].split(/\r?\n/)) {
      const m=line.match(/<t:(\d+):D>([\s\S]*?)<t:(\d+):t>([\s\S]*)/i);
      if(!m)continue;
      const strip=s=>s.replace(/<[^>]*>/g,'').trim();
      const name=strip(m[2]); const details=strip(m[4]).match(/^(.*?)\s*Room:\s*(.+)$/i);
      if(!name||!details)continue;
      const date=new Date(Number(m[3])*1000); if(!Number.isFinite(date.getTime()))continue;
      const color=line.match(/<color\s*=\s*(#[0-9a-f]{6})>/i)?.[1]||'#fff29c';
      events.push({date,name,color,duration:details[1].trim(),room:details[2].trim()});
    }
    if(!events.length && /<t:/i.test(page[1]))throw Error('Unrecognized calendar format');
    return events.sort((a,b)=>a.date-b.date);
  }
  function render(events) {
    root.replaceChildren();let last='',day;
    for(const event of events){
      const key=event.date.toDateString();
      if(key!==last){day=el('section','calendar-day');day.append(el('h3','calendar-weekday',format(event.date,{weekday:'long'})));root.append(day);last=key;}
      const row=el('div','calendar-event');row.style.setProperty('--event-color',event.color);
      const date=el('time','calendar-event-date',dateLabel(event.date));date.dateTime=event.date.toISOString();
      const name=el('span','calendar-event-name',event.name);
      const time=el('time','calendar-event-time',timeLabel(event.date));time.dateTime=event.date.toISOString();
      row.append(date,name,time,el('span','calendar-duration',event.duration),el('span','calendar-room','Room: '+event.room));day.append(row);
    }
    if(!events.length)root.append(el('p','','No events are listed in the current calendar.'));
  }
  document.getElementById('calendar-zone').textContent=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
  let busy=false; const cacheKey='rl-calendar-feed-v1';
  async function load(){if(busy)return;busy=true;if(!root.children.length)status.textContent='Loading the current Rainbow Calendar…';
    try {const response=await fetch(source,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('HTTP '+response.status);const raw=await response.text();const events=parse(raw);render(events);status.textContent='';try{localStorage.setItem(cacheKey,JSON.stringify({raw,at:Date.now()}));}catch{}}
    catch(error){try{const cached=JSON.parse(localStorage.getItem(cacheKey));if(!cached)throw error;render(parse(cached.raw));status.textContent='Offline copy · last fetched '+new Date(cached.at).toLocaleString(locale)+' · may be out of date';}catch{status.textContent='The live calendar is currently unavailable. Please check back later.';}}
    finally{busy=false;}}
  load();setInterval(load,300000);
})();
