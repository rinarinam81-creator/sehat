'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=d=>{d=d||new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const DAYS=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const blank=()=>({profile:{},targets:{},goals:{},body:[],photos:[],food:[],habits:[],plan:[],logs:[],checkins:[],notes:[],menu:[],done:[],checklist:['Kurangi gula','Protein cukup','Air 2,5 L','Workout 30 menit','Jalan kaki 2 km / 5000 langkah'].map((text,i)=>({id:'c'+i,text}))});
let S=blank(),db,tab='home',sub='ukur',hdate=iso(),mv=null,day=iso(),metric='weight',exName='',period=7,cmp=[];

/* penyimpanan: IndexedDB */
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('fittrack',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const load=()=>new Promise((ok,no)=>{const r=db.transaction('kv').objectStore('kv').get('data');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
function save(msg='Tersimpan'){return new Promise(ok=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(S,'data');t.oncomplete=()=>{toast(msg);ok(true)};t.onerror=t.onabort=()=>{toast('Gagal menyimpan. Penyimpanan penuh?');ok(false)}})}
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',2200)}

/* definisi form: [kunci,label,tipe,opsi/{min,max}] */
const scale=['1','2','3','4','5'];
const F={
profile:[['name','Nama','text'],['dob','Tanggal lahir','date'],['sex','Jenis kelamin','select',['','Laki-laki','Perempuan']],['height','Tinggi (cm)','number',[100,250]],['startW','Berat awal (kg)','number',[25,350]],['targetW','Berat target (kg)','number',[25,350]],['job','Pekerjaan','text'],['activity','Aktivitas harian','select',['','Sangat ringan','Ringan','Sedang','Berat','Sangat berat']],['start','Tanggal mulai program','date'],['event','Tanggal acara','date'],['goal','Tujuan utama','select',['','Turun lemak','Tambah otot','Rekomposisi tubuh','Jaga berat']],['exp','Pengalaman latihan','text'],['freq','Frekuensi latihan saat ini','text'],['equip','Alat yang tersedia','text'],['pref','Latihan yang disukai','text'],['limit','Keterbatasan fisik','textarea'],['injury','Riwayat cedera','textarea'],['sleep','Rata-rata tidur (jam)','number',[0,24]],['steps','Rata-rata langkah','number',[0,100000]],['meals','Jadwal makan','text'],['foodPref','Makanan favorit','text'],['allergy','Alergi/intoleransi','text'],['hydr','Kebiasaan minum','text'],['stress','Tingkat stres (1-5)','select',['',...scale]]],
targets:[['cal','Target kalori (kkal)','number',[800,6000]],['pro','Protein (g)','number',[0,500]],['carb','Karbo (g)','number',[0,1000]],['fat','Lemak (g)','number',[0,400]],['water','Air (ml)','number',[0,10000]],['steps','Langkah','number',[0,100000]]],
body:[['date','Tanggal','date'],['weight','Berat (kg)','number',[25,350]],['waist','Lingkar pinggang (cm)','number'],['abdomen','Lingkar perut (cm)','number'],['hip','Pinggul (cm)','number'],['chest','Dada (cm)','number'],['armL','Lengan kiri (cm)','number'],['armR','Lengan kanan (cm)','number'],['thighL','Paha kiri (cm)','number'],['thighR','Paha kanan (cm)','number'],['calf','Betis (cm)','number'],['bf','Lemak tubuh % (opsional, hasil ukur)','number',[1,75]],['muscle','Massa otot kg (opsional, hasil ukur)','number']],
photos:[['date','Tanggal','date'],['front','Tampak depan','photo'],['side','Tampak samping','photo'],['back','Tampak belakang','photo']],
food:[['date','Tanggal','date'],['cat','Waktu','select',['Sarapan','Makan siang','Makan malam','Camilan']],['time','Jam','time'],['name','Nama makanan','text'],['portion','Porsi','text'],['cal','Kalori (kkal, perkiraan)','number'],['pro','Protein (g)','number'],['carb','Karbo (g)','number'],['fat','Lemak (g)','number'],['photo','Foto','photo'],['note','Catatan','textarea']],
habits:[['date','Tanggal','date'],['water','Air minum (ml)','number',[0,15000]],['sleep','Tidur (jam)','number',[0,24]],['quality','Kualitas tidur (1-5)','select',['',...scale]],['steps','Langkah','number',[0,100000]],['energy','Energi (1-5)','select',['',...scale]],['stress','Stres (1-5)','select',['',...scale]],['hunger','Lapar (1-5)','select',['',...scale]],['mood','Suasana hati','select',['','Baik','Biasa','Buruk']],['recovery','Pemulihan','select',['','Pulih','Agak pegal','Lelah']]],
plan:[['day','Hari latihan','select',DAYS],['name','Nama gerakan','text'],['cat','Kategori','select',['Strength','Cardio','HIIT','Mobility','Recovery']],['sets','Set','number'],['reps','Repetisi','text'],['load','Beban (kg)','number'],['dur','Durasi (menit)','number'],['rest','Istirahat (detik)','number'],['rpe','RPE (1-10)','number',[1,10]],['note','Catatan','textarea']],
logs:[['date','Tanggal','date'],['name','Gerakan','text'],['status','Status','select',['Selesai','Sebagian','Dilewati']],['sets','Set','number'],['reps','Repetisi per set','number'],['load','Beban (kg)','number'],['dur','Durasi (menit)','number'],['rpe','RPE (1-10)','number',[1,10]],['note','Catatan','textarea']],
checkins:[['date','Tanggal','date'],['weight','Berat sekarang (kg)','number',[25,350]],['waist','Pinggang (cm)','number'],['diet','Kepatuhan diet (%)','number',[0,100]],['workout','Kepatuhan latihan (%)','number',[0,100]],['water','Rata-rata air (ml)','number'],['sleep','Rata-rata tidur (jam)','number',[0,24]],['energy','Energi (1-5)','select',['',...scale]],['hunger','Lapar (1-5)','select',['',...scale]],['mood','Suasana hati','text'],['digest','Pencernaan','text'],['challenge','Kendala minggu ini','textarea'],['comment','Komentar tambahan','textarea'],['assess','Evaluasi: penilaian minggu ini','textarea'],['progress','Evaluasi progres','textarea'],['problem','Masalah yang ditemukan','textarea'],['adjust','Penyesuaian','textarea'],['next','Target minggu depan','textarea']],
notes:[['date','Tanggal','date'],['text','Catatan','textarea']],
goals:[['start','Mulai periode','date'],['end','Selesai periode','date'],['weight','Target berat badan (kg)','number',[25,350]],['abdomen','Target lingkar perut (cm)','number',[20,250]],['waist','Target lingkar pinggang (cm)','number',[20,250]],['hip','Target lingkar pinggul (cm)','number',[20,250]],['chest','Target lingkar dada (cm)','number',[20,250]],['arm','Target lingkar lengan (cm)','number',[10,100]],['thigh','Target lingkar paha (cm)','number',[20,150]],['calf','Target lingkar betis (cm)','number',[10,100]],['bf','Target lemak tubuh (%)','number',[1,75]]],
checklist:[['text','Isi ceklis','text']],
menu:[['day','Hari','select',DAYS],['cat','Waktu','select',['Sarapan','Makan siang','Makan malam','Camilan']],['name','Nama menu','text'],['portion','Porsi','text'],['cal','Kalori (kkal, perkiraan)','number'],['pro','Protein (g)','number'],['carb','Karbo (g)','number'],['fat','Lemak (g)','number']],
done:[['date','Tanggal','date'],['items','Selesai','list']]
};
const REQUIRED={body:['date'],photos:['date'],food:['date','name'],habits:['date'],plan:['name'],logs:['date','name'],checkins:['date'],notes:['date','text'],checklist:['text'],menu:['name']};

function shrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const k=Math.min(1,900/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.75))};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u})}

function form(type,id,preset){
 const single=type==='profile'||type==='targets'||type==='goals';
 const old=single?S[type]:S[type].find(x=>x.id===id);
 const v=type==='goals'&&!(old&&old.start)?Object.assign({},old,{start:S.profile.start||iso(),end:S.profile.start?addDays(S.profile.start,34):''}):old||Object.assign({date:day},preset);
 const d=$('#dlg');
 d.innerHTML=`<form><h2>${old?'Ubah':'Isi'} data</h2>`+F[type].map(([k,l,t,o])=>{
  let h;
  if(t==='select')h=`<select name="${k}">${o.map(x=>`<option ${String(v[k]??'')===x?'selected':''}>${x}</option>`).join('')}</select>`;
  else if(t==='textarea')h=`<textarea name="${k}">${esc(v[k])}</textarea>`;
  else if(t==='photo')h=`<input type="file" accept="image/*" name="${k}">${v[k]?'<small>Foto sudah ada. Pilih lagi untuk mengganti.</small>':''}`;
  else h=`<input name="${k}" type="${t}" value="${esc(v[k])}" ${t==='number'?`step="any" min="${o?o[0]:0}" ${o?`max="${o[1]}"`:''}`:''} ${(REQUIRED[type]||[]).includes(k)?'required':''}>`;
  return `<label>${l}</label>${h}`}).join('')+`<p class="row"><button>Simpan</button><button type="button" class="alt" id="x">Batal</button></p></form>`;
 if(d.open)d.close();d.dataset.sheet='';d.showModal();$('#x').onclick=()=>d.close();
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();const el=e.target.elements,o={...(old||{})};
  try{for(const[k,,t]of F[type]){if(t==='photo'){if(el[k].files[0])o[k]=await shrink(el[k].files[0])}else o[k]=t==='number'&&el[k].value!==''?+el[k].value:el[k].value}}
  catch{return toast('Foto tidak bisa dibaca')}
  const backup=S[type];
  if(single)S[type]=o;else{o.id=old?old.id:Date.now().toString(36)+Math.random().toString(36).slice(2,6);
   let list=old?S[type].map(x=>x.id===old.id?o:x):[...S[type],o];
   if(type==='habits')list=list.filter(x=>x.id===o.id||x.date!==o.date);
   S[type]=list}
  if(await save()){d.close();render()}else S[type]=backup};
}
async function del(type,id){if(!confirm('Hapus data ini?'))return;S[type]=S[type].filter(x=>x.id!==id);await save('Terhapus');$('#dlg').open&&$('#dlg').close();render()}

