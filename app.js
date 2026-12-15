'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=d=>{d=d||new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const DAYS=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const blank=()=>({profile:{},targets:{},body:[],photos:[],food:[],habits:[],plan:[],logs:[],checkins:[],notes:[],menu:[],done:[],checklist:['Kurangi gula','Protein cukup','Air 2,5 L','Workout 30 menit','Jalan kaki 2 km / 5000 langkah'].map((text,i)=>({id:'c'+i,text}))});
let S=blank(),db,tab='home',sub='ukur',day=iso(),metric='weight',exName='',period=7,cmp=[];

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
checklist:[['text','Isi ceklis','text']],
menu:[['day','Hari','select',DAYS],['cat','Waktu','select',['Sarapan','Makan siang','Makan malam','Camilan']],['name','Nama menu','text'],['portion','Porsi','text'],['cal','Kalori (kkal, perkiraan)','number'],['pro','Protein (g)','number'],['carb','Karbo (g)','number'],['fat','Lemak (g)','number']],
done:[['date','Tanggal','date'],['items','Selesai','list']]
};
const REQUIRED={body:['date'],photos:['date'],food:['date','name'],habits:['date'],plan:['name'],logs:['date','name'],checkins:['date'],notes:['date','text'],checklist:['text'],menu:['name']};

function shrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>{const k=Math.min(1,900/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.75))};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u})}

function form(type,id,preset){
 const single=type==='profile'||type==='targets';
 const old=single?S[type]:S[type].find(x=>x.id===id);
 const v=old||Object.assign({date:day},preset);
 const d=$('#dlg');
 d.innerHTML=`<form><h2>${old?'Ubah':'Isi'} data</h2>`+F[type].map(([k,l,t,o])=>{
  let h;
  if(t==='select')h=`<select name="${k}">${o.map(x=>`<option ${String(v[k]??'')===x?'selected':''}>${x}</option>`).join('')}</select>`;
  else if(t==='textarea')h=`<textarea name="${k}">${esc(v[k])}</textarea>`;
  else if(t==='photo')h=`<input type="file" accept="image/*" name="${k}">${v[k]?'<small>Foto sudah ada. Pilih lagi untuk mengganti.</small>':''}`;
  else h=`<input name="${k}" type="${t}" value="${esc(v[k])}" ${t==='number'?`step="any" min="${o?o[0]:0}" ${o?`max="${o[1]}"`:''}`:''} ${(REQUIRED[type]||[]).includes(k)?'required':''}>`;
  return `<label>${l}</label>${h}`}).join('')+`<p class="row"><button>Simpan</button><button type="button" class="alt" id="x">Batal</button></p></form>`;
 d.showModal();$('#x').onclick=()=>d.close();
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
async function del(type,id){if(!confirm('Hapus data ini?'))return;S[type]=S[type].filter(x=>x.id!==id);await save('Terhapus');render()}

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
function hero(){const on=doneOn(iso()).length,tot=S.checklist.length,r=tot?on/tot:.75,msg=r<=.25?'Yuk mulai ceklisnya':r<=.5?'Lanjut, pelan-pelan saja':r<=.75?'Hampir separuh lebih!':r<1?'Tinggal sedikit lagi!':'Hebat, semua beres! ⭐';const t=S.targets,f=S.food.filter(x=>x.date===iso()),cal=sum(f,'cal'),p=t.cal?Math.min(100,cal/t.cal*100):0,now=iso();
 const end=S.profile.event||(S.profile.start?addDays(S.profile.start,30):null),left=end?Math.round((new Date(end+'T12:00')-new Date(now+'T12:00'))/864e5):null;
 const week=[-3,-2,-1,0,1,2,3].map(n=>{const d=addDays(now,n),c=doneOn(d).length;return `<div class="${n?'':'on'}">${dayName(d).slice(0,3)}<b>${+d.slice(8)}</b>${c&&c===S.checklist.length?'⭐':c?'•':'&nbsp;'}</div>`}).join('');
 const macro=(l,k)=>{const v=sum(f,k);return `<div>${l}<div class="bar ${t[k]&&v>t[k]?'over':''}"><i style="width:${t[k]?Math.min(100,v/t[k]*100):0}%"></i></div><b>${fmt(v,0)}</b> / ${t[k]?fmt(t[k],0):'–'} g</div>`};
 return `<div class="hero"><h1>Semangat${S.profile.name?', '+esc(S.profile.name):''}! 🌸</h1>${left>0?`<span class="chip">🎀 ${left} hari lagi menuju acaramu</span>`:left===0?'<span class="chip">🎉 Hari acaramu!</span>':''}
 <div class="week">${week}</div>
 <div class="panel"><div style="font-size:30px;font-weight:800;color:#d9536a">${fmt(cal,0)} <small>/ ${t.cal?fmt(t.cal,0):'–'} kkal</small></div>
 <div class="ring"><svg viewBox="0 0 240 150" role="img" aria-label="Kalori hari ini"><path d="M25 130A95 95 0 0 1 215 130" fill="none" stroke="#fbe3e7" stroke-width="20" stroke-linecap="round"/>${p?`<path d="M25 130A95 95 0 0 1 215 130" fill="none" stroke="#e8758a" stroke-width="20" stroke-linecap="round" pathLength="100" stroke-dasharray="${p} 100"/>`:''}<g transform="translate(120 98) scale(1.35)">${berry(r)}</g></svg></div>
 <div class="muted" style="margin-bottom:6px">Ceklis ${on}/${tot} · ${msg}</div><b>${!t.cal?'Atur target di menu Lainnya':cal>t.cal?'Lewat '+fmt(cal-t.cal,0)+' kkal, besok lanjut lagi':'Masih ada '+fmt(t.cal-cal,0)+' kkal'}</b>
 <div class="macros">${macro('Karbo','carb')}${macro('Protein','pro')}${macro('Lemak','fat')}</div></div></div>`}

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
 const p=S.profile;p.start='2026-12-16';p.height=p.height||155;p.sex=p.sex||'Perempuan';p.targetW=p.targetW||72;p.event=p.event||'2027-01-11';
 for(const t of ['Tidur 7-9 jam','Sayur dan buah'])if(!S.checklist.some(c=>c.text===t))S.checklist.push({id:'c'+Date.now().toString(36)+S.checklist.length,text:t});
 await save('Program dari PDF dimasukkan');render()}

