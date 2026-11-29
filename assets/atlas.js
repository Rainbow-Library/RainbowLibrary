(function () {
"use strict";

// All assets and directory records are embedded, so the atlas also works from a local file.
const byId = (id) => document.getElementById(id);
const tr = (value) => window.RL?.text(value) || value;
const svgNS = "http://www.w3.org/2000/svg";
const countries = window.RL_GEOGRAPHY.countries;
const organizations = window.RL_ORGANIZATIONS;
const settings = window.RL_FUNDRAISER;
const regionClass = { "Africa":"af", "Asia":"as", "Europe":"eu", "North America":"na", "South America":"sa", "Oceania":"oc" };
const alphabetic = new Intl.Collator("en", { sensitivity: "base" });
const organizationCount = n => window.RL?.count(n) || n + (n===1 ? " organization" : " organizations");

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function icon(name) {
  const el = document.createElementNS(svgNS, "svg");
  el.setAttribute("class", "atlas-icon");
  el.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(svgNS, "use");
  use.setAttribute("href", "#" + name);
  el.append(use);
  return el;
}

function webUrl(value, allowRelative = false) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = allowRelative ? new URL(value, document.baseURI) : new URL(value);
    const localFeed = allowRelative && location.protocol === "http:" && url.origin === location.origin;
    if ((url.protocol === "https:" || localFeed) && !url.username && !url.password) return url.href;
  } catch { /* An unset or malformed address has no link. */ }
  return null;
}

function externalLink(url, label, className) {
  const link = element("a", className, label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

const byCountry = new Map();
for (const org of organizations) {
  if (!countries[org.country] || !webUrl(org.url)) continue;
  if (!byCountry.has(org.country)) byCountry.set(org.country, []);
  byCountry.get(org.country).push(org);
}
for (const list of byCountry.values()) list.sort((a, b) => alphabetic.compare(a.name, b.name));
const directory = [...byCountry.values()].flat().sort((a,b) => alphabetic.compare(a.name, b.name));
if (byId("org-total")) {
  byId("org-total").textContent = directory.length;
  byId("country-total").textContent = byCountry.size;
}

function orgCard(org, showLocation) {
  const country = countries[org.country];
  const card = element("article", "org-card " + regionClass[country.region]);
  if (showLocation) card.append(element("span", "country-chip", countryName(org.country)));
  card.append(element("h3", "", org.name), element("p", "", org.description));
  card.querySelector("p").lang = "en";
  const bottom = element("div", "org-foot");
  for (const focus of [org.focus, org.alsoFocus].filter(Boolean)) {
    const focused = focus === "Trans";
    bottom.append(element("span", "focus-chip" + (focused ? "" : " broad"), focused ? tr("Trans-focused") : "LGBTQ+"));
  }
  const link = externalLink(org.url, "", "giving-link");
  link.append(icon("heart"), document.createTextNode(tr(org.linkLabel || "Giving page")));
  link.setAttribute("aria-label", "Visit the giving page for " + org.name + " (opens in a new tab)");
  bottom.append(link);
  card.append(bottom);
  return card;
}

// Dialogs use native focus trapping, an Escape key, and a return target for map taps.
const dialogOrigins = new WeakMap();
function showDialog(dialog, returnTo) {
  dialogOrigins.set(dialog, returnTo || document.activeElement);
  if (!dialog.open) dialog.showModal();
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    const origin = dialogOrigins.get(dialog);
    if (origin && origin.isConnected && typeof origin.focus === "function") origin.focus({ preventScroll: true });
  });
}
// Only fixed, bundled cartographic artwork is inserted as SVG markup here.
byId("map-markers").insertAdjacentHTML("beforebegin",window.RL_GEOGRAPHY.drawing);
const svg = byId("world-svg");
const stage = byId("map-stage");
const tooltip = byId("map-tooltip");
const picker = byId("country-picker");
const layers = new Map();
for (const shape of svg.querySelectorAll(".land")) {
  const code = shape.dataset.code;
  if (!layers.has(code)) layers.set(code, []);
  layers.get(code).push(shape);
  shape.classList.toggle("has-listing", byCountry.has(code));
}
const markers = [];
function circle(radius, className) {
  const circleNode = document.createElementNS(svgNS, "circle");
  circleNode.setAttribute("r", radius);
  circleNode.setAttribute("class", className);
  return circleNode;
}
const mapLanguage = document.documentElement.lang || "en";
const regionNames = mapLanguage !== "en" && typeof Intl.DisplayNames === "function"
  ? new Intl.DisplayNames([mapLanguage],{type:"region"}) : null;