/* perhitungan */
const byDate=a=>[...a].sort((x,y)=>x.date.localeCompare(y.date));
const has=v=>v!==undefined&&v!==''&&v!==null;
const avg=a=>a.length?a.reduce((s,x)=>s+ +x,0)/a.length:null;
const fmt=(v,d=1)=>v===null||v===undefined||Number.isNaN(v)?'–':(+v).toLocaleString('id-ID',{maximumFractionDigits:d});
const within=(a,n,end=iso())=>a.filter(x=>x.date>addDays(end,-n)&&x.date<=end);
const series=k=>byDate(S.body).filter(x=>has(x[k])).map(x=>[x.date,+x[k]]);
const curW=()=>series('weight').at(-1)?.[1]??(+S.profile.startW||null);
const startW=()=>+S.profile.startW||series('weight')[0]?.[1]||null;
function age(){const b=S.profile.dob;if(!b)return null;const t=iso();return +t.slice(0,4)- +b.slice(0,4)-(t.slice(5)<b.slice(5)?1:0)}
function energy(){const p=S.profile,w=curW(),a=age(),h=+p.height;const bmi=w&&h?w/(h/100)**2:null;
 const bmr=w&&h&&a!==null&&p.sex?10*w+6.25*h-5*a+(p.sex==='Laki-laki'?5:-161):null;
 const f={'Sangat ringan':1.2,'Ringan':1.375,'Sedang':1.55,'Berat':1.725,'Sangat berat':1.9}[p.activity];
 return{bmi,bmr,f,tdee:bmr&&f?bmr*f:null}}
const sum=(a,k)=>a.reduce((s,x)=>s+(+x[k]||0),0);
function foodDays(n,end){const m={};within(S.food,n,end).forEach(x=>(m[x.date]=m[x.date]||[]).push(x));return Object.entries(m).sort().map(([d,a])=>({date:d,cal:sum(a,'cal'),pro:sum(a,'pro'),carb:sum(a,'carb'),fat:sum(a,'fat')}))}
function adherence(n,end){const t=S.targets,f=foodDays(n,end),h=within(S.habits,n,end),l=within(S.logs,n,end);
 const planned=S.plan.length*n/7;
 return{
  diet:t.cal&&f.length?f.filter(d=>Math.abs(d.cal-t.cal)<=t.cal*.1).length/f.length*100:null,
  workout:planned?Math.min(100,l.reduce((s,x)=>s+(x.status==='Selesai'?1:x.status==='Sebagian'?.5:0),0)/planned*100):null,
  water:t.water?h.filter(x=>+x.water>=t.water).length/n*100:null}}
function weeklyRate(){const s=series('weight');if(s.length<2)return null;const d=(new Date(s.at(-1)[0])-new Date(s[0][0]))/864e5;return d>=7?(s.at(-1)[1]-s[0][1])/d*7:null}

/* tampilan */
function chart(pts,unit=''){if(pts.length<2)return '<p class="muted">Grafik muncul setelah ada minimal 2 data.</p>';
 const ys=pts.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys),r=hi-lo||1;
 const xy=pts.map((p,i)=>[10+i*300/(pts.length-1),95-(p[1]-lo)/r*75]);
 return `<svg viewBox="0 0 320 120" width="100%"><polyline fill="none" stroke="#e8758a" stroke-width="2.5" points="${xy.join(' ')}"/>${xy.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#a8324a"/>`).join('')}<text x="10" y="12" font-size="10">${fmt(hi)} ${unit} tertinggi · ${fmt(lo)} terendah</text><text x="10" y="115" font-size="10">${pts[0][0]}</text><text x="310" y="115" font-size="10" text-anchor="end">${pts.at(-1)[0]}</text></svg>`}
const stat=(l,v,s='')=>`<div class="card"><small>${l}</small><div class="big">${v}</div><small>${s}</small></div>`;
const bar=(l,v,t,u)=>`<div class="row" style="justify-content:space-between"><span>${l}</span><small>${fmt(v,0)} / ${t?fmt(t,0):'belum diatur'} ${u}${t?` · ${v>t?'lebih '+fmt(v-t,0):'sisa '+fmt(t-v,0)}`:''}</small></div><div class="bar ${t&&v>t?'over':''}"><i style="width:${t?Math.min(100,v/t*100):0}%"></i></div>`;
const acts=(t,id)=>`<button class="alt" data-edit="${t}:${id}">Ubah</button><button class="del" data-del="${t}:${id}">✕</button>`;
const item=(t,x,title,info,img)=>`<div class="item">${img?`<img src="${img}" alt="">`:''}<div><b>${esc(title)}</b><br><small>${esc(info)}</small></div>${acts(t,x.id)}</div>`;
const addBtn=(t,l)=>`<button data-add="${t}">+ ${l}</button>`;
const empty='<p class="muted">Belum ada data.</p>';
const dayPick=()=>`<div class="row card noprint"><button class="alt" data-day="-1">‹</button><input type="date" id="day" value="${day}" style="flex:1;width:auto"><button class="alt" data-day="1">›</button></div>`;
const opts=(a,v)=>a.map(([k,l])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(l)}</option>`).join('');

const dayName=d=>DAYS[new Date(d+'T12:00').getDay()];
const doneOn=d=>(S.done.find(x=>x.date===d)?.items||[]).filter(id=>S.checklist.some(c=>c.id===id));
function checkCard(d){const on=doneOn(d);return `<div class="card"><h2>Ceklis ${d===iso()?'hari ini':d} (${on.length}/${S.checklist.length})</h2>${S.checklist.map(c=>`<label class="row" style="flex-wrap:nowrap;font-size:16px;padding:5px 0"><input type="checkbox" data-check="${c.id}" data-date="${d}" ${on.includes(c.id)?'checked':''} style="width:22px;height:22px;flex:none"><span>${esc(c.text)}</span></label>`).join('')||empty}</div>`}

/* menu contoh per hari: sarapan, siang, malam, camilan */
const SMENU={
Senin:['2 telur rebus + 1 pisang','Nasi 1 centong, ayam panggang, tumis bayam','Ikan bakar, tahu kukus, lalapan','Pepaya 1 mangkuk'],
Selasa:['Oat 4 sdm + telur rebus','Nasi 1 centong, ikan pepes, sayur asem','Sup ayam sayur, tempe panggang','Apel 1 buah'],
Rabu:['Roti gandum 2 lembar + telur dadar sedikit minyak','Nasi 1 centong, tempe tahu bacem tanpa gula tambahan, capcay','Ayam rebus suwir, tumis buncis','Yogurt tawar'],
Kamis:['Ubi rebus + 2 telur','Gado-gado, bumbu kacang dipisah, tanpa kerupuk','Ikan kukus, sayur bening','Semangka 1 mangkuk'],
Jumat:['Oat 4 sdm + pisang + susu tawar','Nasi 1 centong, ayam bakar, lalapan','Tahu telur kukus, tumis sawi','Kacang rebus 1 genggam'],
Sabtu:['Telur orak-arik sayur + 1 buah','Soto ayam bening, nasi 1 centong','Ikan bakar, urap sedikit kelapa','Jambu biji 1 buah'],
Minggu:['Bubur ayam porsi kecil + 1 telur','Makan bebas porsi wajar, ada lauk protein dan sayur','Pepes tahu ikan, sayur bening','Pepaya 1 mangkuk']};
async function fillSample(){const id=(p,i)=>p+i+Date.now().toString(36);
 if(!S.menu.length)S.menu=Object.entries(SMENU).flatMap(([day,a],n)=>a.map((name,i)=>({id:id('m',n+'x'+i),day,cat:['Sarapan','Makan siang','Makan malam','Camilan'][i],name,portion:''})));
 await save('Menu contoh dimasukkan');render()}

