window.__bcLoaded=true;window.BC_VER="5";
(function(){
"use strict";
const API=window.BC_API||"";
const BADGE="icons/badge.png",PHOTO="icons/campus.jpg";
const ADMIN_TITLES=["校長","教務主任","學務主任","總務主任","輔導主任","系統設計者"];
const POPUP_ALL=["學務主任"];
const ownTs=new Set();
const CAN_DELETE=["學務主任","系統設計者"];
const SEMS=[{k:"115-1",n:"115 上學期",a:"2026-12-01",b:"2027-01-20"},{k:"115-2",n:"115 下學期",a:"2027-01-21",b:"2027-06-30"}];
const CATS={safe:"安全",talk:"言語",fight:"衝突",zone:"場域",order:"秩序",other:"其他"};
const BEH=[
 ["safe","走廊奔跑"],["safe","樓梯奔跑、跑跳"],["safe","司令台奔跑"],["safe","抬餐桶奔跑"],["safe","亂丟石頭"],["safe","亂丟樹枝"],["safe","爬牆"],
 ["talk","口出惡言"],["talk","罵三字經"],
 ["fight","肢體衝突"],["fight","打架"],["fight","欺負年級較低的同學"],
 ["zone","中、高年級到低年級遊樂區玩"],["zone","國小學生到幼兒園遊樂區玩"],["zone","在廚房逗留吵鬧"],
 ["order","中廊大聲吵鬧"],["order","廁所吵鬧"],["order","早自修吵鬧"],["order","午休吵鬧"],["order","上課鐘響未進教室"],["order","邊走邊吃"],["order","亂丟垃圾"]];
const LOCS=["走廊","樓梯","中廊","司令台","操場","遊樂器材區","幼兒園遊樂區","廚房","廁所","教室","川堂","圍牆","其他"];

const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mask=n=>{n=String(n||"");return n.length<=1?n:n.length===2?n[0]+"０":n[0]+"０".repeat(n.length-2)+n[n.length-1]};
const pad=n=>String(n).padStart(2,"0");
const dkey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const mkey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1);
const hm=ts=>{const d=new Date(ts);return pad(d.getHours())+":"+pad(d.getMinutes())};
const md=ts=>{const d=new Date(ts);return (d.getMonth()+1)+"/"+d.getDate()};
const catOf=b=>{const f=BEH.find(x=>x[1]===b);return f?f[0]:"other"};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

let S={me:store.get("bc_me"),tab:"report",roster:store.get("bc_roster"),month:[],cache:{},period:"week",statCls:"all",loaded:false,stale:false,rows:[{}],online:true};
let pollT=null,fullT=null,curMonth=mkey(new Date());

async function api(action,q={}){
 if(!API)throw {code:"noapi"};
 const res=await fetch(API,{method:"POST",body:JSON.stringify({...q,action,me:S.me})});
 const j=await res.json();
 if(!j.ok){if(j.err==="auth"){logout("登入資料已失效，請重新登入");}throw {code:j.err}}
 return j;
}

function scopeOk(r){const m=S.me;if(!m)return false;if(m.role==="admin")return true;if(m.role==="class")return r.cls===m.cls;return r.teacher===m.name}
function popupOk(r){const m=S.me;if(!m)return false;if(m.role==="admin")return POPUP_ALL.includes(m.title);if(m.role==="class")return r.cls===m.cls;return false}
function roleLabel(m){return m.role==="admin"?m.title:m.role==="class"?m.cls+" 導師":"科任老師"}

/* ---------- install ---------- */
let deferredPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;const b=$("#inst");if(b)b.hidden=false});
const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function installBar(){
 if(standalone()||store.get("bc_inst_hide"))return "";
 return `<div class="inst" id="inst"><span style="font-size:22px">📲</span><b>把守護站加到手機桌面，下次一點就開。</b><button class="btn sm" id="instgo">怎麼加？</button><button class="x" id="instx" aria-label="關閉">×</button></div>`;
}
function bindInstall(){
 const go=$("#instgo"),x=$("#instx");if(!go)return;
 go.onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice.catch(()=>{});deferredPrompt=null}else location.href="install.html"};
 x.onclick=()=>{store.set("bc_inst_hide",true);$("#inst").remove()};
}