const countryName = code => regionNames?.of(code) || countries[code].name;
const localSort = new Intl.Collator(mapLanguage,{sensitivity:"base"});
const countryEntries = Object.entries(countries).sort((a,b) => localSort.compare(countryName(a[0]),countryName(b[0])));
const stockedGroup = document.createElement("optgroup");
stockedGroup.label = tr("With organizations");
const emptyGroup = document.createElement("optgroup");
emptyGroup.label = tr("Other countries and territories");
for (const [code, country] of countryEntries) {
  const count = byCountry.get(code)?.length || 0;
  const opt = new Option(countryName(code) + (count ? " (" + count + ")" : ""), code);
  (count ? stockedGroup : emptyGroup).append(opt);
  if (!count) continue;
  const marker = document.createElementNS(svgNS, "g");
  marker.dataset.code = code;
  marker.setAttribute("class", "map-marker");
  marker.setAttribute("aria-hidden","true");
  marker.append(circle(6.4,"marker-hit"), circle(4.9,"marker-halo"), circle(2.55,"marker-core"));
  const [x,y] = country.point;
  marker.setAttribute("transform", "translate(" + x + " " + y + ")");
  markers.push({ marker, x, y });
  if (!layers.has(code)) layers.set(code, []);
  layers.get(code).push(marker);
  byId("map-markers").append(marker);
}
picker.append(stockedGroup, emptyGroup);

let activeCountry = "";
function highlightCountry(code) {
  if (code === activeCountry) return;
  for (const el of layers.get(activeCountry) || []) el.classList.remove("active");
  activeCountry = code;
  for (const el of layers.get(code) || []) el.classList.add("active");
}
function clearHover() {
  tooltip.hidden = true;
  tooltip.removeAttribute("data-code");
  highlightCountry("");
}
function setTooltip(code, clientX, clientY) {
  if (!countries[code]) { clearHover(); return; }
  highlightCountry(code);
  if (tooltip.dataset.code !== code) {
    tooltip.replaceChildren(element("strong", "", countryName(code)));
    const orgs = byCountry.get(code) || [];
    if (orgs.length) {
      const list = element("ul");
      for (const org of orgs.slice(0,4)) list.append(element("li","",org.name));
      if (orgs.length > 4) list.append(element("li","","+" + (orgs.length - 4) + " more"));
      tooltip.append(list);
    } else tooltip.append(element("span", "", tr("No listing yet")));
    tooltip.dataset.code = code;
  }
  tooltip.hidden = false;
  const rect = stage.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const width = tooltip.offsetWidth, height = tooltip.offsetHeight;
  const left = x + 16 + width <= rect.width ? x + 16 : x - width - 14;
  const top = y + 16 + height <= rect.height ? y + 16 : y - height - 12;
  tooltip.style.left = Math.max(4, Math.min(rect.width-width-4, left)) + "px";
  tooltip.style.top = Math.max(4, Math.min(rect.height-height-4, top)) + "px";
}

function showCountry(code) {
  const country = countries[code];
  if (!country) return;
  clearHover();
  highlightCountry(code);
  picker.value = code;
  byId("country-title").textContent = countryName(code);
  const orgs = byCountry.get(code) || [];
  byId("country-count").textContent = orgs.length ? organizationCount(orgs.length) : tr("This edition has no listing here yet.");
  const content = byId("country-content");
  content.replaceChildren();
  if (orgs.length) {
    content.append(...orgs.map(org => orgCard(org,false)));
  } else {
    const copy = element("p", "empty-country", tr("ILGA World’s regional networks can help you discover groups working in this part of the world."));
    copy.append(element("br"), externalLink("https://ilga.org/members-and-regions/", tr("Explore regional networks")));
    content.append(copy);
  }
  showDialog(byId("country-dialog"), picker);
  byId("country-title").focus({preventScroll:true});
}
picker.addEventListener("change", () => showCountry(picker.value));
byId("country-dialog").addEventListener("close", () => {
  picker.value = "";
  clearHover();
});