/* karakter: stroberi, wajah mengikuti persentase ceklis harian */
function berry(r){const ink='#3a1620',st=`fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"`;
 const eyes=`<circle cx="-10" cy="-4" r="3" fill="${ink}"/><circle cx="10" cy="-4" r="3" fill="${ink}"/>`;
 const face=r<=.25?`${eyes}<path d="M-15-11L-6-8M15-11L6-8" ${st}/><path d="M-7 12Q0 4 7 12" ${st}/><path d="M-11 1Q-14 7-11 9Q-8 7-11 1Z" fill="#7ec8ff"/>`
 :r<=.5?`${eyes}<path d="M-6 9H6" ${st}/>`
 :r<=.75?`${eyes}<path d="M-7 6Q0 11 7 6" ${st}/>`
 :r<1?`${eyes}<path d="M-8 5Q0 15 8 5" ${st}/>`
 :`<path d="M-15-2Q-10-9-5-2M5-2Q10-9 15-2" ${st}/><path d="M-9 4Q0 21 9 4Z" fill="${ink}"/><path d="M-4 12Q0 9 4 12Q0 16-4 12Z" fill="#ff8da1"/><path d="M32-26l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM-34-20l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#ffc933"/>`;
 return `<g><path d="M0 30C-22 22-34 2-28-14-22-28-8-24 0-20 8-24 22-28 28-14 34 2 22 22 0 30Z" fill="#e8566f"/><path d="M0-19-16-30-4-27 0-38 4-27 16-30Z" fill="#5fae6b"/><circle cx="-18" cy="4" r="4" fill="#ffb3bf"/><circle cx="18" cy="4" r="4" fill="#ffb3bf"/>${face}</g>`}
/* skor kepatuhan harian: gabungan semua yang dilaporkan. [kunci,label,ikon,bobot] */
const PARTS=[['ceklis','Ceklis','✅',25],['latihan','Latihan','💪',25],['kalori','Kalori','🍽️',15],['protein','Protein','🥚',10],['air','Air','💧',10],['langkah','Langkah','👣',15]];
function dayScore(d){const t=S.targets,f=S.food.filter(x=>x.date===d),h=S.habits.find(x=>x.date===d)||{},cal=sum(f,'cal'),pro=sum(f,'pro'),w=+h.water||0,st=+h.steps||0;
 const tot=S.checklist.length,on=doneOn(d).length,ex=S.plan.filter(x=>x.day===dayName(d)&&x.name!=='Rest day');
 const fin=ex.reduce((n,x)=>{const l=logOf(x,d);return n+(l?(l.status==='Selesai'?1:l.status==='Sebagian'?.5:0):0)},0);
 const r={ceklis:tot?[on/tot,`${on}/${tot}`]:null,latihan:ex.length?[fin/ex.length,`${fmt(fin,1)}/${ex.length}`]:null,
  kalori:t.cal?[cal<=t.cal*1.1?Math.min(1,cal/t.cal):Math.max(0,1-(cal-t.cal*1.1)/t.cal),`${fmt(cal,0)}/${fmt(t.cal,0)}`]:null,
  protein:t.pro?[Math.min(1,pro/t.pro),`${fmt(pro,0)}/${t.pro} g`]:null,air:t.water?[Math.min(1,w/t.water),`${fmt(w,0)}/${fmt(t.water,0)}`]:null,langkah:t.steps?[Math.min(1,st/t.steps),`${fmt(st,0)}/${fmt(t.steps,0)}`]:null};
 const parts=PARTS.map(([k,l,i,wt])=>({k,l,i,wt,v:r[k]?r[k][0]:null,txt:r[k]?r[k][1]:''})).filter(p=>p.v!==null),W=parts.reduce((a,p)=>a+p.wt,0);
 return{parts,pct:W?Math.round(parts.reduce((a,p)=>a+p.wt*p.v,0)/W*100):0}}
function avg7(){const now=iso(),st=S.profile.start||'0000-00-00',v=[];for(let n=0;n<7;n++){const d=addDays(now,-n);if(d>=st)v.push(dayScore(d).pct)}return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null}
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
function gaps(d){const dn=doneOn(d),c=S.checklist.filter(x=>!dn.includes(x.id)).map(x=>x.text),
 w=S.plan.filter(x=>x.day===dayName(d)&&x.name!=='Rest day'&&!(logOf(x,d)&&logOf(x,d).status!=='Dilewati')).map(x=>x.name),cut=(a,n)=>a.slice(0,n).join(', ')+(a.length>n?` dan ${a.length-n} lainnya`:'');
 return c.length||w.length?`<div class="gaps"><b>Belum terpenuhi</b>${c.length?`<p>✅ Ceklis: ${esc(cut(c,4))}</p>`:''}${w.length?`<p>💪 Latihan: ${esc(cut(w,3))}</p>`:''}</div>`:'<div class="gaps"><b>Ceklis dan latihan hari itu terpenuhi semua 🎉</b></div>'}
function hero(){const now=iso(),sel=hdate>addDays(now,7)||hdate<addDays(now,-60)?now:hdate,sc=dayScore(sel),a7=avg7(),on=doneOn(sel).length,tot=S.checklist.length,r=tot?on/tot:.75,p=sc.pct,isNow=sel===now,fut=sel>now;
 const msg=p<=25?(isNow?'Yuk mulai harimu':'Hari yang berat'):p<=50?(isNow?'Lanjut, pelan-pelan saja':'Lumayan, besok lebih baik'):p<=75?(isNow?'Sudah lebih dari separuh!':'Cukup baik'):p<100?(isNow?'Tinggal sedikit lagi!':'Hari yang bagus!'):'Hebat, semua beres! ⭐';
 const title=isNow?'Kepatuhan hari ini':`Kepatuhan ${dayName(sel)}, ${+sel.slice(8)} ${MON[+sel.slice(5,7)-1]}`;
 const end=S.profile.event||(S.profile.start?addDays(S.profile.start,30):null),left=end?Math.round((new Date(end+'T12:00')-new Date(now+'T12:00'))/864e5):null;
 const week=[-3,-2,-1,0,1,2,3].map(n=>{const d=addDays(now,n),c=n<=0?dayScore(d).pct:0;return `<button class="${n?'':'today'} ${d===sel?'on':''}" data-hday="${d}">${dayName(d).slice(0,3)}<b>${+d.slice(8)}</b>${c>=80?'⭐':c>0?'•':'&nbsp;'}</button>`}).join('');
 const body=fut?`<div style="font-size:30px">🌸</div><div class="muted">${title.replace('Kepatuhan','')}</div><p><b>Belum tiba.</b><br><small>Jadwal latihan: ${esc(S.plan.filter(x=>x.day===dayName(sel)&&x.name!=='Rest day').map(x=>x.name).slice(0,4).join(', ')||'tidak ada / istirahat')}</small></p>`
 :`<div style="font-size:36px;font-weight:800;color:#d9536a;line-height:1">${p}%</div><div class="muted">${title}</div>
 <div class="ring"><svg viewBox="0 0 240 150" role="img" aria-label="${title} ${p} persen"><path d="M25 130A95 95 0 0 1 215 130" fill="none" stroke="#fbe3e7" stroke-width="20" stroke-linecap="round"/>${p?`<path d="M25 130A95 95 0 0 1 215 130" fill="none" stroke="#e8758a" stroke-width="20" stroke-linecap="round" pathLength="100" stroke-dasharray="${p} 100"/>`:''}<g transform="translate(120 98) scale(1.35)">${berry(r)}</g></svg></div>
 <b>${msg}</b><div class="muted" style="margin-bottom:4px">7 hari terakhir: ${a7===null?'–':a7+'%'}</div>
 <div class="chips">${sc.parts.map(q=>`<div class="ind ${q.v>=1?'ok':q.v>=.5?'mid':''}"><span>${q.i} ${q.l}${q.v>=1?' ✓':''}</span><b>${q.txt}</b><div class="bar"><i style="width:${Math.round(q.v*100)}%"></i></div></div>`).join('')}</div>
 ${isNow?'':gaps(sel)+`<p><button class="alt" data-goday="${sel}">Isi atau ubah data hari itu</button></p>`}
 <small>Skor: ceklis 25%, latihan 25%, kalori 15%, langkah 15%, protein 10%, air 10%. Bagian tanpa target atau tanpa jadwal tidak dihitung.</small>`;
 return `<div class="hero"><h1>Semangat${S.profile.name?', '+esc(S.profile.name):''}! 🌸</h1>${left>0?`<span class="chip">🎀 ${left} hari lagi menuju acaramu</span>`:left===0?'<span class="chip">🎉 Hari acaramu!</span>':''}
 <div class="week">${week}</div><div class="panel">${body}</div></div>`}