/* ---------- login ---------- */
function renderLogin(err){
 let role="class";
 $("#app").innerHTML=`<div class="login">
 <div class="pic" style="background-image:url(${PHOTO})"><div class="cap"><b>北辰星光守護站</b>雲林縣北港鎮北辰國小 校園行為通報系統</div></div>
 <div class="side"><img src="${BADGE}" alt="北辰國小校徽">
 <h2 style="margin-top:14px;font-size:28px">老師登入</h2><p class="hint">登入一次，這台裝置就會記住您。</p>
 <div class="roles" id="roles"><button aria-pressed="true" data-r="class">班級導師</button><button aria-pressed="false" data-r="sub">科任老師</button><button aria-pressed="false" data-r="admin">行政主管</button></div>
 <form id="lf">
  <div id="lfx"></div>
  <label class="f" for="lname">您的姓名</label><input type="text" id="lname" placeholder="例如：王小明" autocomplete="name">
  <button class="btn" type="submit" id="lbtn">登入</button><div class="msg bad" id="lmsg">${esc(err||"")}</div>
 </form><p class="note"><a href="install.html">📲 如何把守護站加到手機桌面</a></p></div></div>`;
 const fx=()=>{$("#lfx").innerHTML=role==="class"?`<label class="f" for="lcls">班級</label><input type="text" id="lcls" inputmode="numeric" placeholder="例如：508"><label class="f" for="lpw">密碼</label><input type="password" id="lpw" inputmode="numeric" placeholder="班級代碼">`
  :role==="admin"?`<label class="f" for="ltitle">職稱</label><select id="ltitle">${ADMIN_TITLES.map(t=>`<option>${t}</option>`).join("")}</select><label class="f" for="lpw">密碼</label><input type="password" id="lpw">`
  :`<label class="f" for="lpw">科任密碼</label><input type="password" id="lpw" placeholder="請向生教組索取">`};
 fx();
 $("#roles").onclick=e=>{const b=e.target.closest("button");if(!b)return;role=b.dataset.r;[...$("#roles").children].forEach(x=>x.setAttribute("aria-pressed",x===b));fx()};
 $("#lf").onsubmit=async e=>{e.preventDefault();const name=$("#lname").value.trim();const msg=$("#lmsg");
  if(!name){msg.textContent="請填寫姓名";return}
  const me={role,name,pw:$("#lpw").value.trim()};
  if(role==="class"){me.cls=$("#lcls").value.trim();if(!/^[1-6]\d{2}$/.test(me.cls)){msg.textContent="請輸入班級代碼，例如 508";return}}
  if(role==="admin")me.title=$("#ltitle").value;
  if(!API){msg.textContent="系統尚未設定資料連線（config.js），請聯絡生教組。";return}
  $("#lbtn").disabled=true;msg.textContent="";$("#lbtn").textContent="登入中…";
  try{const res=await fetch(API,{method:"POST",body:JSON.stringify({action:"login",me})});const j=await res.json();
   if(!j.ok){msg.textContent="密碼不正確";}else{S.me=me;store.set("bc_me",me);boot();return}
  }catch(err){msg.textContent="連不上伺服器，請檢查網路後再試。"}
  $("#lbtn").disabled=false;$("#lbtn").textContent="登入"};
}
function logout(msg){store.set("bc_me",null);store.set("bc_roster",null);S.me=null;S.month=[];S.cache={};clearInterval(pollT);clearInterval(fullT);$("#toasts").innerHTML="";renderLogin(msg)}

/* ---------- shell ---------- */
function shell(){
 const m=S.me;const tabs=[["report","我要通報"],["today","今日通報"],["stats","統計"]];if(m.role==="admin"&&m.title==="系統設計者")tabs.push(["admin","名單管理"]);
 $("#app").innerHTML=`<header class="sky gut"><svg class="stars" id="stars" aria-hidden="true"></svg><div class="wrap">
 <div class="top"><img src="${BADGE}" alt="北辰國小校徽"><div><h1>北辰星光守護站</h1><div class="sub">看見了，就提醒一下 · 守護每一位北辰孩子</div></div>
 <div class="who"><button class="bell" id="bell" hidden></button><span class="pill">${esc(roleLabel(m))}｜${esc(m.name)}</span><button class="ghost" id="out">登出</button></div></div>
 <nav class="tabs" role="tablist">${tabs.map(t=>`<button role="tab" data-t="${t[0]}" aria-selected="${S.tab===t[0]}">${t[1]}</button>`).join("")}</nav></div></header>
 <main class="gut"><div class="wrap">${installBar()}<div id="view"></div></div></main>`;
 drawStars();bindInstall();
 $(".tabs").onclick=e=>{const b=e.target.closest("button");if(!b)return;setTab(b.dataset.t)};
 $("#out").onclick=()=>logout();
 $("#bell").onclick=()=>setTab("today");
}
function setTab(t){S.tab=t;document.querySelectorAll(".tabs button").forEach(x=>x.setAttribute("aria-selected",x.dataset.t===t));view()}
function drawStars(){const s=$("#stars");let seed=7,h="";const r=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let i=0;i<70;i++){const x=r()*100,y=r()*100,z=r()*1.4+.3;h+=`<circle cx="${x}%" cy="${y}%" r="${z}" fill="#fff" opacity="${(.3+r()*.6).toFixed(2)}"/>`}s.innerHTML=h}