const full = { width: 1000, height: 452 };
const zoomLevels = [1,1.6,2.5,4,6.4,10];
let zoom = 1, left = 0, topEdge = 0;
let drag = null, suppressClickUntil = 0;
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function updateView(announce = false) {
  const w = full.width / zoom, h = full.height / zoom;
  left = clamp(left,0, full.width-w);
  topEdge = clamp(topEdge,0,full.height-h);
  svg.setAttribute("viewBox", [left,topEdge,w,h].join(" "));
  svg.classList.toggle("zoomed", zoom > 1);
  byId("zoom-in").disabled = zoom >= zoomLevels.at(-1);
  byId("zoom-out").disabled = zoom <= 1;
  for (const {marker,x,y} of markers) marker.setAttribute("transform", "translate(" + x + " " + y + ") scale(" + (1/zoom) + ")");
  if (announce) byId("zoom-status").textContent = "Map zoom " + Math.round(zoom*100) + " percent.";
}
function moveZoom(step) {
  clearHover();
  const next = step > 0 ? zoomLevels.find(level => level > zoom) : [...zoomLevels].reverse().find(level => level < zoom);
  if (next === undefined) return;
  left += (full.width/zoom - full.width/next)/2;
  topEdge += (full.height/zoom - full.height/next)/2;
  zoom = next;
  updateView(true);
}
// Keep the country under the cursor or pinch midpoint in place as the view changes.
function zoomAt(requested, from, to = from) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return;
  const next = clamp(requested,1,zoomLevels.at(-1));
  // The screen transform already includes the current viewBox origin.
  const anchorX = (from.x-matrix.e)/matrix.a;
  const anchorY = (from.y-matrix.f)/matrix.d;
  const targetX = (to.x-matrix.e)/matrix.a;
  const targetY = (to.y-matrix.f)/matrix.d;
  const factor = zoom/next;
  left = anchorX - (targetX-left)*factor;
  topEdge = anchorY - (targetY-topEdge)*factor;
  zoom = next;
  clearHover();
  updateView();
}
svg.addEventListener("wheel", event => {
  if (!event.deltaY) return;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? svg.clientHeight : 1;
  const next = clamp(zoom*Math.exp(-clamp(event.deltaY*unit,-600,600)/500),1,zoomLevels.at(-1));
  if (next === zoom) return;
  event.preventDefault();
  zoomAt(next,{x:event.clientX,y:event.clientY});
}, {passive:false});
const touches = new Map();
let pinchGesture = false;
function touchPair() {
  const [a,b] = touches.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
}
function resetMap() {
  zoom = 1; left = 0; topEdge = 0;
  clearHover(); updateView(true);
}
byId("zoom-in").addEventListener("click", () => moveZoom(1));
byId("zoom-out").addEventListener("click", () => moveZoom(-1));
byId("map-reset").addEventListener("click", resetMap);
svg.addEventListener("keydown", (event) => {
  const step = 55 / zoom;
  switch(event.key) {
    case "+": case "=": moveZoom(1); break;
    case "-": moveZoom(-1); break;
    case "Home": resetMap(); break;
    case "Escape": clearHover(); break;
    case "ArrowLeft": left -= step; updateView(); break;
    case "ArrowRight": left += step; updateView(); break;
    case "ArrowUp": topEdge -= step; updateView(); break;
    case "ArrowDown": topEdge += step; updateView(); break;
    default: return;
  }
  event.preventDefault();
});
svg.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") {
    touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (touches.size >= 2) {
      pinchGesture = true;
      drag = null;
      svg.classList.remove("dragging");
      clearHover();
      for (const id of touches.keys()) svg.setPointerCapture(id);
      return;
    }
  }
  if (zoom === 1 || !event.isPrimary || event.button !== 0) return;
  drag = { id:event.pointerId, x:event.clientX, y:event.clientY, left, top:topEdge, started:false };
});
svg.addEventListener("pointermove", (event) => {
  if (touches.has(event.pointerId)) {
    const before = touches.size === 2 ? touchPair() : null;
    touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pinchGesture) {
      if (before && before.distance > 0) {
        const after = touchPair();
        zoomAt(zoom*after.distance/before.distance,before,after);
      }
      return;
    }
  }
  if (drag && drag.id === event.pointerId) {
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.hypot(dx,dy) >= 5 && !drag.started) {
      drag.started = true;
      svg.setPointerCapture(event.pointerId);
      svg.classList.add("dragging");
      clearHover();
    }
    if (drag.started) {
      const scale = svg.getScreenCTM().a;
      left = drag.left - dx/scale;
      topEdge = drag.top - dy/scale;
      updateView();
    }
    return;
  }
  if (event.pointerType !== "touch") setTooltip(event.target.closest("[data-code]")?.dataset.code,event.clientX,event.clientY);
});
function stopDrag(event) {
  if (touches.delete(event.pointerId) && pinchGesture) {
    if (touches.size === 0) pinchGesture = false;
    suppressClickUntil = performance.now()+320;
  }
  if (!drag || drag.id !== event.pointerId) return;
  if (drag.started) suppressClickUntil = performance.now() + 320;
  drag = null;
  svg.classList.remove("dragging");
  if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
}
window.addEventListener("pointerup", stopDrag);
window.addEventListener("pointercancel", stopDrag);
window.addEventListener("blur", () => { touches.clear(); pinchGesture = false; drag = null; svg.classList.remove("dragging"); clearHover(); });
svg.addEventListener("pointerleave", () => { if (!drag?.started) clearHover(); });
svg.addEventListener("click", event => {
  if (pinchGesture || performance.now() < suppressClickUntil) return;
  const code = event.target.closest("[data-code]")?.dataset.code;
  if (code) showCountry(code);
  else clearHover();
});
document.addEventListener("keydown", event => { if (event.key==="Escape" && !tooltip.hidden) clearHover(); });