function homeWorkout(){const d=iso(),list=S.plan.filter(x=>x.day===dayName(d)),ph=PHASES.find(p=>d>=p[0]&&d<=p[1]);
 const fin=list.filter(x=>S.logs.some(l=>l.date===d&&l.name===x.name&&l.status!=='Dilewati')).length;
 return `<div class="card"><h2>Latihan hari ini · ${dayName(d)}${list.length?` (${fin}/${list.length})`:''}</h2>${list.map(x=>{const lg=S.logs.find(l=>l.date===d&&l.name===x.name);
  const info=x.name==='Treadmill'&&ph?`${ph[4]} · ${ph[5]} · incline ${ph[6]}`:[x.sets?x.sets+' set × '+(x.reps||'-'):x.reps,x.load?x.load+' kg':'',x.dur?x.dur+' mnt':''].filter(Boolean).join(' · ');
  return `<div class="item"><div><b>${esc(x.name)}</b><br><small>${esc(info)}</small>${x.note?`<details><summary><small>Tips</small></summary><small>${esc(x.note)}</small></details>`:''}</div>${lg?`<button class="alt" data-edit="logs:${lg.id}">${lg.status==='Selesai'?'✓ ':''}${lg.status}</button>`:`<button data-log="${x.id}">Catat</button>`}</div>`}).join('')||(S.plan.length?'<p class="muted">Tidak ada jadwal hari ini.</p>':'<p class="muted">Belum ada program latihan.</p>')}</div>`}