/* program dari PDF "Program Latihan 16 Des 2026 - 20 Jan 2027". [hari,gerakan,kategori,set,repetisi,beban,menit,catatan] */
const REST60='Istirahat 60-90 detik, sisakan 2-3 repetisi.',DB='Dumbbell 2 atau 3 kg sesuai kemampuan.',UP='Naik ke 3 set mulai minggu ke-2 jika pulih dan teknik baik.';
const WARM=d=>[d,'Pemanasan 5-7 menit','Mobility','','','',6,'Jalan ringan/marching, putar bahu, gerak pinggul, squat tanpa beban.'],COOL=d=>[d,'Pendinginan 3-5 menit','Recovery','','','',4,''];
const PDFPLAN=[
WARM('Senin'),['Senin','Goblet squat','Strength',2,'12',2,'',REST60+' '+DB+' '+UP],['Senin','Dumbbell Romanian deadlift','Strength',2,'12',2,'',DB],['Senin','Glute bridge','Strength',2,'15','','',''],['Senin','Dumbbell shoulder press','Strength',2,'12',2,'',DB],['Senin','Standing march','Strength',2,'45 detik','','',''],['Senin','Dead bug','Strength',2,'10 per sisi','','',''],COOL('Senin'),
['Selasa','Treadmill','Cardio','','','',30,'Ikuti kartu "Minggu ini" di halaman Latihan. Napas meningkat tapi masih bisa bicara.'],
WARM('Rabu'),['Rabu','Dumbbell bent-over row','Strength',3,'12',2,'',REST60+' '+DB],['Rabu','Dumbbell bicep curl','Strength',2,'12',2,'',DB],['Rabu','Dumbbell tricep extension','Strength',2,'12',2,'',DB],['Rabu','Dumbbell lateral raise','Strength',2,'12',2,'',DB],['Rabu','Bird dog','Strength',2,'10 per sisi','','',''],['Rabu','Plank','Strength',2,'20-30 detik','','',''],COOL('Rabu'),
['Kamis','Jalan santai + mobility','Recovery','','','',30,'Recovery aktif.'],
WARM('Jumat'),['Jumat','Dumbbell sumo squat','Strength',2,'12',2,'',REST60+' '+DB+' '+UP],['Jumat','Reverse lunge','Strength',2,'10 per sisi','','',''],['Jumat','Glute bridge','Strength',3,'15','','',''],['Jumat','Side-lying leg raise','Strength',2,'15 per sisi','','',''],['Jumat','Calf raise','Strength',2,'15','','',''],['Jumat','Bird dog','Strength',2,'10 per sisi','','',''],COOL('Jumat'),
['Sabtu','Treadmill','Cardio','','','',35,'Ikuti kartu "Minggu ini" di halaman Latihan.'],
['Minggu','Rest day','Recovery','','','','','Pemulihan penuh.']];
/* tahapan 5 minggu: [mulai,selesai,fokus,catatan,durasi,kecepatan,incline] */
const PHASES=[['2026-12-16','2026-12-22','Adaptasi','Pelajari teknik dan bangun rutinitas.','25-30 menit','3,5-4 km/jam','0-2%'],['2026-12-23','2026-12-29','Konsistensi','Tambah set/repetisi bila pulih baik.','30-35 menit','4-4,5 km/jam','2-3%'],['2026-12-30','2027-01-05','Progres bertahap','Tingkatkan kualitas gerakan dan durasi.','30-35 menit','4-4,5 km/jam','2-3%'],['2027-01-06','2027-01-12','Konsistensi','Pertahankan latihan dan pola makan.','35-40 menit','4-4,5 km/jam','3-4%'],['2027-01-13','2027-01-20','Evaluasi','Bandingkan berat, lingkar, foto, dan kebugaran.','35-40 menit','4-4,5 km/jam','3-4%']];
const MEASURE=['2026-12-16','2026-12-23','2026-12-30','2027-01-06','2027-01-13','2027-01-20'];
function phaseCard(d){const i=PHASES.findIndex(p=>d>=p[0]&&d<=p[1]),p=PHASES[i];
 if(!p)return `<div class="card"><h2>Program 16 Des - 20 Jan</h2><small>${d<PHASES[0][0]?'Program dimulai 16 Desember 2026.':'Program 5 minggu sudah selesai. Waktunya evaluasi.'}</small></div>`;
 return `<div class="card"><h2>Minggu ${i+1} dari 5: ${p[2]}</h2><small>${p[0]} s.d. ${p[1]} · ${p[3]}</small><p><b>Treadmill:</b> ${p[4]} · ${p[5]} · incline ${p[6]}<br><small>Contoh 30 menit: 5 menit pemanasan (±3 km/jam), 20 menit jalan cepat, 5 menit pendinginan. Pegangan hanya untuk keseimbangan. Skipping dan pull-up tidak wajib.</small></p></div>`}
async function applyPdf(){if(S.plan.length&&!confirm('Ganti program latihan sekarang dengan program dari PDF? Riwayat latihan tetap aman.'))return;
 const id=Date.now().toString(36);S.plan=PDFPLAN.map(([day,name,cat,sets,reps,load,dur,note],i)=>({id:'p'+i+id,day,name,cat,sets,reps,load,dur,rest:'',rpe:'',note}));
 S.targets=Object.assign({water:2500,steps:5000},S.targets,{cal:1450,pro:110,carb:140,fat:50});
 S.goals=Object.assign({start:'2026-12-16',end:'2027-01-20'},S.goals);const p=S.profile;p.start='2026-12-16';p.height=p.height||155;p.sex=p.sex||'Perempuan';p.targetW=p.targetW||72;p.event=p.event||'2027-01-11';
 for(const t of ['Tidur 7-9 jam','Sayur dan buah'])if(!S.checklist.some(c=>c.text===t))S.checklist.push({id:'c'+Date.now().toString(36)+S.checklist.length,text:t});
 await save('Program dari PDF dimasukkan');render()}

