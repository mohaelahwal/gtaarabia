const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function matchesCatalogFocus(item,focus='all',chapter='all'){
 if(focus==='featured'&&!item.featured)return false;
 if(focus==='rare'&&!item.rare)return false;
 if(focus==='exotic'&&!item.collectionTags?.includes('exotic'))return false;
 if(focus==='protected'&&!item.protection)return false;
 if(focus==='missable'&&!item.acquisition?.missable)return false;
 const value=item.acquisition?.chapter??'unknown';
 return chapter==='all'||String(value)===chapter;
}
export function renderCatalogFilters(isCar){
 const options=isCar?[['all','الكل'],['featured','دليل الجمع'],['rare','★ نادر'],['exotic','سيارات خارقة وفاخرة'],['protected','التدريع والحماية']]:[['all','الكل'],['featured','دليل الجمع'],['rare','★ نادر'],['missable','قابل للفوات']];
 return `<div class="collection-controls"><div class="chips" id="catalog-focus">${options.map(([v,t])=>`<button class="chip${v==='all'?' active':''}" data-focus="${v}">${t}</button>`).join('')}</div><label>بداية الإتاحة <select id="catalog-chapter" aria-label="تصفية بحسب فصل الإتاحة"><option value="all">جميع الفصول</option>${[1,2,3,4,5].map(n=>`<option value="${n}">الفصل ${n}</option>`).join('')}<option value="postgame">بعد القصة</option><option value="unknown">فصل غير محدد</option></select></label></div><p class="collection-note">نفصل فصل الوصول عن شروط الاحتفاظ. «غير محدد» يعني أن الدليل لا يثبت أول فصل. قد تتضمن التفاصيل حرقاً للمكافآت.</p>`;
}
export function renderCollectionFlags(item){
 const flags=[];
 if(item.collectionTags?.includes('exotic'))flags.push('<span class="collection-badge exotic">نسخة خارقة / فاخرة</span>');
 if(item.protection)flags.push(`<span class="collection-badge protection">${esc(item.protection.label)}</span>`);
 if(item.acquisition?.missable)flags.push('<span class="collection-badge missable">قابل للفوات</span>');
 if(item.acquisition?.edition)flags.push(`<span class="collection-badge edition">${esc(item.acquisition.edition)}</span>`);
 return flags.length?`<div class="collection-flags">${flags.join('')}</div>`:'';
}
export function renderAcquisition(item){
 const a=item.acquisition;if(!a)return '';
 const rows=[['فصل الوصول',a.chapterLabel],['الموقع',a.location],['المتطلبات',a.requirements],['الاحتفاظ / التسجيل',a.retention]].filter(([,v])=>v);
 return `<section class="catalog-acquisition">${renderCollectionFlags(item)}<h2>أين تجدها ومتى؟</h2><dl>${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${a.steps?.length?`<ol>${a.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:''}${a.note?`<p class="acquisition-note">${esc(a.note)}</p>`:''}${item.protection?`<div class="protection-detail"><strong>${esc(item.protection.label)}</strong><p>${esc(item.protection.description)}</p><p>${esc(item.protection.limits)}</p></div>`:''}${item.mapLocationId?`<a class="outline" href="map/index.html?location=${esc(item.mapLocationId)}">اعرض الموقع على خريطة ليونيدا ↗</a>`:''}${a.sourceURLs?.length?`<details class="acquisition-sources"><summary>مراجع التحقق</summary>${a.sourceURLs.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(new URL(u).hostname)} ↗</a>`).join('')}</details>`:''}</section>`;
}