function view(){const v=$("#view");if(!v)return;if(S.tab==="report")vReport(v);else if(S.tab==="today")vToday(v);else if(S.tab==="stats")vStats(v);else vAdmin(v);updBell()}

/* ---------- report ---------- */
function classes(){return S.roster?Object.keys(S.roster).sort():[]}
function vReport(v){
 const behOpts=Object.keys(CATS).filter(k=>k!=="other").map(k=>`<optgroup label="${CATS[k]}類">${BEH.filter(b=>b[0]===k).map(b=>`<option>${b[1]}</option>`).join("")}</optgroup>`).join("")+`<option value="__o">其他（自行填寫）</option>`;
 v.innerHTML=`<div class="grid2"><form class="card" id="rf">
 <h2>我要通報</h2><p class="hint">選班級、學生和行為，按送出。時間由系統自動記錄。</p>
 <label class="f">學生（可一次加多位）</label><div id="rows"></div><button type="button" class="add" id="addrow">＋ 再加一位學生</button>
 <label class="f" for="beh">不當行為</label><select id="beh"><option value="">請選擇</option>${behOpts}</select>
 <input type="text" id="behO" placeholder="請描述行為" hidden style="margin-top:8px">
 <label class="f" for="loc">地點</label><select id="loc"><option value="">（可不填）</option>${LOCS.map(l=>`<option>${l}</option>`).join("")}</select>
 <input type="text" id="locO" placeholder="請填寫地點" hidden style="margin-top:8px">
 <label class="f" for="note">補充說明（可不填）</label><input type="text" id="note" placeholder="例如：已當場口頭提醒">
 <label class="f" for="tname">通報老師</label><input type="text" id="tname" value="${esc(S.me.name)}">
 <div class="auto">🕒 通報時間：<b id="clock"></b>（自動）</div>
 <button class="btn" type="submit" id="send">送出通報</button><div class="msg" id="rmsg"></div>
 ${!S.roster?`<p class="note" id="rnote">正在載入學生名單…</p>`:""}
 </form>
 <section><h2 style="margin-bottom:12px">我今天的通報</h2><div class="feed" id="mine"></div></section></div>`;
 const tick=()=>{const c=$("#clock");if(c){const d=new Date();c.textContent=`${d.getMonth()+1}/${d.getDate()} ${hm(d)}`}};tick();clearInterval(S.clk);S.clk=setInterval(tick,15000);
 drawRows();
 $("#addrow").onclick=()=>{S.rows.push({});drawRows()};
 $("#beh").onchange=e=>{$("#behO").hidden=e.target.value!=="__o"};
 $("#loc").onchange=e=>{$("#locO").hidden=e.target.value!=="其他"};
 $("#rf").onsubmit=submit;
 drawMine();
}
function drawMine(){const el=$("#mine");if(!el)return;const t=dkey(new Date());
 const mine=S.month.filter(r=>r.date===t&&r.teacher===S.me.name).sort((a,b)=>b.ts-a.ts);
 el.innerHTML=mine.length?mine.map(itemHTML).join(""):`<div class="empty">今天還沒有通報。<br>看見需要提醒的行為，就在這裡登記一筆。</div>`;bindDel(el)}