/* ilustrasi gerakan: figur sederhana buatan sendiri, tampak samping/depan */
const dumb=(x,y,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r})" stroke="#4a2b33" stroke-linecap="round"><path d="M-5 0H5" stroke-width="2.5"/><path d="M-5-4V4M5-4V4" stroke-width="3.5"/></g>`;
const STAND=['50,44 45,58 44,71','50,44 55,58 56,71'];
const POSE={
goblet:{h:[46,19],t:'46,27 34,46',l:['34,46 56,48 52,70'],a:['46,28 52,38 58,34'],p:dumb(58,34,90)},
rdl:{h:[67,25],t:'60,30 38,36',l:['38,36 40,54 40,70'],a:['60,31 60,52'],p:dumb(60,54)},
bridge:{h:[13,63],t:'22,66 46,48',l:['46,48 62,48 66,70'],a:['22,66 40,68']},
shoulder:{h:[50,12],t:'50,22 50,44',l:STAND,a:['50,25 60,24 60,9','50,25 40,24 40,9'],p:dumb(60,8)+dumb(40,8)},
march:{h:[50,12],t:'50,22 50,44',l:['50,44 63,50 61,64','50,44 48,58 48,71'],a:['50,25 42,33 47,39','50,25 58,32 63,27']},
deadbug:{h:[12,65],t:'21,66 44,66',l:['44,66 44,46 62,46','44,66 72,66'],a:['21,66 21,45']},
bentrow:{h:[65,24],t:'58,28 34,34',l:['34,34 36,54 34,70'],a:['58,29 48,38 50,50'],p:dumb(50,52)},
curl:{h:[50,12],t:'50,22 50,44',l:STAND,a:['50,25 52,38 62,30','50,25 46,38 46,50'],p:dumb(63,29,70)+dumb(46,52)},
tricep:{h:[44,14],t:'50,24 50,44',l:STAND,a:['50,26 58,9 66,16'],p:dumb(67,17,90)},
lateral:{h:[50,12],t:'50,22 50,44',l:['50,44 45,58 44,71','50,44 55,58 56,71'],a:['50,25 72,27','50,25 28,27'],p:dumb(74,27,90)+dumb(26,27,90)},
birddog:{h:[21,36],t:'30,40 54,40',l:['54,40 54,60 46,68','54,40 76,40'],a:['30,40 30,66','30,40 8,38']},
plank:{h:[12,48],t:'20,52 74,66',l:[],a:['22,53 22,66 12,66']},
sumo:{h:[50,16],t:'50,27 50,48',l:['50,48 30,56 24,71','50,48 70,56 76,71'],a:['50,29 50,50'],p:dumb(50,53)},
lunge:{h:[50,15],t:'50,25 50,46',l:['50,46 62,54 62,70','50,46 44,60 30,68'],a:['50,28 60,36 54,44']},
sidelying:{h:[12,59],t:'20,62 48,62',l:['48,62 72,66','48,62 72,46'],a:['20,62 30,52 42,56']},
calf:{h:[50,12],t:'50,22 50,44',l:['50,44 45,58 45,67','50,44 55,58 55,67'],a:['50,25 46,36 46,46','50,25 54,36 54,46'],p:'<path d="M74 54V36M68 42L74 36L80 42" fill="none" stroke="#e8758a" stroke-width="2.5" stroke-linecap="round"/>'},
treadmill:{h:[40,13],t:'40,22 38,44',l:['38,44 50,52 52,64','38,44 28,56 20,64'],a:['40,24 50,32 56,28','40,24 32,34 26,30'],p:'<rect x="8" y="66" width="76" height="6" rx="3" fill="#4a2b33"/><path d="M84 70V34" stroke="#4a2b33" stroke-width="3"/><rect x="76" y="27" width="16" height="9" rx="3" fill="#4a2b33"/>'},
walk:{h:[45,12],t:'45,22 45,44',l:['45,44 55,57 57,71','45,44 37,58 33,71'],a:['45,25 53,36 55,45','45,25 37,36 35,45'],p:'<path d="M80 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffc933"/>'},
warm:{h:[50,12],t:'50,22 50,44',l:STAND,a:['50,25 72,27','50,25 28,27'],p:'<path d="M75 16A8 8 0 1 1 73 33M25 16A8 8 0 1 0 27 33" fill="none" stroke="#e8758a" stroke-width="2.5" stroke-linecap="round"/>'},
cool:{h:[50,14],t:'50,24 50,44',l:STAND,a:['50,26 53,13 54,3','50,26 47,13 54,3']},
rest:{h:[14,57],t:'22,59 52,59',l:['52,59 74,61'],a:['22,59 34,61'],p:'<rect x="6" y="63" width="82" height="7" rx="3" fill="#f7cdd5"/><text x="62" y="32" font-size="13" font-weight="700" fill="#e8758a">z</text><text x="74" y="21" font-size="10" font-weight="700" fill="#e8758a">z</text>'},
def:{p:'<g transform="translate(50 40) scale(3.4)"><path d="M-5 0H5" stroke="#4a2b33" stroke-width="2.5" stroke-linecap="round"/><path d="M-5-4V4M5-4V4" stroke="#e8566f" stroke-width="3.5" stroke-linecap="round"/></g>'}};
const ARTKEY=[['goblet','goblet'],['romanian','rdl'],['glute bridge','bridge'],['shoulder press','shoulder'],['march','march'],['dead bug','deadbug'],['bent-over','bentrow'],['bicep','curl'],['tricep','tricep'],['lateral','lateral'],['bird dog','birddog'],['plank','plank'],['sumo','sumo'],['lunge','lunge'],['side-lying','sidelying'],['calf','calf'],['treadmill','treadmill'],['jalan','walk'],['pemanasan','warm'],['pendinginan','cool'],['rest','rest']];
function art(name){const n=String(name).toLowerCase(),k=(ARTKEY.find(([w])=>n.includes(w))||[])[1],P=POSE[k]||POSE.def;
 const ln=(pts,c,w)=>`<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
 return `<svg viewBox="0 0 100 80" role="img" aria-label="${esc(name)}"><path d="M8 73H92" stroke="#f3c4cc" stroke-width="2.5" stroke-linecap="round"/>${(P.l||[]).map(p=>ln(p,'#e8566f',6)).join('')}${P.t?ln(P.t,'#e8566f',7):''}${P.h?`<circle cx="${P.h[0]}" cy="${P.h[1]}" r="6" fill="#e8566f"/>`:''}${(P.a||[]).map(p=>ln(p,'#f08aa0',5)).join('')}${P.p||''}</svg>`}

/* target tubuh (body goals) dalam periode yang dipilih */
const GOALS=[['weight','⚖️','Berat','kg'],['abdomen','🎯','Lingkar perut','cm'],['waist','📏','Pinggang','cm'],['hip','📐','Pinggul','cm'],['chest','👚','Dada','cm'],['arm','💪','Lengan','cm'],['thigh','🦵','Paha','cm'],['calf','🦶','Betis','cm'],['bf','💧','Lemak tubuh','%']];
const avgOf=a=>{const v=a.filter(has).map(Number);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null};
const gTarget=k=>{const v=S.goals[k];return has(v)?+v:(k==='weight'&&S.profile.targetW?+S.profile.targetW:null)};
function mSeries(k){const f=e=>k==='arm'?avgOf([e.armL,e.armR]):k==='thigh'?avgOf([e.thighL,e.thighR]):(has(e[k])?+e[k]:null);return byDate(S.body).map(e=>[e.date,f(e)]).filter(x=>x[1]!==null)}
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
function goalInfo(k){const tg=gTarget(k);if(tg===null)return null;const ser=mSeries(k),st=S.goals.start||S.profile.start||'',end=S.goals.end||'',td=iso();
 const before=ser.filter(x=>x[0]<=st),base=before.length?before.at(-1)[1]:ser.length?ser[0][1]:(k==='weight'&&S.profile.startW?+S.profile.startW:null),now=ser.length?ser.at(-1)[1]:base;
 const ratio=base===null?null:base===tg?1:Math.max(0,Math.min(1,(base-now)/(base-tg))),tot=st&&end?dayDiff(st,end)+1:null,el=tot?Math.max(0,Math.min(tot,dayDiff(st,td)+1)):null,exp=tot?el/tot:null;
 let status;if(ratio===null)status='Isi ukuran awal';else if(ratio>=1)status='Tercapai 🎉';else if(st&&td<st)status='Belum mulai';else if(end&&td>end)status='Periode selesai';else if(exp===null||ratio>=exp-.1)status='Sesuai jalur';else status='Perlu dikejar';
 return{k,tg,base,now,ratio,status,tot,el,left:tot?tot-el:null,st,end,ser}}
function goalsCard(){const g=S.goals,infos=GOALS.map(([k])=>goalInfo(k)).filter(Boolean);
 if(!infos.length)return `<div class="card"><h2>Target tubuh 🎯</h2><p>Tentukan body goals dan jangka waktunya.</p><button data-add="goals">Atur target tubuh</button></div>`;
 const f=d=>d?`${+d.slice(8)} ${MON[+d.slice(5,7)-1]}`:'',i0=infos[0];
 return `<div class="card"><h2>Target tubuh 🎯</h2><small>${f(g.start)}${g.end?' – '+f(g.end):''}${i0.tot?` · hari ke ${i0.el}/${i0.tot} · sisa ${i0.left} hari`:''}</small><div class="tiles" style="margin-top:10px">${infos.map(i=>{const m=GOALS.find(x=>x[0]===i.k);return `<button class="tile ${i.ratio>=1?'done':''}" data-goal="${i.k}"><span>${m[1]} <small>${m[2]}</small></span><b>${i.now===null?'–':fmt(i.now)} → ${fmt(i.tg)} ${m[3]}</b><div class="bar" style="width:100%;margin:2px 0"><i style="width:${Math.round((i.ratio||0)*100)}%"></i></div><small>${i.status}</small></button>`}).join('')}</div><p><button class="alt" data-add="goals">Ubah target tubuh</button></p></div>`}
function openGoal(k){const i=goalInfo(k),m=GOALS.find(x=>x[0]===k);if(!i)return;const u=m[3],rem=i.now===null?null:i.ratio>=1?0:Math.abs(i.now-i.tg),wk=i.left>0?i.left/7:null,sr=i.ser;
 const days=sr.length>1?dayDiff(sr[0][0],sr.at(-1)[0]):0,pace=days>=7?(sr.at(-1)[1]-sr[0][1])/(days/7):null;
 sheet(`<h2>${m[1]} ${m[2]}</h2><small>${i.status}</small>${kv('Awal',i.base===null?'':fmt(i.base)+' '+u)}${kv('Sekarang',i.now===null?'':fmt(i.now)+' '+u)}${kv('Target',fmt(i.tg)+' '+u)}${kv('Sisa',rem===null?'':rem===0?'Tercapai':fmt(rem)+' '+u)}${kv('Perlu per minggu',rem&&wk?fmt(rem/wk,2)+' '+u+' per minggu':'')}${kv('Tempo sejauh ini',pace===null?'':(pace>0?'+':'')+fmt(pace,2)+' '+u+' per minggu')}${i.ratio!==null?`<div class="bar" style="margin-top:10px"><i style="width:${Math.round(i.ratio*100)}%"></i></div><small>${Math.round(i.ratio*100)}% menuju target</small>`:''}<p class="row"><button data-add="body">Catat ukuran</button><button class="alt" data-add="goals">Ubah target</button><button class="alt" data-close>Tutup</button></p>`)}

const CATS=['Sarapan','Makan siang','Makan malam','Camilan'],CATICON={'Sarapan':'🌅','Makan siang':'☀️','Makan malam':'🌙','Camilan':'🍎'},EXICON={Strength:'💪',Cardio:'🏃‍♀️',HIIT:'⚡',Mobility:'🧘‍♀️',Recovery:'🌿'},WEEK=['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
const logOf=(x,d)=>S.logs.find(l=>l.date===d&&l.name===x.name),eaten=(m,d)=>S.food.some(f=>f.date===d&&f.name===m.name&&f.cat===m.cat),phaseOf=d=>PHASES.find(p=>d>=p[0]&&d<=p[1]);
const exInfo=(x,d)=>{const ph=x.name==='Treadmill'&&phaseOf(d);return ph?`${ph[4]} · ${ph[5]} · incline ${ph[6]}`:[x.sets?x.sets+'×'+(x.reps||'-'):x.reps,x.load?x.load+' kg':'',x.dur?x.dur+' mnt':''].filter(Boolean).join(' · ')};
const kv=(k,v)=>v?`<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>`:'';
function sheet(h){const d=$('#dlg');if(d.open)d.close();d.dataset.sheet='1';d.innerHTML=h;d.showModal()}
function exTiles(d){const list=S.plan.filter(x=>x.day===dayName(d));
 if(!list.length)return `<p class="muted">${S.plan.length?'Tidak ada jadwal hari ini.':'Belum ada program latihan.'}</p>`;
 return `<div class="tiles">${list.map(x=>{const lg=logOf(x,d),ok=lg&&lg.status!=='Dilewati';return `<button class="tile ${ok?'done':''}" data-ex="${x.id}" data-date="${d}"><div class="art">${art(x.name)}</div><b>${esc(x.name)}</b><small>${esc(exInfo(x,d))}</small>${lg?`<span class="tick">${ok?'✓ ':''}${lg.status}</span>`:''}</button>`}).join('')}</div>`}
function homeWorkout(){const d=iso(),list=S.plan.filter(x=>x.day===dayName(d)),fin=list.filter(x=>{const l=logOf(x,d);return l&&l.status!=='Dilewati'}).length;
 return `<div class="card"><h2>Latihan hari ini · ${dayName(d)}${list.length?` (${fin}/${list.length})`:''}</h2>${exTiles(d)}<small>Ketuk kotak untuk detail dan mencatat.</small></div>`}
function menuTiles(dn,d){const list=S.menu.filter(x=>x.day===dn).sort((a,b)=>CATS.indexOf(a.cat)-CATS.indexOf(b.cat));
 if(!list.length)return '<p class="muted">Belum ada menu untuk hari ini.</p>';
 return `<div class="tiles">${list.map(m=>{const ok=eaten(m,d);return `<button class="tile ${ok?'done':''}" data-menuitem="${m.id}" data-date="${d}"><span>${CATICON[m.cat]||'🍽️'} <small>${esc(m.cat)}</small></span><b>${esc(m.name)}</b>${m.cal?`<small>${fmt(+m.cal,0)} kkal</small>`:''}${ok?'<span class="tick">✓ sudah dicatat</span>':''}</button>`}).join('')}</div>`}
function weekTiles(kind){const td=dayName(iso());return `<div class="tiles week">${WEEK.map(n=>{const l=S[kind].filter(x=>x.day===n);let ic='🍽️';if(kind==='plan'){const c={};l.forEach(x=>c[x.cat]=(c[x.cat]||0)+1);ic=EXICON[Object.keys(c).sort((a,b)=>c[b]-c[a])[0]]||'📅'}
 return `<button class="tile ${n===td?'today':''}" data-wk="${kind}:${n}"><span style="font-size:20px">${ic}</span><b>${n.slice(0,3)}</b><small>${l.length} ${kind==='plan'?'gerakan':'menu'}</small></button>`}).join('')}</div>`}
function openEx(id,date){const x=S.plan.find(p=>p.id===id);if(!x)return;const lg=logOf(x,date);
 sheet(`<h2>${esc(x.name)}</h2><small>${x.day} · ${esc(x.cat)}</small><div class="art" style="margin:10px 0">${art(x.name)}</div>${kv('Set × repetisi',x.sets?x.sets+' × '+(x.reps||'-'):x.reps)}${kv('Beban',x.load?x.load+' kg':'')}${kv('Durasi',x.dur?x.dur+' menit':'')}${kv('Istirahat',x.rest?x.rest+' detik':'')}${kv('RPE',x.rpe)}${x.name==='Treadmill'&&phaseOf(date)?kv('Target minggu ini',exInfo(x,date)):''}${x.note?`<p>${esc(x.note)}</p>`:''}${lg?`<p><b>Status: ${lg.status}</b></p>`:''}<p class="row">${lg?`<button data-edit="logs:${lg.id}">Ubah catatan</button>`:`<button data-log="${x.id}">Catat selesai</button>`}<button class="alt" data-edit="plan:${x.id}">Ubah gerakan</button><button class="alt" data-close>Tutup</button></p>`)}
function openMenu(id,date){const m=S.menu.find(x=>x.id===id);if(!m)return;const ok=eaten(m,date);
 sheet(`<h2>${CATICON[m.cat]||'🍽️'} ${esc(m.name)}</h2><small>${m.day} · ${esc(m.cat)}</small>${kv('Porsi',m.portion)}${kv('Kalori',m.cal?fmt(+m.cal,0)+' kkal (perkiraan)':'')}${kv('Protein',m.pro?m.pro+' g':'')}${kv('Karbo',m.carb?m.carb+' g':'')}${kv('Lemak',m.fat?m.fat+' g':'')}${!m.cal&&!m.pro?'<p class="muted">Kalori belum diisi. Isi perkiraannya saat mencatat, atau ketuk Ubah menu.</p>':''}<p class="row">${ok?'<b>✓ Sudah dicatat hari ini</b>':`<button data-eat="${m.id}">Catat sudah makan</button>`}<button class="alt" data-edit="menu:${m.id}">Ubah menu</button><button class="del" data-del="menu:${m.id}">Hapus</button><button class="alt" data-close>Tutup</button></p>`)}
function openDay(kind,dn){const list=S[kind].filter(x=>x.day===dn);if(kind==='menu')list.sort((a,b)=>CATS.indexOf(a.cat)-CATS.indexOf(b.cat));
 sheet(`<h2>${kind==='plan'?'Program':'Menu'} ${dn}</h2>${list.map(x=>kind==='plan'?item('plan',x,x.name,[x.cat,exInfo(x,'')].filter(Boolean).join(' · ')):item('menu',x,x.name,x.cat)).join('')||empty}<p class="row"><button data-add="${kind}" data-mday="${dn}">+ Tambah</button><button class="alt" data-close>Tutup</button></p>`)}

const V={
home(){const e=energy(),t=S.targets,f=S.food.filter(x=>x.date===iso()),h=S.habits.find(x=>x.date===iso())||{},a=adherence(7),w=curW(),s=startW(),r=weeklyRate();
 const last=byDate(S.checkins).at(-1),due=!last||last.date<=addDays(iso(),-7);
 return `${hero()}
 ${goalsCard()}
 ${!S.profile.height?'<div class="card">Mulai dengan mengisi <b>Profil</b> dan <b>Target</b> di menu Lainnya.</div>':''}
 ${due?'<div class="card">⏰ Check-in mingguan belum diisi.</div>':''}
 ${MEASURE.includes(iso())&&!S.body.some(x=>x.date===iso())?'<div class="card">📏 <b>Hari ukur!</b> Ukur pagi sebelum makan dengan pita yang sama, lalu catat di menu Tubuh.'+(iso()==='2026-12-16'||iso()==='2027-01-20'?' Hari ini juga foto depan, samping, belakang.':'')+'</div>':''}
 ${!S.plan.some(x=>x.name==='Goblet squat')?'<div class="card"><h2>Program 16 Des - 20 Jan 🎀</h2><p>Jadwal latihan, target nutrisi, dan panduan treadmill dari PDF-mu.</p><button data-pdfprog>Masukkan program PDF</button></div>':''}
 ${!S.menu.length?'<div class="card"><h2>Menu contoh</h2><p>Menu 7 hari tanpa alat dan tanpa bahan mahal. Bisa kamu ubah.</p><button data-sample>Pakai menu contoh</button></div>':''}
 ${checkCard(iso())}
 ${homeWorkout()}
 <div class="grid">${stat('Berat sekarang',fmt(w)+' kg','Target '+fmt(S.profile.targetW||null)+' kg')}${stat('Perubahan',w&&s?(w>s?'+':'')+fmt(w-s)+' kg':'–',r===null?'butuh data ≥ 7 hari':fmt(r,2)+' kg/minggu')}${stat('BMI',fmt(e.bmi),'indikator skrining, bukan diagnosis')}${stat('TDEE',fmt(e.tdee,0),'BMR '+fmt(e.bmr,0)+' kkal')}</div>
 <div class="card"><h2>Air & langkah 💧</h2>${bar('Air',+h.water||0,t.water,'ml')}${bar('Langkah',+h.steps||0,t.steps,'')}<div class="row"><button data-water="250" data-today="1">+ 250 ml air</button><button data-steps="1000" data-today="1">+ 1.000 langkah</button><button class="alt" data-stepset data-today="1">Isi total langkah</button></div></div>
 <div class="card"><h2>Kepatuhan 7 hari</h2>Diet: <b>${fmt(a.diet,0)}%</b> · Latihan: <b>${fmt(a.workout,0)}%</b> · Air: <b>${fmt(a.water,0)}%</b><br><small>Diet = hari tercatat dengan kalori ±10% dari target. Latihan = sesi selesai (sebagian dihitung ½) dibanding jadwal saat ini. Air = hari mencapai target dari 7 hari.</small></div>
 <div class="card"><h2>Grafik berat</h2>${chart(series('weight'),'kg')}</div>`},

body(){let h=`<h1>Tubuh</h1><div class="row noprint"><button class="${sub==='ukur'?'':'alt'}" data-sub="ukur">Ukuran</button><button class="${sub==='foto'?'':'alt'}" data-sub="foto">Foto progres</button></div><br>`;
 if(sub==='foto'){const p=byDate(S.photos);if(cmp.some(id=>!p.find(x=>x.id===id))||!cmp.length)cmp=p.length?[p[0].id,p.at(-1).id]:[];
  const shots=x=>`<div class="photos">${['front','side','back'].map((k,i)=>x[k]?`<img src="${x[k]}" alt="${['depan','samping','belakang'][i]}">`:'<div></div>').join('')}</div>`;
  return h+addBtn('photos','Unggah foto')+`<p><small>Foto hanya tersimpan di perangkat ini.</small></p>`+
  (p.length>1?`<div class="card"><h2>Sebelum vs sesudah</h2>${[0,1].map(i=>`<select data-cmp="${i}">${opts(p.map(x=>[x.id,x.date]),cmp[i])}</select>${shots(p.find(x=>x.id===cmp[i]))}`).join('<br>')}</div>`:'')+
  `<div class="card"><h2>Linimasa</h2>${[...p].reverse().map(x=>`<div class="row"><b style="flex:1">${x.date}</b>${acts('photos',x.id)}</div>${shots(x)}<br>`).join('')||empty}</div>`}
 const m=F.body.slice(1),comp=(n)=>{const now=avg(within(series(metric).map(([date,v])=>({date,v})),n).map(x=>x.v)),prev=avg(within(series(metric).map(([date,v])=>({date,v})),n,addDays(iso(),-n)).map(x=>x.v));return `${fmt(now)} vs ${fmt(prev)}${now!==null&&prev!==null?` (${now>prev?'+':''}${fmt(now-prev)})`:''}`};
 const s=series('weight'),tw=+S.profile.targetW,sw=startW(),pr=tw&&sw&&tw!==sw&&s.length?Math.max(0,Math.min(100,(sw-s.at(-1)[1])/(sw-tw)*100)):null;
 return h+addBtn('body','Catat ukuran')+`<br><br>
 ${goalsCard()}<div class="card"><h2>Awal vs terbaru</h2><table><tr><th></th><th>Awal</th><th>Terbaru</th><th>Selisih</th></tr>${m.map(([k,l])=>{const a=series(k);if(!a.length)return '';const d=a.at(-1)[1]-a[0][1];return `<tr><td>${l.replace(/ \(.*/,'')}</td><td>${fmt(a[0][1])}</td><td>${fmt(a.at(-1)[1])}</td><td>${d>0?'+':''}${fmt(d)}</td></tr>`}).join('')}</table>${pr!==null?`<p>Menuju target berat: <b>${fmt(pr,0)}%</b></p>`:''}</div>
 <div class="card"><h2>Grafik</h2><select id="metric">${opts(m.map(([k,l])=>[k,l]),metric)}</select>${chart(series(metric))}<small>Rata-rata 7 hari ini vs sebelumnya: ${comp(7)}<br>30 hari ini vs sebelumnya: ${comp(30)}</small></div>
 <div class="card"><h2>Riwayat</h2>${byDate(S.body).reverse().map(x=>item('body',x,x.date,`${has(x.weight)?x.weight+' kg':''} ${has(x.waist)?'· pinggang '+x.waist+' cm':''}`)).join('')||empty}</div>`},

food(){const f=S.food.filter(x=>x.date===day),t=S.targets;
 return `<h1>Makan</h1>${dayPick()}<div class="card">${bar('Kalori',sum(f,'cal'),t.cal,'kkal')}${bar('Protein',sum(f,'pro'),t.pro,'g')}${bar('Karbo',sum(f,'carb'),t.carb,'g')}${bar('Lemak',sum(f,'fat'),t.fat,'g')}<small>Semua angka nutrisi adalah perkiraan yang kamu isi sendiri dan bisa diubah.</small></div>${addBtn('food','Tambah makanan')}<br><br>
 <div class="card"><h2>Menu ${dayName(day)}</h2>${menuTiles(dayName(day),day)}<small>Ketuk kotak untuk detail dan mencatat.</small></div>
 <div class="card"><h2>Atur menu mingguan</h2>${weekTiles('menu')}<p><small>Ketuk hari untuk melihat, mengubah, atau menambah menu.</small></p>${addBtn('menu','Tambah menu')}</div>
 ${F.food[1][3].map(c=>`<div class="card"><h2>${c}</h2>${f.filter(x=>x.cat===c).map(x=>item('food',x,x.name,`${x.time||''} ${x.portion||''} · ${fmt(+x.cal||0,0)} kkal · P${x.pro||0} K${x.carb||0} L${x.fat||0} ${x.note||''}`,x.photo)).join('')||empty}</div>`).join('')}
 <div class="card"><h2>Kalori 14 hari</h2>${chart(foodDays(14).map(d=>[d.date,d.cal]),'kkal')}</div>`},

gym(){const names=[...new Set(S.logs.map(x=>x.name))];if(!names.includes(exName))exName=names[0]||'';
 const today=DAYS[new Date(day+'T12:00').getDay()];
 return `<h1>Latihan</h1>${dayPick()}${phaseCard(day)}<div class="card"><h2>Jadwal ${today}</h2>${exTiles(day)}<p>${addBtn('logs','Latihan di luar jadwal')}</p></div>
 <div class="card"><h2>Program mingguan</h2>${weekTiles('plan')}<p><small>Ketuk hari untuk melihat, mengubah, atau menambah gerakan.</small></p>${addBtn('plan','Tambah ke program')}</div>
 <div class="card"><h2>Peningkatan beban</h2>${names.length?`<select id="ex">${opts(names.map(n=>[n,n]),exName)}</select>`:''}${chart(byDate(S.logs).filter(x=>x.name===exName&&x.status!=='Dilewati'&&has(x.load)).map(x=>[x.date,+x.load]),'kg')}</div>
 <div class="card"><h2>Riwayat</h2>${byDate(S.logs).reverse().slice(0,50).map(x=>item('logs',x,x.name,`${x.date} · ${x.status} · ${x.sets||'-'}×${x.reps||'-'} · ${x.load||0} kg ${x.note||''}`)).join('')||empty}</div>`},

day(){const h=S.habits.find(x=>x.date===day),w=within(S.habits,7,day),m=(k,d=1)=>fmt(avg(w.filter(x=>has(x[k])).map(x=>x[k])),d);
 return `<h1>Kebiasaan harian</h1>${dayPick()}${checkCard(day)}
 <div class="card"><h2>Atur ceklis</h2>${S.checklist.map(c=>item('checklist',c,c.text,'')).join('')}<br>${addBtn('checklist','Tambah poin')}</div>
 <div class="card"><h2>Ceklis 7 hari</h2>${[6,5,4,3,2,1,0].map(n=>{const d=addDays(day,-n);return `<div class="row" style="justify-content:space-between"><span>${dayName(d)}, ${d}</span><b>${doneOn(d).length}/${S.checklist.length}</b></div>`}).join('')}</div><div class="card">${h?F.habits.slice(1).map(([k,l])=>`<div class="row" style="justify-content:space-between"><span>${l}</span><b>${esc(h[k]||'–')}</b></div>`).join('')+`<br>${acts('habits',h.id)}`:addBtn('habits','Isi hari ini')}</div>
 ${h||S.targets.water?`<div class="card noprint"><div class="row"><button data-water="250">+ 250 ml air</button><button data-steps="1000">+ 1.000 langkah</button><button class="alt" data-stepset>Isi total langkah</button></div></div>`:''}
 <div class="card"><h2>Rata-rata 7 hari</h2>Air ${m('water',0)} ml · Tidur ${m('sleep')} jam · Kualitas ${m('quality')} · Langkah ${m('steps',0)}<br>Energi ${m('energy')} · Stres ${m('stress')} · Lapar ${m('hunger')}</div>`},

more(){if(mv==='report')return reportPage();const e=energy(),t=S.targets,last=byDate(S.checkins).at(-1);
 const T=(ic,ti,sub,attr)=>`<button class="tile" ${attr}><span style="font-size:28px;line-height:1">${ic}</span><b>${ti}</b><small>${esc(sub)}</small></button>`;
 return `<h1>Lainnya</h1>
 <div class="grid">${stat('BMI',fmt(e.bmi),'skrining, bukan diagnosis')}${stat('BMR',e.bmr?fmt(e.bmr,0)+' kkal':'–','Mifflin-St Jeor')}${stat('TDEE',e.tdee?fmt(e.tdee,0)+' kkal':'–','faktor aktivitas '+(e.f??'–'))}${stat('Umur',age()??'–','tahun')}</div>
 ${goalsCard()}
 <div class="tiles">
 ${T('👤','Profil & asesmen','Data diri, tujuan, gaya hidup','data-add="profile"')}
 ${T('🍽️','Target harian',t.cal?fmt(t.cal,0)+' kkal · protein '+(t.pro||'–')+' g':'belum diatur','data-add="targets"')}
 ${T('🎯','Target tubuh','Berat dan lingkar tubuh + periode','data-add="goals"')}
 ${T('📝','Check-in mingguan',last?'Terakhir '+last.date:'belum ada','data-more="checkin"')}
 ${T('📊','Laporan','Mingguan dan bulanan, bisa dicetak','data-mv="report"')}
 ${T('🗒️','Catatan',S.notes.length+' catatan','data-more="notes"')}
 ${T('🗓️','Linimasa','Riwayat aktivitasmu','data-more="timeline"')}
 ${T('💾','Data & cadangan','Unduh, pulihkan, hapus','data-more="data"')}
 </div>`}
};

function reportPage(){const a=adherence(period),fd=foodDays(period),hb=within(S.habits,period),ci=byDate(within(S.checkins,period)).at(-1),bd=byDate(within(S.body,period)),ph=byDate(S.photos),av=(arr,k,d)=>fmt(avg(arr.filter(x=>has(x[k])).map(x=>x[k])),d),gi=GOALS.map(([k])=>goalInfo(k)).filter(Boolean);
 return `<p class="noprint"><button class="alt" data-mv="">‹ Kembali</button></p><h1>Laporan</h1><div class="card"><select id="period">${opts([['7','Mingguan (7 hari)'],['30','Bulanan (30 hari)']],String(period))}</select>
 <p><b>${addDays(iso(),1-period)} s.d. ${iso()}</b><br>Berat awal ${fmt(startW())} kg → sekarang ${fmt(curW())} kg<br>Perubahan periode: ${['weight','waist','abdomen','hip','chest'].map(k=>{const q=bd.filter(x=>has(x[k]));return q.length>1?`${F.body.find(f=>f[0]===k)[1].replace(/ \(.*/,'')} ${fmt(q.at(-1)[k]-q[0][k])}`:''}).filter(Boolean).join(', ')||'–'}<br>
 Kalori rata-rata ${av(fd,'cal',0)} kkal · Protein ${av(fd,'pro',0)} g (${fd.length} hari tercatat)<br>Kepatuhan diet ${fmt(a.diet,0)}% · Latihan ${fmt(a.workout,0)}%<br>Tidur ${av(hb,'sleep')} jam · Air ${av(hb,'water',0)} ml · Langkah ${av(hb,'steps',0)}<br>Evaluasi: ${esc(ci?.assess||'–')}<br>Rekomendasi: ${esc(ci?.adjust||'–')}</p>
 ${gi.length?`<p><b>Target tubuh</b><br>${gi.map(i=>{const m=GOALS.find(x=>x[0]===i.k);return `${m[2]}: ${i.now===null?'–':fmt(i.now)} → ${fmt(i.tg)} ${m[3]} (${i.status})`}).join('<br>')}</p>`:''}
 ${chart(bd.filter(x=>has(x.weight)).map(x=>[x.date,+x.weight]),'kg')}
 ${period===30&&ph.length>1?`<p><b>Foto depan: ${ph[0].date} vs ${ph.at(-1).date}</b></p><div class="photos">${[ph[0],ph.at(-1)].map(x=>x.front?`<img src="${x.front}" alt="">`:'<div></div>').join('')}</div>`:''}
 <button class="noprint" onclick="print()">Cetak / simpan PDF</button></div>`}
function openMore(kind){
 if(kind==='checkin')sheet(`<h2>📝 Check-in mingguan</h2><p><button data-checkin>+ Check-in baru</button></p>${byDate(S.checkins).reverse().map(x=>item('checkins',x,x.date,x.assess?'Sudah dievaluasi':'Terisi, belum dievaluasi')).join('')||empty}<p><button class="alt" data-close>Tutup</button></p>`);
 else if(kind==='notes')sheet(`<h2>🗒️ Catatan pribadi</h2><p><button data-add="notes">+ Catatan</button></p>${byDate(S.notes).reverse().map(x=>item('notes',x,x.date,x.text)).join('')||empty}<p><button class="alt" data-close>Tutup</button></p>`);
 else if(kind==='timeline'){const ev=[...S.body.map(x=>[x.date,'Ukur tubuh']),...S.photos.map(x=>[x.date,'Foto progres']),...S.checkins.map(x=>[x.date,'Check-in']),...S.notes.map(x=>[x.date,'Catatan'])].sort().reverse().slice(0,30);if(S.profile.start)ev.push([S.profile.start,'Mulai program']);
  sheet(`<h2>🗓️ Linimasa</h2>${ev.map(x=>`<div class="kv"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')||empty}<p><button class="alt" data-close>Tutup</button></p>`)}
 else if(kind==='data')sheet(`<h2>💾 Data & cadangan</h2><p><small>Data hanya ada di perangkat ini. Unduh cadangan tiap minggu. File cadangan berisi foto dan data kesehatan, simpan di tempat aman.</small></p><div class="row"><button id="exp">Unduh cadangan</button><label class="btn" style="margin:0">Pulihkan<input type="file" id="imp" accept=".json" hidden></label><button class="del" id="wipe">Hapus semua</button></div><p><button class="alt" data-close>Tutup</button></p>`)}

