const STAGES=['可行性評估','規劃與公開展覽','都市計畫擬定/變更','區段徵收計畫書報核','徵收審議小組審議','核准公告(30日)','補償費發放/抵價地申請','拆遷與工程施工','土地分配','撥用/移交/結案'];
let projects=[],map,markers={},chart,cur;
const $=s=>document.querySelector(s);
const fmt=n=>n==null?'—':Math.round(n).toLocaleString();
function mode(a){const m={};a.forEach(x=>m[x]=(m[x]||0)+1);let b=null,c=0;for(const k in m)if(m[k]>c){c=m[k];b=+k}return b}
function med(a){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2}
function mean(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:null}
async function init(){
 map=L.map('map').setView([23.7,120.9],8);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);
 const r=await fetch('data/projects.json?'+Date.now());const d=await r.json();
 projects=d.projects;$('#updated').textContent='資料更新:'+(d.updated||'—');
 projects.forEach(p=>{markers[p.id]=L.marker([p.lat,p.lng]).addTo(map).bindTooltip(p.name).on('click',()=>show(p.id))});
 render();$('#q').addEventListener('input',render);
}
function render(){
 const k=$('#q').value.trim();
 const list=projects.filter(p=>!k||[p.name,p.county,p.town,p.agency,...(p.related||[])].join(' ').includes(k));
 $('#list').innerHTML=list.map(p=>`<div class="item ${cur===p.id?'on':''}" data-id="${p.id}"><b>${p.name}</b><small>${p.county}${p.town} ・ ${STAGES[p.stage]}</small></div>`).join('')||'<p style="padding:10px">無符合結果</p>';
 document.querySelectorAll('.item').forEach(e=>e.onclick=()=>show(e.dataset.id));
 Object.entries(markers).forEach(([id,m])=>list.find(p=>p.id===id)?m.addTo(map):m.remove());
}
async function show(id){
 cur=id;const p=projects.find(x=>x.id===id);map.setView([p.lat,p.lng],12);render();
 let pr={tx:[]};try{pr=await (await fetch(`data/prices/${id}.json?`+Date.now())).json()}catch(e){}
 const links=(p.links||[]).map(l=>`<li><a href="${l.url}" target="_blank" rel="noopener">${l.title}</a></li>`).join('');
 $('#detail').hidden=false;
 $('#detail').innerHTML=`<h2>${p.name}</h2>${p.demo?'<p class="demo">示範資料:進度與連結尚未經官方資料核實,請勿作為決策依據。</p>':''}
<h3>最新進度</h3><p>${p.progress||''} <small>(${p.stage_date||'日期未定'})</small></p>
<ol class="stages">${STAGES.map((s,i)=>`<li class="${i<p.stage?'done':i==p.stage?'now':''}">${s}${i==p.stage?' ← 目前':''}</li>`).join('')}</ol>
<h3>主辦單位與相關計畫</h3><p>主辦:${p.agency||'—'}</p><p>相關計畫:${(p.related||[]).join('、')||'—'}</p>
<h3>農地實價登錄</h3>
<div class="ctl">區間 <input type="month" id="from"> ~ <input type="month" id="to"> 單位 <select id="unit"><option value="ping">元/坪</option><option value="sqm">元/㎡</option></select> 統計 <select id="grain"><option value="month">月</option><option value="quarter">季</option><option value="year">年</option></select></div>
<div class="stats" id="stats"></div><canvas id="chart" height="220"></canvas><p id="note"></p>
<h3>都市計畫與政府資料</h3><ul>${links||'<li>尚無連結</li>'}</ul>`;
 const months=pr.tx.map(t=>t.date.slice(0,7)).sort();
 if(months.length){$('#from').value=months[0];$('#to').value=months.at(-1)}
 ['from','to','unit','grain'].forEach(i=>$('#'+i).onchange=()=>draw(pr));draw(pr);
}
function draw(pr){
 const f=$('#from').value,t=$('#to').value,u=$('#unit').value,g=$('#grain').value;
 const tx=pr.tx.filter(x=>(!f||x.date.slice(0,7)>=f)&&(!t||x.date.slice(0,7)<=t));
 const val=x=>u=='ping'?x.ping:x.sqm;
 const key=x=>{const y=x.date.slice(0,4),m=+x.date.slice(5,7);return g=='year'?y:g=='quarter'?y+'Q'+Math.ceil(m/3):x.date.slice(0,7)};
 const grp={};tx.forEach(x=>{if(val(x)!=null)(grp[key(x)]??=[]).push(val(x))});
 const ks=Object.keys(grp).sort();const all=tx.map(val).filter(v=>v!=null);
 $('#stats').innerHTML=[['筆數',all.length],['中位數',med(all)],['平均數',mean(all)],['眾數',mode(all.map(Math.round))]].map(([a,b])=>`<div>${a}<b>${fmt(b)}</b></div>`).join('');
 $('#note').textContent=all.length?'':'尚無交易資料(待每日更新腳本抓取)。';
 chart?.destroy();
 chart=new Chart($('#chart'),{type:'line',data:{labels:ks,datasets:[{label:'中位數',data:ks.map(k=>med(grp[k]))},{label:'平均數',data:ks.map(k=>mean(grp[k]))},{label:'眾數',data:ks.map(k=>mode(grp[k].map(Math.round)))}]},options:{spanGaps:true}});
}
init();