function drawRows(){
 const cls=classes();const box=$("#rows");if(!box)return;
 box.innerHTML=S.rows.map((r,i)=>{
  const clsSel=`<select data-i="${i}" data-k="cls" aria-label="班級"><option value="">班級</option>${cls.map(c=>`<option ${r.cls===c?"selected":""}>${c}</option>`).join("")}<option value="__o" ${r.cls==="__o"?"selected":""}>其他</option></select>`;
  if(r.cls==="__o"||r.stu==="__o"){
   return `<div class="row free">${r.cls==="__o"?`<input type="text" data-i="${i}" data-k="fcls" placeholder="班級" value="${esc(r.fcls||"")}">`:clsSel}<input type="text" data-i="${i}" data-k="fseat" placeholder="座號" inputmode="numeric" value="${esc(r.fseat||"")}"><input type="text" data-i="${i}" data-k="fname" placeholder="學生姓名" value="${esc(r.fname||"")}"><button type="button" class="x" data-del="${i}" aria-label="移除">×</button></div>`}
  const list=(S.roster&&S.roster[r.cls])||[];
  return `<div class="row">${clsSel}<select data-i="${i}" data-k="stu" aria-label="座號與姓名" ${r.cls?"":"disabled"}><option value="">座號／姓名</option>${list.map(s=>`<option value="${s[0]}" ${String(r.stu)===String(s[0])?"selected":""}>${pad(s[0])} 號 ${esc(s[1])}</option>`).join("")}<option value="__o">其他（名單上沒有）</option></select><button type="button" class="x" data-del="${i}" aria-label="移除">×</button></div>`}).join("");
 box.onchange=box.oninput=e=>{const t=e.target;if(!t.dataset.k)return;const r=S.rows[t.dataset.i];r[t.dataset.k]=t.value;if(t.dataset.k==="cls"&&e.type==="change"){r.stu="";drawRows()}else if(t.dataset.k==="stu"&&t.value==="__o"){r.fcls=r.cls;drawRows()}};
 box.onclick=e=>{const d=e.target.dataset.del;if(d==null)return;S.rows.splice(+d,1);if(!S.rows.length)S.rows=[{}];drawRows()};
}
async function submit(e){
 e.preventDefault();const msg=$("#rmsg");msg.className="msg bad";
 const studs=[];
 for(const r of S.rows){
  if(r.cls==="__o"||r.stu==="__o"){const c=(r.cls==="__o"?r.fcls:r.cls)||"";if(!(r.fname||"").trim())continue;studs.push({cls:c.trim()||"其他",seat:parseInt(r.fseat)||0,name:r.fname.trim()})}
  else if(r.cls&&r.stu){const s=(S.roster[r.cls]||[]).find(x=>String(x[0])===String(r.stu));if(s)studs.push({cls:r.cls,seat:s[0],name:s[1]})}
 }
 if(!studs.length){msg.textContent="請至少選一位學生";return}
 let beh=$("#beh").value;if(beh==="__o")beh=$("#behO").value.trim();if(!beh){msg.textContent="請選擇不當行為";return}
 let loc=$("#loc").value;if(loc==="其他")loc=$("#locO").value.trim()||"其他";
 const teacher=$("#tname").value.trim();if(!teacher){msg.textContent="請填寫通報老師姓名";return}
 $("#send").disabled=true;$("#send").textContent="送出中…";
 try{
  const j=await api("add",{students:studs,behavior:beh,cat:catOf(beh),loc:loc||"",note:$("#note").value.trim(),teacher});
  msg.className="msg ok";msg.textContent=`已送出 ${j.n} 筆（${hm(j.ts)}），導師與學務處會收到通知。`;
  ownTs.add(j.ts);sentToast(studs,beh,loc,teacher,j.ts);
  S.rows=[{}];$("#note").value="";$("#beh").value="";$("#behO").hidden=true;$("#loc").value="";$("#locO").hidden=true;drawRows();
  await poll();
 }catch(err){msg.textContent=err&&err.code==="noapi"?"系統尚未設定資料連線。":"送出失敗，請檢查網路後再按一次。"}
 $("#send").disabled=false;$("#send").textContent="送出通報";
}
function itemHTML(r){
 const canDel=S.me.role==="admin"&&CAN_DELETE.includes(S.me.title);
 return `<div class="item"><div class="t">${md(r.ts)}<br>${hm(r.ts)}</div><div><div class="n">${esc(r.cls)} ${r.seat?esc(pad(r.seat))+"號 ":""}${esc(mask(r.name))} <span class="chip k-${esc(CATS[r.cat]?r.cat:"other")}">${esc(r.behavior)}</span></div>
 <div class="m">${r.loc?esc(r.loc)+" · ":""}${esc(r.teacher)} 通報${r.note?" · "+esc(r.note):""}</div></div>${canDel?`<button class="del" data-id="${esc(r.id)}">刪除</button>`:"<span></span>"}</div>`}
