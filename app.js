const $=id=>document.getElementById(id);
const KEY="myworkpro_v1";
const today=()=>new Date().toISOString().slice(0,10);
const money=n=>"฿"+Number(n||0).toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2});
let db=load();
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{settings:{start:"08:00",end:"17:00",break:60,rate:60,grace:0,lateRule:"none",fixed:0,lateEnabled:true},records:[],leaves:[],ots:[{name:"OT 1",rate:1.5},{name:"OT 2",rate:2},{name:"OT 3",rate:3}]}}catch(e){return {settings:{start:"08:00",end:"17:00",break:60,rate:60,grace:0,lateRule:"none",fixed:0,lateEnabled:true},records:[],leaves:[],ots:[]}}}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render()}
function minutes(t){if(!t)return 0;let [h,m]=t.split(":").map(Number);return h*60+m}
function duration(a,b){let d=minutes(b)-minutes(a);if(d<0)d+=1440;return d}
function calc(r){if(!r.out)return {mins:0,late:0,pay:0};let mins=Math.max(0,duration(r.in,r.out)-Number(r.break||0));let s=db.settings;let late=s.lateEnabled?Math.max(0,minutes(r.in)-minutes(s.start)-Number(s.grace||0)):0;let deduction=s.lateRule==="minute"?late/60*Number(s.rate):s.lateRule==="fixed"&&late>0?Number(s.fixed):0;return {mins,late,pay:Math.max(0,mins/60*Number(s.rate)-deduction)}}
function current(){return db.records.find(r=>r.date===today()&&!r.out)}
function fmtHours(m){return (m/60).toFixed(2)+" ชม."}
function render(){
 const now=new Date();$("clock").textContent=now.toLocaleTimeString("th-TH");$("todayDate").textContent=now.toLocaleDateString("th-TH",{weekday:"long",year:"numeric",month:"long",day:"numeric"});
 let s=db.settings;$("scheduleLabel").textContent=s.start+"–"+s.end;
 let r=current();$("statusText").textContent=r?"กำลังทำงาน":"พร้อมเริ่มงาน";$("actualIn").textContent=r?r.in+" น.":"ยังไม่เช็คอิน";
 $("checkIn").disabled=!!r;$("checkOut").disabled=!r;$("checkIn").style.opacity=r?".45":"1";$("checkOut").style.opacity=r?"1":".45";
 let todayRec=db.records.filter(x=>x.date===today());let t=todayRec.reduce((a,x)=>a+calc(x).mins,0);$("hoursToday").textContent=fmtHours(t);$("incomeToday").textContent=money(todayRec.reduce((a,x)=>a+calc(x).pay,0));
 let month=now.toISOString().slice(0,7),mr=db.records.filter(x=>x.date.startsWith(month));$("incomeMonth").textContent=money(mr.reduce((a,x)=>a+calc(x).pay,0));
 $("recentRecords").innerHTML=db.records.slice().sort((a,b)=>(b.date+b.in).localeCompare(a.date+a.in)).slice(0,3).map(recordHTML).join("")||'<p class="muted">ยังไม่มีรายการ</p>';
 $("allRecords").innerHTML=db.records.slice().sort((a,b)=>(b.date+b.in).localeCompare(a.date+a.in)).map(recordHTML).join("")||'<p class="empty">ยังไม่มีรายการทำงาน</p>';
 $("leaveList").innerHTML=db.leaves.map((l,i)=>`<div class="record"><div><b>${esc(l.type)}</b><small>${l.start} ถึง ${l.end}<br>${esc(l.note||"")}</small></div><button onclick="deleteLeave(${i})">ลบ</button></div>`).join("")||'<p class="muted">ยังไม่มีวันลา</p>';
 $("otList").innerHTML=db.ots.map((o,i)=>`<div class="record"><div><b>${esc(o.name)}</b><small>ตัวคูณ ${o.rate} เท่า</small></div><button onclick="deleteOT(${i})">ลบ</button></div>`).join("");
 $("calendarSummary").innerHTML=`<p>เดือนนี้มีบันทึกทำงาน ${mr.length} รายการ และวันลา ${db.leaves.filter(l=>l.start.slice(0,7)===month).length} รายการ</p>`;
 $("reportMonth").textContent=$("incomeMonth").textContent;$("workDays").textContent=new Set(mr.map(x=>x.date)).size+" วัน";$("totalHours").textContent=fmtHours(mr.reduce((a,x)=>a+calc(x).mins,0));
}
function recordHTML(r){let c=calc(r);return `<div class="record"><div><b>${r.date} · ${r.in}–${r.out||"ยังไม่ออก"}</b><small>${r.out?fmtHours(c.mins)+" · "+money(c.pay)+(c.late?` · สาย ${c.late} นาที`:""): "กำลังทำงาน"} ${esc(r.note||"")}</small></div><button onclick="editRecord('${r.id}')">แก้ไข</button></div>`}
function esc(x){return String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("checkIn").onclick=()=>{if(current())return;db.records.push({id:crypto.randomUUID(),date:today(),in:new Date().toTimeString().slice(0,5),out:"",break:db.settings.break,note:""});save()};
$("checkOut").onclick=()=>{let r=current();if(!r)return;r.out=new Date().toTimeString().slice(0,5);save()};
function openRecord(r){$("recordId").value=r?.id||"";$("recordDialogTitle").textContent=r?"แก้ไขรายการ":"เพิ่มรายการทำงาน";$("recordDate").value=r?.date||today();$("recordIn").value=r?.in||"08:00";$("recordOut").value=r?.out||"17:00";$("recordBreak").value=r?.break??db.settings.break;$("recordNote").value=r?.note||"";$("recordDialog").showModal()}
$("addRecord").onclick=()=>openRecord();window.editRecord=id=>openRecord(db.records.find(r=>r.id===id));
$("saveRecord").onclick=e=>{e.preventDefault();let id=$("recordId").value;let r={id:id||crypto.randomUUID(),date:$("recordDate").value,in:$("recordIn").value,out:$("recordOut").value,break:Number($("recordBreak").value),note:$("recordNote").value};if(!r.date||!r.in)return;let i=db.records.findIndex(x=>x.id===id);if(i>=0)db.records[i]=r;else db.records.push(r);$("recordDialog").close();save()};
$("addLeave").onclick=()=>{$("leaveStart").value=today();$("leaveEnd").value=today();$("leaveDialog").showModal()};
$("saveLeave").onclick=e=>{e.preventDefault();db.leaves.push({type:$("leaveType").value,start:$("leaveStart").value,end:$("leaveEnd").value,note:$("leaveNote").value});$("leaveDialog").close();save()};
window.deleteLeave=i=>{if(confirm("ลบรายการวันลานี้หรือไม่?")){db.leaves.splice(i,1);save()}};
$("addOT").onclick=()=>{$("otName").value="";$("otRate").value="1.5";$("otDialog").showModal()};
$("saveOT").onclick=e=>{e.preventDefault();db.ots.push({name:$("otName").value,rate:Number($("otRate").value)});$("otDialog").close();save()};
window.deleteOT=i=>{if(confirm("ลบประเภท OT นี้หรือไม่?")){db.ots.splice(i,1);save()}};
function fillSettings(){let s=db.settings;$("startTime").value=s.start;$("endTime").value=s.end;$("breakMinutes").value=s.break;$("hourlyRate").value=s.rate;$("graceMinutes").value=s.grace;$("lateRule").value=s.lateRule;$("fixedDeduct").value=s.fixed;$("lateEnabled").checked=s.lateEnabled;$("fixedDeductWrap").classList.toggle("hidden",s.lateRule!=="fixed")}
$("lateRule").onchange=()=> $("fixedDeductWrap").classList.toggle("hidden",$("lateRule").value!=="fixed");
$("saveSettings").onclick=()=>{db.settings={start:$("startTime").value,end:$("endTime").value,break:Number($("breakMinutes").value),rate:Number($("hourlyRate").value),grace:Number($("graceMinutes").value),lateRule:$("lateRule").value,fixed:Number($("fixedDeduct").value),lateEnabled:$("lateEnabled").checked};save();alert("บันทึกการตั้งค่าแล้ว")};
$("settingsShortcut").onclick=()=>showTab("settings");
function showTab(tab){document.querySelectorAll(".view").forEach(x=>x.classList.add("hidden"));document.querySelectorAll(".bottom button").forEach(x=>x.classList.remove("active"));let el=$(tab+"View");if(el)el.classList.remove("hidden");document.querySelectorAll(`[data-tab="${tab}"]`).forEach(x=>x.classList.add("active"));if(tab==="settings")fillSettings();if(el)el.scrollIntoView({behavior:"smooth",block:"start"})}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));document.querySelectorAll("[data-home]").forEach(b=>b.onclick=()=>{document.querySelectorAll(".view").forEach(x=>x.classList.add("hidden"));document.querySelectorAll(".bottom button").forEach(x=>x.classList.remove("active"));b.classList.add("active");window.scrollTo({top:0,behavior:"smooth"})});
$("exportCSV").onclick=()=>{let rows=[["date","check_in","check_out","break_minutes","hours","late_minutes","income","note"],...db.records.map(r=>{let c=calc(r);return [r.date,r.in,r.out,r.break, (c.mins/60).toFixed(2),c.late,c.pay,r.note]})];let csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\n");download("my-work-pro-report.csv",csv,"text/csv;charset=utf-8")};
function download(name,data,type){let a=document.createElement("a"),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$("backupJSON").onclick=()=>download("my-work-pro-backup.json",JSON.stringify(db,null,2),"application/json");
$("importJSON").onchange=async e=>{try{let x=JSON.parse(await e.target.files[0].text());if(!x.settings||!Array.isArray(x.records))throw Error();db=x;save();alert("นำเข้าข้อมูลสำเร็จ")}catch(err){alert("ไฟล์สำรองไม่ถูกต้อง")}};
$("clearData").onclick=()=>{if(confirm("ยืนยันลบข้อมูลทั้งหมด? ควรสำรองข้อมูลก่อน")){localStorage.removeItem(KEY);db=load();save();fillSettings()}};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();setInterval(()=>{let c=$("clock");if(c)c.textContent=new Date().toLocaleTimeString("th-TH")},1000);