// Use browser fullscreen when available, including on the embedded home and community maps.
const mapPanel = byId("world-map");
const expandButton = byId("map-fullscreen");
let fallbackFull = false;
let fullscreenBusy = false;
let focusChanges = [];
function nativeFullElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}
function setMapFocusMode(active) {
  if (active === fallbackFull) return;
  fallbackFull = active;
  mapPanel.classList.toggle("viewport-fullscreen",active);
  if (active) {
    for (let node=mapPanel; node && node!==document.body; node=node.parentElement) {
      for (const sibling of node.parentElement?.children || []) {
        if (sibling !== node && !sibling.inert) {
          sibling.inert = true;
          focusChanges.push(sibling);
        }
      }
    }
    expandButton.focus({preventScroll:true});
  } else {
    for (const sibling of focusChanges) sibling.inert = false;
    focusChanges = [];
  }
}
function syncFullscreen() {
  const on = nativeFullElement()===mapPanel || fallbackFull;
  const label = tr(on ? "Exit fullscreen" : "Enter fullscreen");
  expandButton.setAttribute("aria-pressed",String(on));
  expandButton.title = label;
  expandButton.setAttribute("aria-label",label);
  expandButton.querySelector("use").setAttribute("href", on ? "#collapse" : "#expand");
  document.documentElement.classList.toggle("map-expanded",on);
  clearHover();
}
expandButton.addEventListener("click", async () => {
  if (fullscreenBusy) return;
  fullscreenBusy = true;
  try {
    if (fallbackFull) {
      setMapFocusMode(false);
    } else if (nativeFullElement() === mapPanel) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) await exit.call(document);
    } else {
      const enter = mapPanel.requestFullscreen || mapPanel.webkitRequestFullscreen;
      if (!enter) setMapFocusMode(true);
      else {
        try { await enter.call(mapPanel); }
        catch { setMapFocusMode(true); }
      }
    }
  } finally {
    fullscreenBusy = false;
    syncFullscreen();
    if (!fallbackFull && !nativeFullElement()) expandButton.focus({preventScroll:true});
  }
});
document.addEventListener("fullscreenchange",syncFullscreen);
document.addEventListener("webkitfullscreenchange",syncFullscreen);
document.addEventListener("keydown",event => {
  if (!fallbackFull || mapPanel.querySelector("dialog[open]")) return;
  if (event.key === "Escape") {
    event.preventDefault();
    setMapFocusMode(false);
    syncFullscreen();
    expandButton.focus({preventScroll:true});
  } else if (event.key === "Tab") {
    const items=[...mapPanel.querySelectorAll('button:not(:disabled),select,svg[tabindex="0"],a[href]')].filter(n=>n.getClientRects().length);
    if (items.length && event.shiftKey && document.activeElement===items[0]) {event.preventDefault();items.at(-1).focus();}
    else if (items.length && !event.shiftKey && document.activeElement===items.at(-1)) {event.preventDefault();items[0].focus();}
  }
});
window.addEventListener("pagehide",()=>{setMapFocusMode(false);syncFullscreen();});