function bindDel(el){el.onclick=async e=>{const b=e.target.closest(".del");if(!b)return;
 if(b.dataset.c!=="1"){b.dataset.c="1";b.textContent="確定刪除？";setTimeout(()=>{if(b.isConnected){b.dataset.c="";b.textContent="刪除"}},4000);return}
 b.textContent="刪除中…";
 try{await api("del",{id:b.dataset.id});const id=b.dataset.id;S.month=S.month.filter(r=>r.id!==id);S.cache={};view()}catch(err){b.textContent="刪除失敗"}}}

/* ---------- today ---------- */
function vToday(v){
 markSeen();
 const today=dkey(new Date());
 const list=S.month.filter(r=>r.date===today&&scopeOk(r)).sort((a,b)=>b.ts-a.ts);
 const scope=S.me.role==="admin"?"全校":S.me.role==="class"?S.me.cls+" 班":"我通報的";
 const kids=new Set(list.map(r=>r.cls+"-"+r.seat+r.name)).size,hot=list.filter(r=>r.cat==="fight").length;
 v.innerHTML=`<h2>今日通報｜${scope}</h2><p class="hint">${new Date().getMonth()+1} 月 ${new Date().getDate()} 日 · 每天零點重新開始，歷史紀錄保留在「統計」。每 30 秒自動更新。${S.stale?" · ⚠ 目前連不上伺服器，資料可能不是最新":""}</p>
 <div class="kpis"><div class="kpi"><b>${list.length}</b><span>今日通報筆數</span></div><div class="kpi"><b>${kids}</b><span>涉及學生</span></div><div class="kpi"><b style="color:var(--c-fight)">${hot}</b><span>衝突類（優先處理）</span></div></div>
 <div class="feed" id="tl">${list.length?list.map(itemHTML).join(""):`<div class="empty">${S.loaded?"今天目前沒有通報，校園一片平靜 ✨":"正在載入…"}</div>`}</div>`;
 bindDel($("#tl"));
}

/* ---------- stats ---------- */
function weekStart(d){const x=new Date(d);const w=(x.getDay()+6)%7;x.setDate(x.getDate()-w);return dkey(x)}
function curSem(){const t=dkey(new Date());return SEMS.find(s=>t>=s.a&&t<=s.b)||SEMS[0]}
function range(p){const now=new Date();
 if(p==="week"){const a=weekStart(now);const e=new Date(a);e.setDate(e.getDate()+6);return{a,b:dkey(e),n:"本週"}}
 if(p==="month")return{a:mkey(now)+"-01",b:mkey(now)+"-31",n:"本月"};
 const s=SEMS.find(x=>x.k===p)||curSem();return{a:s.a,b:s.b,n:s.n}}