const V={
home(){const e=energy(),t=S.targets,f=S.food.filter(x=>x.date===iso()),h=S.habits.find(x=>x.date===iso())||{},a=adherence(7),w=curW(),s=startW(),r=weeklyRate();
 const last=byDate(S.checkins).at(-1),due=!last||last.date<=addDays(iso(),-7);
 return `${hero()}
 ${!S.profile.height?'<div class="card">Mulai dengan mengisi <b>Profil</b> dan <b>Target</b> di menu Lainnya.</div>':''}
 ${due?'<div class="card">⏰ Check-in mingguan belum diisi.</div>':''}
 ${MEASURE.includes(iso())&&!S.body.some(x=>x.date===iso())?'<div class="card">📏 <b>Hari ukur!</b> Ukur pagi sebelum makan dengan pita yang sama, lalu catat di menu Tubuh.'+(iso()==='2026-12-16'||iso()==='2027-01-20'?' Hari ini juga foto depan, samping, belakang.':'')+'</div>':''}
 ${!S.plan.some(x=>x.name==='Goblet squat')?'<div class="card"><h2>Program 16 Des - 20 Jan 🎀</h2><p>Jadwal latihan, target nutrisi, dan panduan treadmill dari PDF-mu.</p><button data-pdfprog>Masukkan program PDF</button></div>':''}
 ${!S.menu.length?'<div class="card"><h2>Menu contoh</h2><p>Menu 7 hari tanpa alat dan tanpa bahan mahal. Bisa kamu ubah.</p><button data-sample>Pakai menu contoh</button></div>':''}
 ${checkCard(iso())}
 ${homeWorkout()}
 <div class="grid">${stat('Berat sekarang',fmt(w)+' kg','Target '+fmt(S.profile.targetW||null)+' kg')}${stat('Perubahan',w&&s?(w>s?'+':'')+fmt(w-s)+' kg':'–',r===null?'butuh data ≥ 7 hari':fmt(r,2)+' kg/minggu')}${stat('BMI',fmt(e.bmi),'indikator skrining, bukan diagnosis')}${stat('TDEE',fmt(e.tdee,0),'BMR '+fmt(e.bmr,0)+' kkal')}</div>
 <div class="card"><h2>Air & langkah 💧</h2>${bar('Air',+h.water||0,t.water,'ml')}${bar('Langkah',+h.steps||0,t.steps,'')}<button data-water="250" data-today="1">+ 250 ml air</button></div>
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
 <div class="card"><h2>Awal vs terbaru</h2><table><tr><th></th><th>Awal</th><th>Terbaru</th><th>Selisih</th></tr>${m.map(([k,l])=>{const a=series(k);if(!a.length)return '';const d=a.at(-1)[1]-a[0][1];return `<tr><td>${l.replace(/ \(.*/,'')}</td><td>${fmt(a[0][1])}</td><td>${fmt(a.at(-1)[1])}</td><td>${d>0?'+':''}${fmt(d)}</td></tr>`}).join('')}</table>${pr!==null?`<p>Menuju target berat: <b>${fmt(pr,0)}%</b></p>`:''}</div>
 <div class="card"><h2>Grafik</h2><select id="metric">${opts(m.map(([k,l])=>[k,l]),metric)}</select>${chart(series(metric))}<small>Rata-rata 7 hari ini vs sebelumnya: ${comp(7)}<br>30 hari ini vs sebelumnya: ${comp(30)}</small></div>
 <div class="card"><h2>Riwayat</h2>${byDate(S.body).reverse().map(x=>item('body',x,x.date,`${has(x.weight)?x.weight+' kg':''} ${has(x.waist)?'· pinggang '+x.waist+' cm':''}`)).join('')||empty}</div>`},

food(){const f=S.food.filter(x=>x.date===day),t=S.targets;
 return `<h1>Makan</h1>${dayPick()}<div class="card">${bar('Kalori',sum(f,'cal'),t.cal,'kkal')}${bar('Protein',sum(f,'pro'),t.pro,'g')}${bar('Karbo',sum(f,'carb'),t.carb,'g')}${bar('Lemak',sum(f,'fat'),t.fat,'g')}<small>Semua angka nutrisi adalah perkiraan yang kamu isi sendiri dan bisa diubah.</small></div>${addBtn('food','Tambah makanan')}<br><br>
 <div class="card"><h2>Menu rencana ${dayName(day)}</h2>${S.menu.filter(x=>x.day===dayName(day)).map(x=>`<div class="item"><div><b>${esc(x.cat)}: ${esc(x.name)}</b><br><small>${esc(x.portion||'')} · ${fmt(+x.cal||0,0)} kkal · P${x.pro||0}</small></div>${f.some(y=>y.name===x.name&&y.cat===x.cat)?'<small>✓ dicatat</small>':`<button data-eat="${x.id}">Makan</button>`}</div>`).join('')||empty}</div>
 <div class="card"><h2>Atur menu mingguan</h2>${[...S.menu].sort((a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)).map(x=>item('menu',x,x.name,`${x.day} · ${x.cat}`)).join('')}<br>${addBtn('menu','Tambah menu')}</div>
 ${F.food[1][3].map(c=>`<div class="card"><h2>${c}</h2>${f.filter(x=>x.cat===c).map(x=>item('food',x,x.name,`${x.time||''} ${x.portion||''} · ${fmt(+x.cal||0,0)} kkal · P${x.pro||0} K${x.carb||0} L${x.fat||0} ${x.note||''}`,x.photo)).join('')||empty}</div>`).join('')}
 <div class="card"><h2>Kalori 14 hari</h2>${chart(foodDays(14).map(d=>[d.date,d.cal]),'kkal')}</div>`},

gym(){const names=[...new Set(S.logs.map(x=>x.name))];if(!names.includes(exName))exName=names[0]||'';
 const today=DAYS[new Date(day+'T12:00').getDay()];
 return `<h1>Latihan</h1>${dayPick()}${phaseCard(day)}<div class="card"><h2>Jadwal ${today}</h2>${S.plan.filter(x=>x.day===today).map(x=>{const done=S.logs.find(l=>l.date===day&&l.name===x.name);return `<div class="item"><div><b>${esc(x.name)}</b><br><small>${esc([x.sets?x.sets+' set × '+(x.reps||'-'):x.reps,x.load?x.load+' kg':'',x.dur?x.dur+' mnt':''].filter(Boolean).join(' · '))}</small></div>${done?`<button class="alt" data-edit="logs:${done.id}">${done.status}</button>`:`<button data-log="${x.id}">Catat</button>`}</div>`}).join('')||empty}<br>${addBtn('logs','Latihan di luar jadwal')}</div>
 <div class="card"><h2>Program mingguan</h2>${[...S.plan].sort((a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)).map(x=>item('plan',x,x.name,[x.day,x.cat,x.sets?x.sets+'×'+(x.reps||'-'):x.reps,x.load?x.load+' kg':'',x.dur?x.dur+' mnt':'',x.rest?'istirahat '+x.rest+' dtk':'',x.rpe?'RPE '+x.rpe:'',x.note].filter(Boolean).join(' · '))).join('')||empty}<br>${addBtn('plan','Tambah ke program')}</div>
 <div class="card"><h2>Peningkatan beban</h2>${names.length?`<select id="ex">${opts(names.map(n=>[n,n]),exName)}</select>`:''}${chart(byDate(S.logs).filter(x=>x.name===exName&&x.status!=='Dilewati'&&has(x.load)).map(x=>[x.date,+x.load]),'kg')}</div>
 <div class="card"><h2>Riwayat</h2>${byDate(S.logs).reverse().slice(0,50).map(x=>item('logs',x,x.name,`${x.date} · ${x.status} · ${x.sets||'-'}×${x.reps||'-'} · ${x.load||0} kg ${x.note||''}`)).join('')||empty}</div>`},

day(){const h=S.habits.find(x=>x.date===day),w=within(S.habits,7,day),m=(k,d=1)=>fmt(avg(w.filter(x=>has(x[k])).map(x=>x[k])),d);
 return `<h1>Kebiasaan harian</h1>${dayPick()}${checkCard(day)}
 <div class="card"><h2>Atur ceklis</h2>${S.checklist.map(c=>item('checklist',c,c.text,'')).join('')}<br>${addBtn('checklist','Tambah poin')}</div>
 <div class="card"><h2>Ceklis 7 hari</h2>${[6,5,4,3,2,1,0].map(n=>{const d=addDays(day,-n);return `<div class="row" style="justify-content:space-between"><span>${dayName(d)}, ${d}</span><b>${doneOn(d).length}/${S.checklist.length}</b></div>`}).join('')}</div><div class="card">${h?F.habits.slice(1).map(([k,l])=>`<div class="row" style="justify-content:space-between"><span>${l}</span><b>${esc(h[k]||'–')}</b></div>`).join('')+`<br>${acts('habits',h.id)}`:addBtn('habits','Isi hari ini')}</div>
 ${h||S.targets.water?`<div class="card noprint"><button data-water="250">+ 250 ml air</button></div>`:''}
 <div class="card"><h2>Rata-rata 7 hari</h2>Air ${m('water',0)} ml · Tidur ${m('sleep')} jam · Kualitas ${m('quality')} · Langkah ${m('steps',0)}<br>Energi ${m('energy')} · Stres ${m('stress')} · Lapar ${m('hunger')}</div>`},

more(){const ev=[...S.body.map(x=>[x.date,'Ukur tubuh']),...S.photos.map(x=>[x.date,'Foto progres']),...S.checkins.map(x=>[x.date,'Check-in']),...S.notes.map(x=>[x.date,'Catatan'])].sort().reverse().slice(0,30);
 if(S.profile.start)ev.push([S.profile.start,'Mulai program']);
 const e=energy(),a=adherence(period),fd=foodDays(period),hb=within(S.habits,period),ci=byDate(within(S.checkins,period)).at(-1),bd=byDate(within(S.body,period)),ph=byDate(S.photos);
 const av=(arr,k,d)=>fmt(avg(arr.filter(x=>has(x[k])).map(x=>x[k])),d);
 return `<h1>Lainnya</h1>
 <div class="card noprint"><h2>Profil & target</h2><div class="row"><button data-add="profile">Profil & asesmen</button><button data-add="targets">Target</button></div>
 <p><small>Umur ${age()??'–'} · BMR (Mifflin-St Jeor) ${fmt(e.bmr,0)} kkal × faktor aktivitas ${e.f??'–'} = TDEE ${fmt(e.tdee,0)} kkal. Ini perkiraan; target tidak diubah otomatis.</small></p></div>
 <div class="card noprint"><h2>Check-in mingguan</h2><button data-checkin>+ Check-in</button>${byDate(S.checkins).reverse().map(x=>item('checkins',x,x.date,x.assess?'Sudah dievaluasi':'Terisi, belum dievaluasi')).join('')}</div>
 <div class="card"><h2>Laporan</h2><select id="period">${opts([['7','Mingguan (7 hari)'],['30','Bulanan (30 hari)']],String(period))}</select>
 <p><b>${addDays(iso(),1-period)} s.d. ${iso()}</b><br>Berat awal ${fmt(startW())} kg → sekarang ${fmt(curW())} kg<br>Perubahan periode: ${['weight','waist','abdomen','hip','chest'].map(k=>{const s=bd.filter(x=>has(x[k]));return s.length>1?`${F.body.find(f=>f[0]===k)[1].replace(/ \(.*/,'')} ${fmt(s.at(-1)[k]-s[0][k])}`:''}).filter(Boolean).join(', ')||'–'}<br>
 Kalori rata-rata ${av(fd,'cal',0)} kkal · Protein ${av(fd,'pro',0)} g (${fd.length} hari tercatat)<br>Kepatuhan diet ${fmt(a.diet,0)}% · Latihan ${fmt(a.workout,0)}%<br>Tidur ${av(hb,'sleep')} jam · Air ${av(hb,'water',0)} ml · Langkah ${av(hb,'steps',0)}<br>Evaluasi: ${esc(ci?.assess||'–')}<br>Rekomendasi: ${esc(ci?.adjust||'–')}</p>
 ${chart(bd.filter(x=>has(x.weight)).map(x=>[x.date,+x.weight]),'kg')}
 ${period===30&&ph.length>1?`<p><b>Foto depan: ${ph[0].date} vs ${ph.at(-1).date}</b></p><div class="photos">${[ph[0],ph.at(-1)].map(x=>x.front?`<img src="${x.front}" alt="">`:'<div></div>').join('')}</div>`:''}
 <button onclick="print()">Cetak / simpan PDF</button></div>
 <div class="card noprint"><h2>Catatan pribadi</h2>${addBtn('notes','Catatan')}${byDate(S.notes).reverse().map(x=>item('notes',x,x.date,x.text)).join('')}</div>
 <div class="card noprint"><h2>Linimasa</h2>${ev.map(x=>`<div><small>${x[0]}</small> ${x[1]}</div>`).join('')||empty}</div>
 <div class="card noprint"><h2>Data</h2><p><small>Data hanya ada di perangkat ini. Unduh cadangan tiap minggu. File cadangan berisi foto dan data kesehatan, simpan di tempat aman.</small></p><div class="row"><button id="exp">Unduh cadangan</button><label class="btn" style="margin:0">Pulihkan<input type="file" id="imp" accept=".json" hidden></label><button class="del" id="wipe">Hapus semua</button></div></div>`}
};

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
 if(d.tab){tab=d.tab;day=iso();render();scrollTo(0,0)}
 else if(d.sub){sub=d.sub;render()}
 else if(d.add)form(d.add)
 else if(d.edit){const[t,id]=d.edit.split(':');form(t,id)}
 else if(d.del)del(...d.del.split(':'))
 else if(d.day){day=addDays(day,+d.day);render()}
 else if(d.log){const p=S.plan.find(x=>x.id===d.log);form('logs',null,{name:p.name,status:'Selesai',sets:p.sets,reps:parseInt(p.reps)||'',load:p.load,dur:p.dur,rpe:p.rpe})}
 else if('pdfprog'in d)await applyPdf()
 else if('sample'in d)await fillSample()
 else if(d.eat){const{id,day:_,...m}=S.menu.find(x=>x.id===d.eat);form('food',null,m)}
 else if(d.water){if(d.today)day=iso();let h=S.habits.find(x=>x.date===day);if(!h){h={id:Date.now().toString(36),date:day};S.habits.push(h)}h.water=(+h.water||0)+ +d.water;await save();render()}
 else if('checkin'in d)checkin()
 else if(b.id==='exp')exportData()
 else if(b.id==='wipe'&&confirm('Hapus SEMUA data dan foto?')&&confirm('Yakin? Tidak bisa dibatalkan.')){S=blank();await save('Semua data dihapus');render()}});
document.addEventListener('change',async e=>{const t=e.target;if(t.closest('dialog'))return;
 if(t.dataset.check){const d=t.dataset.date;let r=S.done.find(x=>x.date===d);if(!r){r={id:'d'+d.replace(/-/g,''),date:d,items:[]};S.done.push(r)}r.items=r.items.filter(i=>i!==t.dataset.check);if(t.checked)r.items.push(t.dataset.check);await save()}
 else if(t.id==='day'&&t.value)day=t.value;else if(t.id==='metric')metric=t.value;else if(t.id==='ex')exName=t.value;else if(t.id==='period')period=+t.value;else if(t.dataset.cmp)cmp[t.dataset.cmp]=t.value;
 else if(t.id==='imp'){try{const d=clean(JSON.parse(await t.files[0].text()));if(!confirm('Ganti semua data sekarang dengan cadangan ini?'))return;S=d;await save('Data dipulihkan')}catch{return toast('File cadangan tidak valid')}}
 else return;render()});

(async()=>{try{db=await open();S=Object.assign(blank(),await load());render();navigator.storage?.persist?.();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js')}
catch(e){$('#app').textContent='Penyimpanan tidak bisa dibuka. Jangan gunakan mode privat, lalu muat ulang.'}})();