const search = byId("search"), regionFilter = byId("region-filter"), focusFilter = byId("focus-filter");
if (search && regionFilter && focusFilter) {
for (const region of Object.keys(regionClass)) regionFilter.add(new Option(tr(region),region));
function fold(str) { return str.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’‘]/g,"'").trim(); }
const searchable = new Map(directory.map(org => {
  const c = countries[org.country];
  return [org,fold([org.name,org.description,c.name,countryName(org.country),org.country,c.region,org.focus === "Trans" ? "trans transgender focused" : "LGBTQ+",c.name === "United Kingdom" ? "UK Britain" : "",c.name === "United States" ? "USA America" : "",c.name === "New Zealand" ? "Aotearoa" : ""].join(" "))];
}));
let pageSize = 6, filtered = [];
function renderDirectory(announce = false, focusIndex = -1) {
  const words = fold(search.value).split(/\s+/).filter(Boolean);
  filtered = directory.filter(org =>
    (!regionFilter.value || countries[org.country].region === regionFilter.value)
    && (!focusFilter.value || org.focus === focusFilter.value || org.alsoFocus === focusFilter.value)
    && words.every(word => searchable.get(org).includes(word))
  );
  const visible = filtered.slice(0,pageSize);
  const cards = visible.map(org => orgCard(org,true));
  byId("directory-list").replaceChildren(...cards);
  byId("directory-count").textContent = visible.length + " / " + organizationCount(filtered.length);
  byId("empty-results").hidden = filtered.length !== 0;
  byId("load-more").hidden = pageSize >= filtered.length;
  if (announce) byId("result-notice").textContent = byId("directory-count").textContent;
  if (cards[focusIndex]) {
    const heading = cards[focusIndex].querySelector("h3");
    heading.tabIndex = -1;
    heading.focus();
  }
}
function updateFilters() { pageSize = 6; renderDirectory(true); }
search.addEventListener("input", updateFilters);
regionFilter.addEventListener("change", updateFilters);
focusFilter.addEventListener("change", updateFilters);
byId("clear-filters").addEventListener("click", () => {
  search.value = ""; regionFilter.value = ""; focusFilter.value = ""; updateFilters(); search.focus();
});
byId("load-more").addEventListener("click", () => {
  const firstNew = Math.min(pageSize,filtered.length);
  pageSize += 12;
  renderDirectory(true, firstNew);
});
renderDirectory();

}