async function loadRange(a,b){
 const ms=curMonth+"-01",me=curMonth+"-31";
 if(a>=ms&&b<=me)return S.month.filter(r=>r.date>=a&&r.date<=b);
 const k=a+"_"+b;if(!S.cache[k]){const j=await api("list",{from:a,to:b});S.cache[k]=j.rows}
 return S.cache[k];
}
async function vStats(v){
 const isAdmin=S.me.role==="admin";
 const ps=[["week","本週"],["month","本月"],...SEMS.map(s=>[s.k,s.n])];
 v.innerHTML=`<h2>統計</h2><p class="hint">每週一到週日為一週。同一位學生一週內被通報 3 次以上，會標示提醒。</p>
 <div class="seg" id="per">${ps.map(p=>`<button aria-pressed="${S.period===p[0]}" data-p="${p[0]}">${p[1]}</button>`).join("")}</div>
 ${isAdmin?`<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;align-items:center"><select id="scls" style="max-width:220px"><option value="all">全校</option>${["1","2","3","4","5","6"].map(g=>`<option value="g${g}" ${S.statCls==="g"+g?"selected":""}>${g} 年級</option>`).join("")}${classes().map(c=>`<option ${S.statCls===c?"selected":""}>${c}</option>`).join("")}</select><button class="btn sm alt" id="csv">下載 CSV（Excel 可開）</button></div>`:""}
 <div id="sv"><div class="empty">計算中…</div></div>`;
 $("#per").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.period=b.dataset.p;vStats(v)};
 if(isAdmin){$("#scls").onchange=e=>{S.statCls=e.target.value;vStats(v)}}
 const R=range(S.period);let rows;
 try{rows=(await loadRange(R.a,R.b)).filter(scopeOk)}catch(e){if($("#sv"))$("#sv").innerHTML=`<div class="empty">連不上伺服器，請稍後再試。</div>`;return}
 if(isAdmin&&S.statCls!=="all")rows=rows.filter(r=>S.statCls[0]==="g"?String(r.cls)[0]===S.statCls[1]:r.cls===S.statCls);
 if(S.tab!=="stats"||!$("#sv"))return;
 const wk=weekStart(new Date()),stu={};
 rows.forEach(r=>{const k=r.cls+"|"+r.seat+"|"+r.name;const s=stu[k]||(stu[k]={cls:r.cls,seat:r.seat,name:r.name,n:0,wk:0,b:{}});s.n++;s.b[r.behavior]=(s.b[r.behavior]||0)+1;if(r.date>=wk)s.wk++});
 const list=Object.values(stu).sort((a,b)=>b.n-a.n||String(a.cls).localeCompare(String(b.cls))||a.seat-b.seat);
 const cnt=f=>{const o={};rows.forEach(r=>{const k=f(r);if(k)o[k]=(o[k]||0)+1});return Object.entries(o).sort((a,b)=>b[1]-a[1])};
 const bars=(arr,max)=>arr.length?`<div class="bars">${arr.slice(0,max||10).map(([k,n])=>`<div class="bar"><span class="lb" title="${esc(k)}">${esc(k)}</span><div class="tr"><div class="fl" style="width:${(n/arr[0][1]*100).toFixed(1)}%"></div></div><span class="v">${n}</span></div>`).join("")}</div>`:`<p class="hint">沒有資料</p>`;
 const hours=cnt(r=>pad(new Date(r.ts).getHours())+":00").sort((a,b)=>a[0].localeCompare(b[0]));
 const hmax=Math.max(1,...hours.map(h=>h[1]));
 const top=cnt(r=>r.behavior)[0];
 S.lastStats={R,rows};
 $("#sv").innerHTML=`<div class="kpis"><div class="kpi"><b>${rows.length}</b><span>${R.n}通報筆數</span></div><div class="kpi"><b>${list.length}</b><span>涉及學生</span></div><div class="kpi"><b style="color:var(--c-fight)">${list.filter(s=>s.wk>=3).length}</b><span>本週 3 次以上</span></div><div class="kpi"><b style="font-size:20px;line-height:1.3">${top?esc(top[0]):"—"}</b><span>最常見行為</span></div></div>
 <div class="card"><h2 style="font-size:18px;margin-bottom:10px">學生統計｜${esc(R.a)} ～ ${esc(R.b)}</h2>
 ${list.length?`<div class="scroll"><table><thead><tr><th>班級</th><th>座號</th><th>姓名</th><th>次數</th><th>行為明細</th></tr></thead><tbody>${list.map(s=>`<tr><td>${esc(s.cls)}</td><td>${s.seat?esc(pad(s.seat)):"—"}</td><td style="white-space:nowrap">${esc(mask(s.name))}${s.wk>=3?`<br><span class="flag">本週 ${s.wk} 次</span>`:""}</td><td class="num">${s.n}</td><td>${Object.entries(s.b).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<span class="chip k-${catOf(k)}" style="margin:2px">${esc(k)} ×${n}</span>`).join("")}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">這段期間沒有通報紀錄</div>`}</div>
 <div class="g3">
 ${isAdmin?`<div class="card"><h2 style="font-size:18px;margin-bottom:12px">各班通報次數</h2>${bars(cnt(r=>r.cls),12)}</div>`:""}
 <div class="card"><h2 style="font-size:18px;margin-bottom:12px">行為排行</h2>${bars(cnt(r=>r.behavior),10)}</div>
 <div class="card"><h2 style="font-size:18px;margin-bottom:12px">地點排行</h2>${bars(cnt(r=>r.loc),10)}</div>
 <div class="card"><h2 style="font-size:18px;margin-bottom:12px">時段分布</h2>${hours.length?`<div class="bars">${hours.map(([k,n])=>`<div class="bar"><span class="lb">${k}</span><div class="tr"><div class="fl" style="width:${(n/hmax*100).toFixed(1)}%"></div></div><span class="v">${n}</span></div>`).join("")}</div>`:`<p class="hint">沒有資料</p>`}</div>
 </div>`;
 if(isAdmin)$("#csv").onclick=exportCSV;
}
function exportCSV(){
 const st=S.lastStats;if(!st)return;
 const q=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const lines=[["日期","時間","班級","座號","姓名","行為","類別","地點","通報老師","補充"].map(q).join(",")].concat([...st.rows].sort((a,b)=>a.ts-b.ts).map(r=>[r.date,hm(r.ts),r.cls,r.seat||"",r.name,r.behavior,CATS[r.cat]||"其他",r.loc,r.teacher,r.note].map(q).join(",")));
 const blob=new Blob(["﻿"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"});
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`北辰通報_${st.R.a}_${st.R.b}.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

/* ---------- admin roster ---------- */
function vAdmin(v){
 const cls=classes();let cur=cls[0]||"101";
 const txt=c=>((S.roster&&S.roster[c])||[]).map(s=>pad(s[0])+" "+s[1]).join("\n");
 v.innerHTML=`<div class="grid2"><div class="card"><h2>學生名單管理</h2><p class="hint">每行一位：「座號 姓名」。也可以直接在 Google 試算表的「學生名單」工作表修改。</p>
 <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select id="acls" style="max-width:160px">${cls.map(c=>`<option>${c}</option>`).join("")}</select><input type="text" id="anew" placeholder="新增班級，如 609" style="max-width:200px"></div>
 <label class="f" for="atxt">名單</label><textarea id="atxt">${esc(txt(cur))}</textarea>
 <button class="btn" id="asave">儲存這一班</button><div class="msg" id="amsg"></div></div>
 <div class="card"><h2 style="font-size:18px">目前名單</h2><p class="hint">共 ${cls.length} 班、${cls.reduce((n,c)=>n+S.roster[c].length,0)} 位學生</p>
 <div class="scroll"><table><thead><tr><th>年級</th><th>班級與人數</th></tr></thead><tbody>${["1","2","3","4","5","6"].map(g=>`<tr><td style="white-space:nowrap">${g} 年級</td><td>${cls.filter(c=>c[0]===g).map(c=>`${c}（${S.roster[c].length}）`).join("、")}</td></tr>`).join("")}</tbody></table></div></div></div>`;
 $("#acls").onchange=e=>{cur=e.target.value;$("#atxt").value=txt(cur)};
 $("#anew").onchange=e=>{const c=e.target.value.trim();if(/^[1-6]\d{2}$/.test(c)){cur=c;$("#atxt").value=txt(c)}};
 $("#asave").onclick=async()=>{const m=$("#amsg");const c=($("#anew").value.trim()||cur);const list=[];let bad=0;
  $("#atxt").value.split(/\n/).forEach(l=>{l=l.trim();if(!l)return;const mm=l.match(/^(\d+)\s*[\.、號]?\s*(.+)$/);if(mm)list.push([+mm[1],mm[2].trim()]);else bad++});
  if(bad){m.className="msg bad";m.textContent=`有 ${bad} 行格式不對，請用「座號 姓名」`;return}
  m.className="msg";m.textContent="儲存中…";
  try{await api("saveRoster",{cls:c,list});await loadRoster();m.className="msg ok";m.textContent=`${c} 班已儲存（${list.length} 人）`}catch(e){m.className="msg bad";m.textContent="儲存失敗"}};
}

/* ---------- notifications ---------- */
function seenKey(){return "bc_seen_"+(S.me.role==="class"?S.me.cls:S.me.role+(S.me.title||""))}
function unread(){const last=store.get(seenKey())||0;return S.month.filter(r=>popupOk(r)&&r.ts>last)}
function markSeen(){if(!S.me)return;const mx=Math.max(store.get(seenKey())||0,...S.month.filter(popupOk).map(r=>r.ts));store.set(seenKey(),mx);updBell()}
function updBell(){const b=$("#bell");if(!b)return;const n=unread().length;b.hidden=!n;b.textContent=`🔔 ${n} 則新通報`;
 try{n?navigator.setAppBadge?.(n):navigator.clearAppBadge?.()}catch(e){}}
function sentToast(studs,beh,loc,teacher,ts){
 const box=$("#toasts");if(box.children.length>=4)box.lastElementChild.remove();
 const el=document.createElement("div");el.className="toast"+(catOf(beh)==="fight"?" hot":"");
 const who=[...new Set(studs.map(s=>s.cls))].map(c=>c+" 導師").join("、");
 el.innerHTML=`<div class="h"><span>✅ 通報已送出</span><span style="font-weight:500;color:var(--mute);font-size:14px">${hm(ts)}</span></div><p>${studs.map(s=>esc(s.cls)+" "+esc(mask(s.name))).join("、")}　<span class="chip k-${catOf(beh)}">${esc(beh)}</span>${loc?" · "+esc(loc):""}</p><p style="color:var(--mute)">已通知：${esc(who)}、學務主任</p><button class="btn sm alt">我知道了</button>`;
 el.querySelector("button").onclick=()=>el.remove();
 box.prepend(el);setTimeout(()=>{if(el.isConnected)el.remove()},15000);
}
function toast(r){
 const box=$("#toasts");if(box.children.length>=4)box.lastElementChild.remove();
 const el=document.createElement("div");el.className="toast"+(r.cat==="fight"?" hot":"");
 el.innerHTML=`<div class="h"><span>${esc(r.cls)} ${esc(mask(r.name))}</span><span style="font-weight:500;color:var(--mute);font-size:14px">${hm(r.ts)}</span></div><p><span class="chip k-${esc(CATS[r.cat]?r.cat:"other")}">${esc(r.behavior)}</span> ${r.loc?esc(r.loc)+" · ":""}${esc(r.teacher)} 通報</p><button class="btn sm alt">我知道了</button>`;
 el.querySelector("button").onclick=()=>{el.remove();if(!box.children.length)markSeen()};
 box.prepend(el);
 if(document.hidden){try{if("Notification" in window&&Notification.permission==="granted"){navigator.serviceWorker?.getRegistration().then(reg=>{const t=`${r.cls} ${mask(r.name)}｜${r.behavior}`,o={body:`${hm(r.ts)} ${r.loc||""} ${r.teacher} 通報`,icon:"icons/icon-192.png",tag:r.id};reg?reg.showNotification(t,o):new Notification(t,o)})}}catch(e){}}
}

/* ---------- data ---------- */
async function loadRoster(){try{const j=await api("roster");S.roster=j.roster;store.set("bc_roster",j.roster);$("#rnote")?.remove();if(S.tab==="report")drawRows();if(S.tab==="admin")view()}catch(e){}}
async function fullLoad(){
 curMonth=mkey(new Date());
 try{const j=await api("list",{from:curMonth+"-01",to:curMonth+"-31"});S.month=j.rows;S.loaded=true;S.stale=false;return true}catch(e){S.stale=true;S.loaded=true;return false}
}
async function poll(){
 if(!S.me)return;
 if(mkey(new Date())!==curMonth){await fullLoad();view();return}
 const since=Math.max(0,...S.month.map(r=>r.ts));
 try{const j=await api("list",{from:curMonth+"-01",to:curMonth+"-31",since});S.stale=false;
  const ids=new Set(S.month.map(r=>r.id));const fresh=j.rows.filter(r=>!ids.has(r.id));
  if(fresh.length){S.month=S.month.concat(fresh);const last=store.get(seenKey())||0;fresh.filter(r=>popupOk(r)&&r.ts>last&&!ownTs.has(r.ts)).forEach(toast);
   if(S.tab==="report"){drawMine();updBell()}else if(S.tab==="today")view();else updBell()}
 }catch(e){S.stale=true}
}
async function boot(){
 if(!S.me){renderLogin();return}
 shell();view();
 loadRoster();
 await fullLoad();
 unread().sort((a,b)=>a.ts-b.ts).slice(-3).forEach(toast);
 if(S.tab!=="report")view();else{drawMine();updBell()}
 clearInterval(pollT);clearInterval(fullT);
 pollT=setInterval(()=>{if(!document.hidden||popupOk({cls:S.me.cls}))poll()},30000);
 fullT=setInterval(async()=>{if(!document.hidden){await fullLoad();if(S.tab!=="report")view()}},300000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)poll()});
 if((S.me.role==="class"||POPUP_ALL.includes(S.me.title))&&"Notification" in window&&Notification.permission==="default"){
  const b=document.createElement("div");b.className="inst";b.innerHTML=`<span style="font-size:22px">🔔</span><b>開啟通知，有新通報時手機也會提醒您（需開著守護站）。</b><button class="btn sm">開啟</button>`;
  b.querySelector("button").onclick=async()=>{try{await Notification.requestPermission()}catch(e){}b.remove()};$("main .wrap").prepend(b)}
}
try{if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})}catch(e){}
boot().catch(e=>{const b=document.getElementById("boot")||document.getElementById("app");if(b)b.innerHTML="<p style=\"padding:40px 20px;color:#c62a2a;text-align:center\">程式錯誤："+String(e&&e.message||e).replace(/[<>&]/g,"")+"［版本 5］（請截圖給生教組）</p>"});

})();