async function checkin(){const a=adherence(7),h=within(S.habits,7),m=(k,d)=>{const v=avg(h.filter(x=>has(x[k])).map(x=>x[k]));return v===null?'':+v.toFixed(d)},r=v=>v===null?'':Math.round(v);
 day=iso();form('checkins',null,{weight:curW()??'',waist:series('waist').at(-1)?.[1]??'',diet:r(a.diet),workout:r(a.workout),water:m('water',0),sleep:m('sleep',1),energy:String(m('energy',0)),hunger:String(m('hunger',0))})}

function exportData(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download=`fittrack-cadangan-${iso()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
/* cadangan diperiksa ketat: hanya kunci yang dikenal, foto harus data gambar, id harus aman */
function clean(d){if(!d||!Array.isArray(d.body)||!Array.isArray(d.food))throw 0;const out=blank();
 for(const t of Object.keys(out)){if(d[t]===undefined)continue;const one=o=>{const r={};if(typeof o.id==='string'&&/^\w+$/.test(o.id))r.id=o.id;for(const[k,,type,op]of F[t]){const v=o[k];if(v===undefined)continue;
   if(type==='list'){if(Array.isArray(v))r[k]=v.filter(x=>typeof x==='string'&&/^\w+$/.test(x))}
   else if(type==='photo'){if(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v))r[k]=v}
   else if(type==='date'){if(/^\d{4}-\d\d-\d\d$/.test(v))r[k]=v}
   else if(type==='number'){if(v!==''&&Number.isFinite(+v))r[k]=+v}
   else if(type==='select'){if(op.includes(String(v)))r[k]=String(v)}
   else r[k]=String(v)}return r};
  if(Array.isArray(out[t]))out[t]=(d[t]||[]).map(one).filter(x=>x.id&&(!F[t].some(f=>f[0]==='date')||x.date));else out[t]=one(d[t]||{})}
 return out}

function render(){$('#nav').innerHTML=[['home','🏠<br>Beranda'],['body','📏<br>Tubuh'],['food','🍽️<br>Makan'],['gym','🏋️<br>Latihan'],['day','💧<br>Harian'],['more','☰<br>Lainnya']].map(([k,l])=>`<button class="${k===tab?'on':''}" data-tab="${k}">${l}</button>`).join('');$('#app').innerHTML=V[tab]()}

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.tab){tab=d.tab;day=iso();hdate=iso();mv=null;render();scrollTo(0,0)}
 else if(d.mv!==undefined){mv=d.mv||null;render();scrollTo(0,0)}
 else if(d.more)openMore(d.more)
 else if(d.hday){hdate=d.hday;render()}
 else if(d.goday){tab='day';day=d.goday;render();scrollTo(0,0)}
 else if(d.sub){sub=d.sub;render()}
 else if(d.goal)openGoal(d.goal)
 else if(d.ex)openEx(d.ex,d.date)
 else if(d.menuitem)openMenu(d.menuitem,d.date)
 else if(d.wk){const[k,n]=d.wk.split(':');openDay(k,n)}
 else if('close'in d)$('#dlg').close()
 else if(d.add)form(d.add,undefined,d.mday?{day:d.mday}:undefined)
 else if(d.edit){const[t,id]=d.edit.split(':');form(t,id)}
 else if(d.del)del(...d.del.split(':'))
 else if(d.day){day=addDays(day,+d.day);render()}
 else if(d.log){const p=S.plan.find(x=>x.id===d.log);form('logs',null,{name:p.name,status:'Selesai',sets:p.sets,reps:parseInt(p.reps)||'',load:p.load,dur:p.dur,rpe:p.rpe})}
 else if('pdfprog'in d)await applyPdf()
 else if('sample'in d)await fillSample()
 else if(d.eat){const{id,day:_,...m}=S.menu.find(x=>x.id===d.eat);form('food',null,m)}
 else if(d.water){if(d.today)day=iso();let h=S.habits.find(x=>x.date===day);if(!h){h={id:Date.now().toString(36),date:day};S.habits.push(h)}h.water=(+h.water||0)+ +d.water;await save();render()}
 else if(d.steps){if(d.today)day=iso();let h=S.habits.find(x=>x.date===day);if(!h){h={id:Date.now().toString(36),date:day};S.habits.push(h)}h.steps=(+h.steps||0)+ +d.steps;await save();render()}
 else if('stepset'in d){if(d.today)day=iso();const v=prompt('Total langkah hari ini (angka saja):');if(v===null)return;const n=Math.round(+String(v).replace(/[.\s]/g,'').replace(',','.'));if(!(n>=0&&n<=100000))return toast('Angka tidak valid');let h=S.habits.find(x=>x.date===day);if(!h){h={id:Date.now().toString(36),date:day};S.habits.push(h)}h.steps=n;await save();render()}
 else if('checkin'in d)checkin()
 else if(b.id==='exp')exportData()
 else if(b.id==='wipe'&&confirm('Hapus SEMUA data dan foto?')&&confirm('Yakin? Tidak bisa dibatalkan.')){S=blank();$('#dlg').open&&$('#dlg').close();await save('Semua data dihapus');render()}});
document.addEventListener('change',async e=>{const t=e.target;if(t.closest('dialog')&&t.id!=='imp')return;
 if(t.dataset.check){const d=t.dataset.date;let r=S.done.find(x=>x.date===d);if(!r){r={id:'d'+d.replace(/-/g,''),date:d,items:[]};S.done.push(r)}r.items=r.items.filter(i=>i!==t.dataset.check);if(t.checked)r.items.push(t.dataset.check);await save()}
 else if(t.id==='day'&&t.value)day=t.value;else if(t.id==='metric')metric=t.value;else if(t.id==='ex')exName=t.value;else if(t.id==='period')period=+t.value;else if(t.dataset.cmp)cmp[t.dataset.cmp]=t.value;
 else if(t.id==='imp'){try{const d=clean(JSON.parse(await t.files[0].text()));if(!confirm('Ganti semua data sekarang dengan cadangan ini?'))return;S=d;$('#dlg').open&&$('#dlg').close();await save('Data dipulihkan')}catch{return toast('File cadangan tidak valid')}}
 else return;render()});

(async()=>{try{db=await open();S=Object.assign(blank(),await load());render();navigator.storage?.persist?.();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js')}
catch(e){$('#app').textContent='Penyimpanan tidak bisa dibuka. Jangan gunakan mode privat, lalu muat ulang.'}})();
$('#dlg').addEventListener('click',e=>{const d=e.currentTarget;if(!d.dataset.sheet)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()});