const feedConfigured = typeof settings.feedUrl === "string" && settings.feedUrl.trim().length > 0;
if (byId("recent-activity")) {
const channel = webUrl(settings.channelUrl);
byId("channel-link").hidden = !channel;
if (channel) {
  byId("channel-link").href = channel;
  byId("channel-link").target = "_blank";
  byId("channel-link").rel = "noopener noreferrer";
  byId("channel-link").hidden = false;
}
const dateFormat = new Intl.DateTimeFormat("en-GB", {day:"numeric",month:"short",timeZone:"UTC"});
const giftColors = ["pink","cream","mint","lilac"];
let listedGifts = [], loadingFeed = false;
function money(item) {
  const fmt = new Intl.NumberFormat("en-US",{style:"currency",currency:item.currency,currencyDisplay:"narrowSymbol"});
  const decimals = fmt.resolvedOptions().maximumFractionDigits;
  const value = item.amountMinor / (10 ** decimals);
  return new Intl.NumberFormat("en-US",{style:"currency",currency:item.currency,currencyDisplay:"narrowSymbol", minimumFractionDigits: value % 1 ? decimals : 0, maximumFractionDigits:decimals}).format(value);
}
function giftRow(item,index,fullDate=false) {
  const row = element("li","gift");
  const avatar = element("span","gift-avatar " + giftColors[index % giftColors.length]);
  avatar.setAttribute("aria-hidden","true");
  avatar.append(icon(item.publicName ? (index % 2 ? "flower" : "heart") : "user"));
  const who = element("div","gift-who");
  const date = new Date(item.paidAt);
  let dateLabel = dateFormat.format(date);
  if (fullDate) {
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(item.paidAt);
    const options = {dateStyle:"medium", timeZone:"UTC"};
    if (!dateOnly) options.timeStyle = "short";
    dateLabel = date.toLocaleString(document.documentElement.lang || "en",options) + (dateOnly ? "" : " UTC");
  }
  const sub = element("small","",item.provider + " · ");
  const time = element("time","",dateLabel); time.dateTime = item.paidAt;
  sub.append(time);
  who.append(element("strong","",item.publicName || tr("Anonymous")),sub);
  const amount = element("div","gift-value",money(item));
  amount.append(element("small","",item.currency));
  row.append(avatar,who,amount);
  return row;
}
function renderGifts(items) {
  listedGifts = items;
  byId("recent-gifts").replaceChildren(...items.slice(0,3).map((item,i)=>giftRow(item,i)));
  byId("all-gifts").replaceChildren(...items.map((item,i)=>giftRow(item,i,true)));
  byId("activity-open").hidden = items.length===0;
}
function feedState(note, retry = false) {
  const state = byId("feed-state");
  state.replaceChildren();
  state.hidden = !note;
  if (note) state.append(element("p","",tr(note)));
  if (retry) {
    const button = element("button","atlas-sub-button",tr("Try again"));
    button.addEventListener("click",loadFeed);
    state.append(button);
  }
}
function publicGifts(payload) {
  if (!payload || !Array.isArray(payload.donations)) throw new Error("Invalid public feed");
  const accepted = [];
  for (const gift of payload.donations) {
    if (!gift || typeof gift!=="object" || gift.public !== true || gift.status !== "paid") continue;
    if (typeof gift.id!=="string" || !gift.id.trim() || typeof gift.paidAt!=="string" || !Number.isFinite(Date.parse(gift.paidAt))) continue;
    if (!Number.isSafeInteger(gift.amountMinor) || gift.amountMinor <= 0 || !/^[A-Z]{3}$/.test(gift.currency) || typeof gift.provider!=="string" || !gift.provider.trim()) continue;
    accepted.push({ id:gift.id, paidAt:gift.paidAt, amountMinor:gift.amountMinor, currency:gift.currency, provider:gift.provider.trim().slice(0,45),
      publicName:typeof gift.publicName==="string" ? gift.publicName.trim().slice(0,55) : "" });
  }
  accepted.sort((a,b)=>Date.parse(b.paidAt)-Date.parse(a.paidAt));
  const seen = new Set();
  return accepted.filter(gift => {
    if (seen.has(gift.id)) return false;
    seen.add(gift.id);
    return true;
  }).slice(0,100);
}
async function loadFeed() {
  if (loadingFeed || !feedConfigured) return;
  loadingFeed = true;
  if (!listedGifts.length) {
    renderGifts([]);
    feedState("Checking the fundraiser’s public feed…");
  }
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),12000);
  try {
    const url = webUrl(settings.feedUrl,true);
    if (!url) throw new Error("Missing feed address");
    const response = await fetch(url,{headers:{Accept:"application/json"},cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal});
    if (!response.ok) throw new Error("Feed unavailable");
    const items = publicGifts(await response.json());
    renderGifts(items);
    feedState(items.length ? "" : "No public donations have been posted yet.");
  } catch {
    renderGifts([]);
    feedState("The fundraiser’s activity feed could not be loaded.",true);
  } finally {
    clearTimeout(timeout);
    loadingFeed = false;
  }
}
byId("activity-open").addEventListener("click", () => showDialog(byId("activity-dialog"),byId("activity-open")));
if (location.protocol === "file:" && settings.feedUrl === "data/donations.json") {
  renderGifts([]);
  feedState("Open the hosted site to load recent donations.");
} else if (feedConfigured) {
  loadFeed();
  setInterval(() => { if (!document.hidden) loadFeed(); },60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadFeed(); });
} else {
  renderGifts([]);
  feedState("A public donation feed hasn’t been connected yet.");
}
}

})();
