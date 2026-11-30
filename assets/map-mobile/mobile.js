const escape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url = path => new URL('../'+path,import.meta.url).href;
export const MOBILE_PIN_LIMIT=80;
export function mobileMatches(markers,query='',category='all'){
 const normalize=s=>String(s).normalize('NFKD').replace(/[\u064b-\u065f\u0670]/g,'').replace(/ى/g,'ي').toLowerCase().trim();
 const term=normalize(query);
 return markers.filter(m=>(category==='all'||m.category===category)&&(!term||normalize(m.nameAr+' '+m.name).includes(term)));
}
export function visibleMobilePins(markers,bounds,limit=MOBILE_PIN_LIMIT){
 const visible=markers.filter(m=>m.x>=bounds.west&&m.x<=bounds.east&&m.y>=bounds.south&&m.y<=bounds.north);
 if(visible.length<=limit)return visible;
 return Array.from({length:limit},(_,i)=>visible[Math.floor(i*visible.length/limit)]);
}
function styles(name){const link=document.createElement('link');link.rel='stylesheet';link.href=url(name);document.head.append(link);}
let leaflet;
function loadLeaflet(){
 if(window.L)return Promise.resolve(window.L);
 if(!leaflet)leaflet=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=url('map-kit/leaflet.js');script.onload=()=>resolve(window.L);script.onerror=()=>{leaflet=null;reject(Error('تعذر تحميل الخريطة. أعد المحاولة.'));};document.head.append(script);});
 return leaflet;
}
export function mountMobileMap({main,share}){
 styles('map-mobile/mobile.css');styles('map-kit/leaflet.css');
 main.innerHTML=`<section class="mobile-map" dir="rtl" aria-label="خريطة ليونيدا للجوال">
 <div class="mobile-map-heading"><img src="assets/logo.svg" alt="GTA Arabia"><div><h1>خريطة ليونيدا</h1><p>نسخة خفيفة للجوال · اضغط على أي علامة</p></div></div>
 <div class="mobile-map-filters"><input type="search" placeholder="ابحث عن موقع..." aria-label="البحث في خريطة الجوال"><select aria-label="فئة المواقع"><option value="all">كل الفئات</option></select></div>
 <div class="mobile-map-results" hidden></div>
 <div class="mobile-map-stage"><div id="mobile-leonida-map" aria-label="خريطة قابلة للسحب والتكبير"></div><div class="mobile-map-tools"><button data-mobile="zoom-in" aria-label="تكبير">+</button><button data-mobile="zoom-out" aria-label="تصغير">−</button><button data-mobile="reset">الكل</button></div><p class="mobile-map-status" role="status">جاري تحميل الخريطة الخفيفة...</p></div>
 <p class="mobile-map-hint">كبّر الخريطة لتظهر مواقع أخرى. هذه مجموعة مختارة؛ نسخة الكمبيوتر تضم جميع المواقع.</p>
 <div class="mobile-map-credit">بيانات <a href="https://www.gtabase.com/gta-6/map/" target="_blank" rel="noopener">GTABase / gtadb.org والمساهمون</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · الصور © Rockstar Games</div>
 <section class="mobile-map-detail" role="dialog" aria-modal="false" aria-label="تفاصيل الموقع" hidden><button class="mobile-map-close" data-mobile="close" aria-label="إغلاق تفاصيل الموقع">×</button><div data-mobile-detail></div></section>
 </section>`;
 const root=main.querySelector('.mobile-map'),find=s=>root.querySelector(s),abort=new AbortController();let map,observer,disposed=false,timer;
 const status=find('.mobile-map-status');
 async function start(){
  const [data,L]=await Promise.all([fetch(new URL('../../data/map-mobile.json',import.meta.url),{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('تعذر تحميل المواقع');return r.json();}),loadLeaflet()]);if(disposed)return;
  const byId=new Map(data.markers.map(m=>[m.id,m])),categories=Object.fromEntries(data.categories.map(c=>[c.id,c]));
  const select=find('select'),search=find('input[type=search]'),results=find('.mobile-map-results'),sheet=find('.mobile-map-detail');
  select.innerHTML+=[...data.categories].sort((a,b)=>a.nameAr.localeCompare(b.nameAr,'ar')).map(c=>`<option value="${escape(c.id)}">${escape(c.nameAr)}</option>`).join('');
  let found=[];try{found=JSON.parse(localStorage.getItem('gta-arabia-map-progress-v2')||'{}').found||[];if(!Array.isArray(found))found=[];}catch{}
  const bounds=L.latLngBounds([[-10112,-12032],[12032,5120]]);
  map=L.map(find('#mobile-leonida-map'),{crs:L.CRS.Simple,minZoom:-7,maxZoom:-2,zoomControl:false,attributionControl:false,maxBounds:bounds.pad(.25),zoomSnap:.25,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,inertia:false});
  L.imageOverlay(url('map-mobile/overview.webp'),bounds,{interactive:false}).addTo(map);
  const fit=()=>map.fitBounds(bounds,{padding:[14,14],animate:false});fit();
  const layer=L.layerGroup().addTo(map);
  function matching(){return mobileMatches(data.markers,search.value,select.value);}
  function open(id){const m=byId.get(id);if(!m)return;
   sheet.hidden=false;find('[data-mobile-detail]').innerHTML=`<span class="mobile-map-tag">${escape(categories[m.category].nameAr)}</span><h2>${escape(m.nameAr)}</h2><p>${escape(m.descriptionAr)}</p>${m.facts?.length?`<dl>${m.facts.map(f=>`<div><dt>${escape(f.label)}</dt><dd>${escape(f.value)}</dd></div>`).join('')}</dl>`:''}${m.photo?`<img src="${escape(m.photo)}" loading="lazy" alt="${escape(m.nameAr)}">`:''}${m.credit?`<small>الصورة: ${escape(m.credit)}</small>`:''}<div class="mobile-map-detail-actions"><button data-mobile-found="${id}">${found.includes(id)?'✓ تم اكتشافه':'تحديد كمكتشف'}</button><button data-mobile-share="${id}">مشاركة الموقع</button></div>`;
   const link=new URL(location.href);link.searchParams.set('location',id);history.replaceState(history.state,'',link);
  }
  function focus(id){const m=byId.get(id);if(!m)return;search.value='';select.value='all';results.hidden=true;map.setView([m.y,m.x],-3,{animate:false});render();open(id);}
  function render(){
   const all=matching(),b=map.getBounds(),visible=visibleMobilePins(all,{west:b.getWest(),east:b.getEast(),south:b.getSouth(),north:b.getNorth()});layer.clearLayers();
   visible.forEach(m=>L.marker([m.y,m.x],{title:m.nameAr,icon:L.divIcon({className:'mobile-map-marker',html:`<span style="--mobile-pin:${categories[m.category].color}">${found.includes(m.id)?'✓':''}</span>`,iconSize:[28,34],iconAnchor:[14,30]})}).on('click',()=>open(m.id)).addTo(layer));
   status.textContent=`${visible.length.toLocaleString('ar')} علامة ظاهرة · ${data.markers.length.toLocaleString('ar')} موقع في النسخة الخفيفة`;
   results.hidden=!search.value.trim();
   if(!results.hidden)results.innerHTML=all.length?all.slice(0,20).map(m=>`<button data-mobile-location="${m.id}">${escape(m.nameAr)}<small>${escape(categories[m.category].nameAr)}</small></button>`).join(''):'<p>لا توجد مواقع مطابقة. جرّب فئة أخرى.</p>';
  }
  search.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(render,180);},{signal:abort.signal});select.addEventListener('change',render,{signal:abort.signal});map.on('moveend',render);
  root.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;const action=button.dataset.mobile;
   if(action==='zoom-in')map.zoomIn();if(action==='zoom-out')map.zoomOut();if(action==='reset')fit();if(action==='close')sheet.hidden=true;
   if(button.dataset.mobileLocation)focus(button.dataset.mobileLocation);
   if(button.dataset.mobileFound){const id=button.dataset.mobileFound;found=found.includes(id)?found.filter(x=>x!==id):[...found,id];try{const saved=JSON.parse(localStorage.getItem('gta-arabia-map-progress-v2')||'{}');saved.found=found;localStorage.setItem('gta-arabia-map-progress-v2',JSON.stringify(saved));}catch{}render();open(id);}
   if(button.dataset.mobileShare){const link=new URL(location.href);link.searchParams.set('location',button.dataset.mobileShare);share(byId.get(button.dataset.mobileShare)?.nameAr,link.href);}
  },{signal:abort.signal});
  root.addEventListener('keydown',event=>{if(event.key==='Escape')sheet.hidden=true;},{signal:abort.signal});
  observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(find('.mobile-map-stage'));render();const id=new URLSearchParams(location.search).get('location');if(byId.has(id))focus(id);
 }
 start().catch(error=>{if(!disposed&&error.name!=='AbortError'){status.textContent=error.message;const retry=document.createElement('button');retry.textContent='إعادة المحاولة';retry.onclick=()=>location.reload();status.append(retry);}});
 return()=>{disposed=true;abort.abort();clearTimeout(timer);observer?.disconnect();map?.remove();};
}
