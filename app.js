const SYMBOL_BASE="https://svgs.scryfall.io/card-symbols/";
const COLORS=["white","blue","black","red","green","colorless"];
const COLOR_CODE={white:"W",blue:"U",black:"B",red:"R",green:"G",colorless:"C"};
const COLOR_NAME={white:"WHITE",blue:"BLUE",black:"BLACK",red:"RED",green:"GREEN",colorless:"COLORLESS"};
const COLOR_HEX={white:"#f4f1dc",blue:"#8fd3f4",black:"#c8c3bd",red:"#f06d59",green:"#70c97a",colorless:"#cfd3da"};
const PAIRS=[["white","blue"],["white","black"],["white","red"],["white","green"],["blue","black"],["blue","red"],["blue","green"],["black","red"],["black","green"],["red","green"]];
const TRIOS=[];for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)for(let k=j+1;k<5;k++)TRIOS.push([COLORS[i],COLORS[j],COLORS[k]]);
const STAPLES=["Sol Ring","Arcane Signet","Command Tower","Fellwar Stone","Chromatic Lantern","Birds of Paradise","Llanowar Elves","Elvish Mystic","Fyndhorn Elves","Talisman of Progress","Talisman of Dominance","Talisman of Impulse","Talisman of Unity","Talisman of Indulgence","Talisman of Resilience","Nature's Lore","Three Visits","Cultivate","Kodama's Reach"];
const TOKEN_TYPES=["Treasure","Rad Counter","Clue","Blood","Food"];
const DEFAULT={turn:1,upkeepReady:false,graveyard:0,identity:{white:true,blue:true,black:true,red:true,green:true,colorless:true},sources:[],tokens:[],battlefield:[],opponents:[],history:[],settings:{autoUntap:true}};
const $=id=>document.getElementById(id);const clone=o=>JSON.parse(JSON.stringify(o));
const STATE_KEYS=new Set(["turn","upkeepReady","graveyard","identity","sources","tokens","battlefield","opponents","history","settings"]);
function merge(a,b){
 if(!b||typeof b!=="object"||Array.isArray(b))return a;
 for(const k of Object.keys(b)){
  if(!STATE_KEYS.has(k) && a===DEFAULT)continue;
  if(k.startsWith("__")||k==="constructor"||k==="prototype")continue;
  if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==="object")a[k]=merge(a[k],b[k]);
  else if(Object.prototype.hasOwnProperty.call(a,k))a[k]=b[k];
 }
 return a;
}
function sanitizeState(raw){
 const base=clone(DEFAULT);
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return base;
 merge(base,raw);
 base.turn=Number.isFinite(+base.turn)&&+base.turn>=1?Math.floor(+base.turn):1;
 base.graveyard=Number.isFinite(+base.graveyard)&&+base.graveyard>=0?Math.floor(+base.graveyard):0;
 base.upkeepReady=!!base.upkeepReady;
 base.identity=Object.fromEntries(COLORS.map(c=>[c,!!base.identity?.[c]]));
 base.sources=Array.isArray(base.sources)?base.sources.filter(s=>s&&Array.isArray(s.colors)&&s.colors.every(c=>COLORS.includes(c))).map(s=>({id:String(s.id||crypto.randomUUID?.()||Date.now()),colors:[...new Set(s.colors)],tapped:!!s.tapped,label:String(s.label||"").slice(0,100)})):[];
 base.tokens=Array.isArray(base.tokens)?base.tokens.filter(t=>t&&typeof t.name==="string").map(t=>({name:t.name.slice(0,80),quantity:Math.max(0,Math.floor(+t.quantity||0))})):[];
 base.battlefield=Array.isArray(base.battlefield)?base.battlefield.filter(c=>c&&typeof c.name==="string").map(c=>({name:c.name.slice(0,120),image:safeImageUrl(c.image),tapped:!!c.tapped})):[];
 base.opponents=Array.isArray(base.opponents)?base.opponents.filter(o=>o&&typeof o.name==="string").map(o=>({name:o.name.slice(0,80),damage:Math.max(0,Math.floor(+o.damage||0))})):[];
 base.history=Array.isArray(base.history)?base.history.slice(-100).map(h=>({turn:Math.max(1,Math.floor(+h?.turn||1)),graveyard:Math.max(0,Math.floor(+h?.graveyard||0)),sources:Math.max(0,Math.floor(+h?.sources||0))})):[];
 base.settings={autoUntap:!!base.settings?.autoUntap};
 return base;
}
function load(){try{const r=localStorage.getItem("commanderSlaveV5");return r?sanitizeState(JSON.parse(r)):clone(DEFAULT)}catch{return clone(DEFAULT)}}
let state=load(),undoStack=[],redoStack=[];
function save(){localStorage.setItem("commanderSlaveV5",JSON.stringify(state))}
function snap(){return clone(state)}
function pushUndo(){undoStack.push(snap());if(undoStack.length>100)undoStack.shift();redoStack=[]}
function undo(){if(!undoStack.length)return toast("Nothing to undo");redoStack.push(snap());state=undoStack.pop();save();render();toast("Undone")}
function redo(){if(!redoStack.length)return toast("Nothing to redo");undoStack.push(snap());state=redoStack.pop();save();render();toast("Redone")}
function toast(m){const t=$("toast");t.textContent=m;t.classList.remove("hidden");clearTimeout(window.__toast);window.__toast=setTimeout(()=>t.classList.add("hidden"),1600)}
function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}
function symbol(c){const img=document.createElement("img");img.src=SYMBOL_BASE+COLOR_CODE[c]+".svg";img.alt=COLOR_NAME[c];img.addEventListener("error",()=>img.remove(),{once:true});return img}
function safeImageUrl(url){try{const u=new URL(String(url||""));if(u.protocol!=="https:")return "";if(u.hostname!=="cards.scryfall.io")return "";return u.href}catch{return ""}}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function sourceCapacity(c){return state.sources.filter(s=>!s.tapped&&s.colors.includes(c)).length}
function render(){
 $("turnNo").textContent=state.turn;$("graveyardCount").textContent=state.graveyard;
 renderMana();renderTokens();renderBattlefield();renderOpponents();save()
}
function renderMana(){
 const grid=$("manaGrid");grid.replaceChildren();
 COLORS.filter(c=>state.identity[c]).forEach(c=>{
  const d=el("div","mana-card");
  const title=el("div","mana-title",COLOR_NAME[c]);
  const spend=el("button","mana-symbol spend-symbol");spend.dataset.spend=c;spend.setAttribute("aria-label",`Use 1 ${COLOR_NAME[c]} mana`);spend.appendChild(symbol(c));
  const count=el("div","mana-count",sourceCapacity(c));
  const meta=el("div","mana-meta","AVAILABLE");
  const land=el("button","land-btn","🌱 LAND DROP +1");land.dataset.land=c;
  const special=el("div","special-row");
  const dual=el("button","special-land-btn","🔗 DUAL +");dual.dataset.dual=c;
  const tri=el("button","special-land-btn","△ TRI +");tri.dataset.tri=c;special.append(dual,tri);
  const n=state.sources.filter(s=>s.colors.includes(c)).length;const src=el("div","land-source-count",`${n} SOURCE${n===1?"":"S"}`);
  d.append(title,spend,count,meta,land,special,src);grid.appendChild(d)
 });
 grid.querySelectorAll("[data-spend]").forEach(b=>b.onclick=()=>spendColor(b.dataset.spend));
 grid.querySelectorAll("[data-land]").forEach(b=>b.onclick=()=>addLand([b.dataset.land]));
 grid.querySelectorAll("[data-dual]").forEach(b=>b.onclick=()=>openLandPicker("dual",b.dataset.dual));
 grid.querySelectorAll("[data-tri]").forEach(b=>b.onclick=()=>openLandPicker("tri",b.dataset.tri));
}
function addSource(colors,label){pushUndo();state.sources.push({id:crypto.randomUUID?.()||String(Date.now()+Math.random()),colors,tapped:false,label:label||colors.map(c=>COLOR_NAME[c]).join("/")});save();render();toast(label||"Land added")}
function addLand(colors){addSource(colors,colors.map(c=>COLOR_NAME[c]).join(" + "))}
function spendColor(c){
 const candidates=state.sources.filter(s=>!s.tapped&&s.colors.includes(c));if(!candidates.length)return toast("No "+COLOR_NAME[c]+" mana available");
 pushUndo();let source=candidates.find(s=>s.colors.length===1)||candidates[0];source.tapped=true;save();render();toast("1 "+COLOR_NAME[c]+" mana used")
}
function openLandPicker(type,anchor){
 $("landModalTitle").textContent=type==="dual"?"CHOOSE DUAL LAND COLORS":"CHOOSE TRI LAND COLORS";
 const box=$("landOptions");box.innerHTML="";
 const list=type==="dual"?PAIRS:TRIOS;
 list.filter(a=>anchor? a.includes(anchor):true).forEach(a=>{const b=document.createElement("button");b.textContent=a.map(c=>COLOR_NAME[c][0]).join(" / ");b.title=a.map(c=>COLOR_NAME[c]).join(" + ");b.onclick=()=>{addLand(a);closeModal($("landModal"))};box.appendChild(b)});
 $("landModal").classList.remove("hidden")
}
function refreshMana(){pushUndo();if(state.upkeepReady)state.history.push({turn:state.turn,graveyard:state.graveyard,sources:state.sources.length});state.sources.forEach(s=>s.tapped=false);if(state.settings.autoUntap)state.battlefield.forEach(c=>c.tapped=false);if(state.upkeepReady)state.turn++;state.upkeepReady=true;save();render();toast("Upkeep — all mana refreshed")}
function renderTokens(){
 const box=$("tokenGrid");box.replaceChildren();
 TOKEN_TYPES.forEach(name=>{const t=state.tokens.find(x=>x.name===name);const n=t?.quantity||0;const d=el("div","token-tile");const icon=el("div","token-icon");icon.innerHTML=tokenSvg(name);const title=el("div","token-name",name.toUpperCase());const num=el("div","token-number",n);const actions=el("div","token-actions");const minus=el("button","mini-btn","−");minus.dataset.tok=name;minus.dataset.d="-1";const plus=el("button","mini-btn","+");plus.dataset.tok=name;plus.dataset.d="1";actions.append(minus,plus);d.append(icon,title,num,actions);box.appendChild(d)});
 box.querySelectorAll("[data-tok]").forEach(b=>b.onclick=()=>changeToken(b.dataset.tok,+b.dataset.d))
}
function tokenSvg(name){const common='viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"';if(name==="Treasure")return `<svg ${common}><rect x="9" y="20" width="46" height="31" rx="6" fill="#8B5A2B" stroke="#E5C07B" stroke-width="3"/><path d="M12 25h40M24 20v-5h16v5" stroke="#F1D38A" stroke-width="3"/><circle cx="32" cy="35" r="6" fill="#E5C07B"/></svg>`;if(name==="Rad Counter")return `<svg ${common}><circle cx="32" cy="32" r="25" stroke="#71d56d" stroke-width="5"/><circle cx="32" cy="32" r="5" fill="#71d56d"/><path d="M32 28L19 17a18 18 0 0 1 26 0L32 28Zm4 4 16-2a18 18 0 0 1-13 22L36 32Zm-8 0-3 20A18 18 0 0 1 12 30l16 2Z" fill="#71d56d"/></svg>`;if(name==="Clue")return `<svg ${common}><circle cx="29" cy="29" r="16" stroke="#C8D0DA" stroke-width="5"/><path d="m41 41 12 12" stroke="#C8D0DA" stroke-width="6" stroke-linecap="round"/><path d="M25 22h9a6 6 0 0 1 0 12h-7v7" stroke="#C8D0DA" stroke-width="4"/></svg>`;if(name==="Blood")return `<svg ${common}><path d="M32 6C28 16 13 27 13 40a19 19 0 0 0 38 0C51 27 36 16 32 6Z" fill="#B52B36" stroke="#F06D78" stroke-width="3"/><path d="M23 43c2 6 8 9 14 7" stroke="#F7A0A8" stroke-width="3" stroke-linecap="round"/></svg>`;return `<svg ${common}><path d="M11 37c0-9 9-16 21-16s21 7 21 16c0 10-9 17-21 17S11 47 11 37Z" fill="#C58A39" stroke="#E6BD6C" stroke-width="3"/><path d="M16 34c6-4 27-5 34 1M20 42c7 3 17 3 24-1" stroke="#F3D18D" stroke-width="3" stroke-linecap="round"/></svg>`}
function changeToken(name,d){pushUndo();let t=state.tokens.find(x=>x.name===name);if(!t){if(d<0){undoStack.pop();return}t={name,quantity:0};state.tokens.push(t)}t.quantity=Math.max(0,t.quantity+d);save();render()}
function renderBattlefield(){
 const box=$("battlefieldGrid");box.replaceChildren();if(!state.battlefield.length){box.appendChild(el("div","empty-card","No permanents tracked yet."));return}
 state.battlefield.forEach((p,i)=>{const d=el("div","card-tile"+(p.tapped?" tapped":""));const img=document.createElement("img");img.src=safeImageUrl(p.image);img.alt=String(p.name||"");img.addEventListener("error",()=>{img.style.opacity=".25"},{once:true});const info=el("div","card-info");const name=el("div","card-name",p.name);const actions=el("div","card-actions");const tap=el("button",null,p.tapped?"UNTAP":"TAP");tap.dataset.tap=i;const remove=el("button",null,"×");remove.dataset.removeCard=i;actions.append(tap,remove);info.append(name,actions);d.append(img,info);box.appendChild(d)});
 box.querySelectorAll("[data-tap]").forEach(b=>b.onclick=()=>{pushUndo();state.battlefield[+b.dataset.tap].tapped=!state.battlefield[+b.dataset.tap].tapped;save();render()});box.querySelectorAll("[data-remove-card]").forEach(b=>b.onclick=()=>{pushUndo();state.battlefield.splice(+b.dataset.removeCard,1);save();render()})
}
function renderOpponents(){const box=$("commanderDamageList");box.replaceChildren();if(!state.opponents.length){box.appendChild(el("div","empty-card","No opponents tracked."));return}state.opponents.forEach((o,i)=>{const d=el("div","opponent-row");d.append(el("strong",null,o.name),el("span","damage",o.damage));const minus=el("button","mini-btn","−");minus.dataset.od=i;minus.dataset.d="-1";const plus=el("button","mini-btn","+");plus.dataset.od=i;plus.dataset.d="1";d.append(minus,plus);box.appendChild(d)});box.querySelectorAll("[data-od]").forEach(b=>b.onclick=()=>{pushUndo();const o=state.opponents[+b.dataset.od];o.damage=Math.max(0,o.damage+ +b.dataset.d);save();render();if(o.damage>=21)toast("21 commander damage")})}
async function loadCard(name){try{const r=await fetch("https://api.scryfall.com/cards/named?exact="+encodeURIComponent(name),{headers:{Accept:"application/json"}});if(!r.ok)throw 0;const c=await r.json();return{name:c.name,image:c.image_uris?.normal||c.card_faces?.[0]?.image_uris?.normal||""}}catch{return{name,image:""}}}
async function openCardModal(){const box=$("stapleGrid");box.replaceChildren();$("cardModal").classList.remove("hidden");for(const name of STAPLES){const b=el("button","staple-btn");const ph=el("div");ph.className="staple-placeholder";const label=el("span",null,name);b.append(ph,label);box.appendChild(b);loadCard(name).then(c=>{b.replaceChildren();const img=document.createElement("img");img.src=safeImageUrl(c.image);img.alt=c.name;img.addEventListener("error",()=>img.remove(),{once:true});b.append(img,el("span",null,c.name));b.onclick=()=>{pushUndo();state.battlefield.push({name:c.name,image:safeImageUrl(c.image),tapped:false});save();render();closeModal($("cardModal"))}})}}
$("customCardBtn").onclick=async()=>{const n=$("customCardName").value.trim();if(!n)return;const c=await loadCard(n);if(!c.image)return toast("Card not found / no image");pushUndo();state.battlefield.push({name:c.name,image:c.image,tapped:false});save();render();closeModal($("cardModal"))}
function openTokenModal(){$("tokenChoices").replaceChildren();TOKEN_TYPES.forEach(n=>{const b=el("button","token-choice");b.innerHTML=tokenSvg(n);b.appendChild(el("span",null,n));b.onclick=()=>{changeToken(n,1);closeModal($("tokenModal"))};$("tokenChoices").appendChild(b)});$("tokenModal").classList.remove("hidden")}
function openIdentity(){const box=$("identityChecks");box.replaceChildren();COLORS.forEach(c=>{const l=el("label","check-row");const input=document.createElement("input");input.type="checkbox";input.dataset.id=c;input.checked=!!state.identity[c];l.append(input,document.createTextNode(" "+COLOR_NAME[c]));box.appendChild(l)});$("identityModal").classList.remove("hidden")}
function saveIdentity(){document.querySelectorAll("[data-id]").forEach(x=>state.identity[x.dataset.id]=x.checked);save();render();closeModal($("identityModal"));toast("Color identity updated")}
function newGame(){if(!confirm("Nouvelle partie ?"))return;pushUndo();state=clone(DEFAULT);save();render();toast("New game")}
function openHistory(){const box=$("historyContent");box.replaceChildren();if(!state.history.length){box.appendChild(el("div","empty-card","No completed turns."))}else{state.history.slice().reverse().forEach(h=>{const row=el("div","opponent-row");row.append(el("strong",null,`Turn ${h.turn}`),el("span",null,`${h.sources} sources`),el("span",null,`Graveyard ${h.graveyard}`));box.appendChild(row)})}$("historyModal").classList.remove("hidden")}
function closeModal(m){m.classList.add("hidden")}
$("customTokenBtn").onclick=()=>{const n=$("customTokenName").value.trim();if(!n)return;const safe=n.slice(0,80);pushUndo();let t=state.tokens.find(x=>x.name===safe);if(!t)state.tokens.push({name:safe,quantity:1});else t.quantity++;save();render();$("customTokenName").value="";closeModal($("tokenModal"))}
function bind(){
 $("upkeepBtn").onclick=refreshMana;$("undoBtn").onclick=undo;$("redoBtn").onclick=redo;$("historyBtn").onclick=openHistory;$("colorIdentityBtn").onclick=openIdentity;$("addTokenBtn").onclick=openTokenModal;$("addBattlefieldBtn").onclick=openCardModal;$("addOpponentBtn").onclick=()=>$("opponentModal").classList.remove("hidden");$("newGameBtn").onclick=newGame;$("settingsBtn").onclick=()=>$("settingsModal").classList.remove("hidden");$("autoUntap").checked=state.settings.autoUntap;$("autoUntap").onchange=e=>{state.settings.autoUntap=e.target.checked;save()};
 $("gravePlus").onclick=()=>{pushUndo();state.graveyard++;save();render()};$("graveMinus").onclick=()=>{if(!state.graveyard)return;pushUndo();state.graveyard--;save();render()};$("graveReset").onclick=()=>{pushUndo();state.graveyard=0;save();render()};
 $("saveIdentityBtn").onclick=saveIdentity;$("clearSavedBtn").onclick=()=>{localStorage.removeItem("commanderSlaveV5");location.reload()};
 document.querySelectorAll(".close-btn").forEach(b=>b.onclick=()=>closeModal(b.closest(".modal")));
 document.querySelectorAll("[data-scroll]").forEach(b=>b.onclick=()=>document.getElementById(b.dataset.scroll).scrollIntoView({behavior:"smooth",block:"start"}));
 $("opponentForm").onsubmit=e=>{e.preventDefault();const n=$("opponentName").value.trim();if(!n)return;pushUndo();state.opponents.push({name:n,damage:0});save();render();e.target.reset();closeModal($("opponentModal"))}
}
bind();render();
