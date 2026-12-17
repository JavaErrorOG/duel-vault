const API='https://db.ygoprodeck.com/api/v7/cardinfo.php';
const $=id=>document.getElementById(id);
let db, scanBlob=null, scanDataUrl=null, currentFilter='all', currentDetail=null;
const openDB=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('DuelVaultDB',1);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('cards'))d.createObjectStore('cards',{keyPath:'uid'});if(!d.objectStoreNames.contains('cache'))d.createObjectStore('cache',{keyPath:'key'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const req=(store,mode,fn)=>new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),s=tx.objectStore(store);let r;try{r=fn(s)}catch(e){reject(e);return}tx.oncomplete=()=>resolve(r?.result);tx.onerror=()=>reject(tx.error)});
const allCards=()=>new Promise((resolve,reject)=>{const r=db.transaction('cards').objectStore('cards').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const saveCard=c=>req('cards','readwrite',s=>s.put(c));
const getCard=id=>new Promise((resolve,reject)=>{const r=db.transaction('cards').objectStore('cards').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
function money(v){return Number(v||0).toLocaleString('en-GB',{style:'currency',currency:'GBP'})}
function showPage(page){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===page));document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.page===page));if(page==='dashboard')renderDashboard();if(page==='collection')renderCollection()}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>showPage(b.dataset.page));
document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>showPage(b.dataset.goto));
document.querySelectorAll('.backbtn').forEach(b=>b.onclick=()=>showPage('collection'));
function imageSrc(c){return c.photoUrl||c.imageData||''}
function cardRow(c){const el=document.createElement('div');el.className='card-row';el.innerHTML=`<img class="thumb" alt=""><div class="card-info"><strong></strong><small></small><span class="status"></span></div><div class="card-price"></div>`;el.querySelector('img').src=imageSrc(c)||'';el.querySelector('strong').textContent=c.name;el.querySelector('small').textContent=[c.setName,c.setCode,c.rarity].filter(Boolean).join(' · ')||'Printing not selected';el.querySelector('.status').textContent=c.checked?'CHECKED':'NEEDS CHECK';el.querySelector('.status').classList.toggle('checked',!!c.checked);el.querySelector('.card-price').textContent=c.confirmedValue?money(c.confirmedValue):'—';el.onclick=()=>openDetail(c.uid);return el}
async function renderDashboard(){const cards=await allCards();$('statTotal').textContent=cards.length;$('statPending').textContent=cards.filter(c=>!c.checked).length;$('statValue').textContent=money(cards.filter(c=>c.checked).reduce((a,c)=>a+(Number(c.confirmedValue)||0),0));const list=$('recentList');list.innerHTML='';cards.sort((a,b)=>b.createdAt-a.createdAt).slice(0,5).forEach(c=>list.append(cardRow(c)));if(!cards.length)list.textContent='Your scanned cards will appear here.'}
async function renderCollection(){const cards=await allCards(),q=$('collectionSearch').value.toLowerCase();const filtered=cards.filter(c=>(currentFilter==='all'||(currentFilter==='checked'?c.checked:!c.checked))&&[c.name,c.setName,c.setCode,c.status].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.createdAt-a.createdAt);const list=$('collectionList');list.innerHTML='';if(!filtered.length){list.textContent='No matching cards.';list.classList.add('empty')}else{list.classList.remove('empty');filtered.forEach(c=>list.append(cardRow(c)))}}
$('collectionSearch').oninput=renderCollection;document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{currentFilter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderCollection()});
$('scanInput').onchange=e=>{const f=e.target.files[0];if(!f)return;scanBlob=f;scanDataUrl=null;const url=URL.createObjectURL(f);$('scanPreview').src=url;$('scanPreviewWrap').classList.remove('hidden');$('matchesWrap').classList.add('hidden');$('scanStatus').textContent='Photo ready. Select Identify card.'};
async function identify(){if(!scanBlob)return;const status=$('scanStatus');status.textContent='Reading card text…';$('identifyBtn').disabled=true;let text='';try{if(window.Tesseract){const result=await Tesseract.recognize(scanBlob,'eng');text=result.data.text||''}}catch(e){console.warn(e)}const lines=text.split(/\n/).map(x=>x.trim()).filter(x=>x.length>2);const candidates=lines.filter(x=>/[A-Za-z]/.test(x)).sort((a,b)=>b.length-a.length);const query=candidates.slice(0,4).join(' ');status.textContent=query?`Text detected: ${query}. Searching card database…`:'Could not read text clearly. Try a clearer photo or search manually.';if(query)await searchCards(query);$('identifyBtn').disabled=false}
$('identifyBtn').onclick=identify;$('clearScanBtn').onclick=()=>{scanBlob=null;scanDataUrl=null;$('scanInput').value='';$('scanPreviewWrap').classList.add('hidden');$('matchesWrap').classList.add('hidden')};
async function apiSearch(q){const url=API+'?fname='+encodeURIComponent(q.split(/\s+/).slice(0,4).join(' '))+'&misc=yes';const r=await fetch(url);if(!r.ok)throw new Error('Card database request failed');const j=await r.json();return j.data||[]}
function showMatches(cards){const wrap=$('matchesWrap'),list=$('matches');list.innerHTML='';wrap.classList.remove('hidden');if(!cards.length){list.textContent='No matches found. Try searching by the printed card name or number.';return}cards.slice(0,12).forEach(c=>{const el=document.createElement('div');el.className='card-row';const img=c.card_images?.[0]?.image_url_small||'';el.innerHTML=`<img class="thumb" alt=""><div class="card-info"><strong></strong><small></small></div><span>›</span>`;el.querySelector('img').src=img;el.querySelector('strong').textContent=c.name;el.querySelector('small').textContent=`${c.type||''} · ${c.race||''} · ${c.card_sets?.length||0} printings`;el.onclick=()=>chooseCard(c);list.append(el)})}
async function searchCards(q){try{const cards=await apiSearch(q);showMatches(cards)}catch(e){toast('Could not reach card database. Check connection.');console.error(e)}}
$('manualSearchBtn').onclick=()=>{const q=$('manualQuery').value.trim();if(q)searchCards(q)};$('manualQuery').onkeydown=e=>{if(e.key==='Enter')$('manualSearchBtn').click()};
async function chooseCard(c){const printings=c.card_sets||[];const first=printings[0]||{};let photo='';try{const u=c.card_images?.[0]?.image_url;if(u){const r=await fetch(u);if(r.ok){const blob=await r.blob();photo=await blobToDataURL(blob)}}}catch(e){console.warn('Image copy unavailable; keeping scan photo',e)}
const uid=crypto.randomUUID();const card={uid,apiId:c.id,name:c.name,type:c.type,description:c.desc,attribute:c.attribute,level:c.level,atk:c.atk,def:c.def,createdAt:Date.now(),imageData:photo||null,photoUrl:photo?'':null,scanData:scanBlob?await blobToDataURL(scanBlob):null,printings,selectedPrinting:first, setName:first.set_name||'',setCode:first.set_code||'',rarity:first.set_rarity||'',checked:false,confirmedValue:null,condition:'Near Mint',edition:'Unconfirmed',notes:'',apiPrices:c.card_prices?.[0]||null};
if(!card.imageData&&card.scanData)card.imageData=card.scanData;await saveCard(card);toast('Card added to your collection');$('scanStatus').textContent='Saved. You can scan the next card.';$('matchesWrap').classList.add('hidden');$('scanPreviewWrap').classList.add('hidden');$('scanInput').value='';scanBlob=null;showPage('collection');openDetail(uid)}
const blobToDataURL=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)});
async function openDetail(uid){const c=await getCard(uid);if(!c)return;currentDetail=c;showPage('detail');const root=$('detailContent');root.innerHTML='';const top=document.createElement('div');top.className='detail-top';const im=document.createElement('img');im.className='detail-image';im.src=imageSrc(c);const meta=document.createElement('div');meta.className='detail-meta';meta.innerHTML='<h2></h2><p></p>';meta.querySelector('h2').textContent=c.name;meta.querySelector('p').textContent=`${c.type||''}\n${c.attribute||''} ${c.level?'· Level '+c.level:''}\nATK ${c.atk??'—'} / DEF ${c.def??'—'}`;top.append(im,meta);root.append(top);
const desc=document.createElement('p');desc.className='small';desc.textContent=c.description||'';root.append(desc);
const printHead=document.createElement('h3');printHead.textContent='Choose the exact printing';root.append(printHead);
const prints=c.printings||[];prints.forEach((p,i)=>{const box=document.createElement('div');box.className='printing';const chosen=(c.setCode===p.set_code);box.innerHTML=`<strong></strong><small></small><button class="secondary">Select this printing</button>`;box.querySelector('strong').textContent=p.set_name||'Unknown set';box.querySelector('small').textContent=[p.set_code,p.set_rarity,p.set_rarity_code,p.set_price?`Set reference price: ${p.set_price}`:''].filter(Boolean).join(' · ');const b=box.querySelector('button');b.textContent=chosen?'Selected':'Select this printing';b.onclick=async()=>{c.selectedPrinting=p;c.setName=p.set_name||'';c.setCode=p.set_code||'';c.rarity=p.set_rarity||'';await saveCard(c);openDetail(uid)};root.append(box)});
const fields=document.createElement('div');fields.innerHTML=`<h3>Confirm details</h3><div class="field"><label>Condition (your assessment)</label><select id="condition"><option>Near Mint</option><option>Lightly Played</option><option>Moderately Played</option><option>Heavily Played</option><option>Damaged</option></select></div><div class="field"><label>Edition</label><select id="edition"><option>Unconfirmed</option><option>1st Edition</option><option>Unlimited</option><option>Limited Edition</option></select></div><div class="field"><label>Confirmed value (£)</label><input id="confirmedValue" class="value-input" type="number" min="0" step="0.01" placeholder="0.00"></div><div class="field"><label>Notes / grading observations</label><input id="notes" placeholder="e.g. slight edge wear, PSA 9 slab…"></div>`;root.append(fields);fields.querySelector('#condition').value=c.condition||'Near Mint';fields.querySelector('#edition').value=c.edition||'Unconfirmed';fields.querySelector('#confirmedValue').value=c.confirmedValue??'';fields.querySelector('#notes').value=c.notes||'';
const price=document.createElement('div');price.innerHTML='<h3>Market research</h3>';const api=c.apiPrices||{};const pm=document.createElement('p');pm.className='small';pm.textContent=`YGOPRODeck card-level references: Cardmarket €${api.cardmarket_price||'—'} · eBay $${api.ebay_price||'—'} · Amazon $${api.amazon_price||'—'}. These are broad card-level indicators, not a verified price for this exact printing or condition.`;price.append(pm);
const links=[['Search Cardmarket',`https://www.cardmarket.com/en/YuGiOh/Products/Search?searchString=${encodeURIComponent(c.name+' '+(c.setCode||''))}`],['Search eBay UK',`https://www.ebay.co.uk/sch/i.html?_nkw=${encodeURIComponent(c.name+' '+(c.setCode||''))}&LH_Sold=1&LH_Complete=1`],['Search PriceCharting',`https://www.pricecharting.com/search-products?type=prices&q=${encodeURIComponent(c.name+' '+(c.setCode||''))}`]];links.forEach(([label,url])=>{const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=label;price.append(a)});root.append(price);
const actions=document.createElement('div');actions.className='row';actions.style.marginTop='18px';actions.innerHTML='<button id="saveDetail" class="primary">Save valuation</button><button id="checkedDetail" class="secondary">Mark checked ✓</button>';root.append(actions);
$('saveDetail').onclick=async()=>{c.condition=$('condition').value;c.edition=$('edition').value;c.confirmedValue=Number($('confirmedValue').value)||null;c.notes=$('notes').value;await saveCard(c);toast('Valuation saved');renderDashboard()};$('checkedDetail').onclick=async()=>{c.condition=$('condition').value;c.edition=$('edition').value;c.confirmedValue=Number($('confirmedValue').value)||null;c.notes=$('notes').value;if(!c.setCode){if(!confirm('No printing selected. Mark checked anyway?'))return}if(!c.confirmedValue&&!confirm('No confirmed value entered. Mark checked anyway?'))return;c.checked=true;c.checkedAt=Date.now();await saveCard(c);toast('Card marked as checked');renderDashboard();openDetail(uid);};
const del=document.createElement('button');del.className='danger full';del.textContent='Remove card from collection';del.onclick=async()=>{if(confirm('Delete this card?')){await req('cards','readwrite',s=>s.delete(uid));toast('Card removed');showPage('collection')}};root.append(del)}
async function exportData(){const cards=await allCards();const blob=new Blob([JSON.stringify({app:'Duel Vault',version:1,exportedAt:new Date().toISOString(),cards},null,2)],{type:'application/json'});download(blob,'duel-vault-backup.json')}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('exportBtn').onclick=exportData;$('backupBtn').onclick=exportData;$('restoreBtn').onclick=()=>$('restoreInput').click();$('restoreInput').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());for(const c of data.cards||[])await saveCard(c);toast('Backup restored');renderDashboard()}catch(err){toast('Invalid backup file')}};
$('deleteAllBtn').onclick=async()=>{if(!confirm('Permanently delete every saved card from this device?'))return;await new Promise((resolve,reject)=>{const tx=db.transaction('cards','readwrite');tx.objectStore('cards').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});toast('Collection deleted');renderDashboard()};
(async()=>{try{db=await openDB();renderDashboard();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)}catch(e){toast('Could not open local database');console.error(e)}})();
// Live multi-card vision scanner: rectangle detection + OCR + card database lookup.
let liveStream=null, liveTimer=null, liveBusy=false, liveWorker=null, liveSeen=new Map(), liveCards=[];
const liveVideo=$('liveVideo'), liveCanvas=$('liveOverlay'), liveCtx=liveCanvas?.getContext('2d');
const normName=s=>(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function setLiveStatus(s){if($('liveStatus'))$('liveStatus').textContent=s}
function resizeLiveCanvas(){if(!liveVideo||!liveVideo.videoWidth)return;const stage=$('liveStage');liveCanvas.width=liveVideo.videoWidth;liveCanvas.height=liveVideo.videoHeight;liveCanvas.style.width='100%';liveCanvas.style.height='100%'}
async function startLiveCamera(){
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access is unavailable. Open the app using its HTTPS address in Safari.');
    liveStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
    liveVideo.srcObject=liveStream;await liveVideo.play();$('livePlaceholder').classList.add('hidden');$('startCameraBtn').disabled=true;$('stopCameraBtn').disabled=false;$('liveState').textContent='LIVE';$('liveState').classList.add('on');resizeLiveCanvas();
    setLiveStatus('Camera running. Looking for card-shaped objects…');
    liveTimer=setInterval(processLiveFrame,1700);
  }catch(e){setLiveStatus(e.message||'Could not start camera. Check Safari camera permissions.');toast('Camera could not start')}
}
function stopLiveCamera(){if(liveTimer)clearInterval(liveTimer);liveTimer=null;if(liveStream)liveStream.getTracks().forEach(t=>t.stop());liveStream=null;if(liveVideo)liveVideo.srcObject=null;if(liveCtx)liveCtx.clearRect(0,0,liveCanvas.width,liveCanvas.height);$('livePlaceholder').classList.remove('hidden');$('startCameraBtn').disabled=false;$('stopCameraBtn').disabled=true;$('liveState').textContent='OFF';$('liveState').classList.remove('on');setLiveStatus('Camera stopped. Your collection is unchanged.')}
$('startCameraBtn')?.addEventListener('click',startLiveCamera);$('stopCameraBtn')?.addEventListener('click',stopLiveCamera);
function cardRectangles(frame){
  if(!window.cv||!cv.Mat)return [];
  const src=cv.imread(frame), gray=new cv.Mat(), edges=new cv.Mat(), contours=new cv.MatVector(), hierarchy=new cv.Mat();
  try{
    cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);cv.GaussianBlur(gray,gray,new cv.Size(5,5),0);cv.Canny(gray,edges,55,150);cv.findContours(edges,contours,hierarchy,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE);
    const found=[];const area=src.cols*src.rows;
    for(let i=0;i<contours.size();i++){
      const cnt=contours.get(i), peri=cv.arcLength(cnt,true), approx=new cv.Mat();cv.approxPolyDP(cnt,approx,.025*peri,true);
      if(approx.rows===4&&cv.isContourConvex(approx)){
        const r=cv.boundingRect(approx), a=r.width*r.height, ratio=r.width/r.height;
        if(a>area*.025&&a<area*.92&&ratio>.52&&ratio<.88)found.push({x:r.x,y:r.y,w:r.width,h:r.height,area:a});
      }
      cnt.delete();approx.delete();
    }
    found.sort((a,b)=>b.area-a.area);const unique=[];
    for(const r of found){if(!unique.some(q=>{const ix=Math.max(0,Math.min(r.x+r.w,q.x+q.w)-Math.max(r.x,q.x)),iy=Math.max(0,Math.min(r.y+r.h,q.y+q.h)-Math.max(r.y,q.y));const inter=ix*iy;return inter/(r.area+q.area-inter)>.48}))unique.push(r)}
    return unique.slice(0,16);
  }finally{src.delete();gray.delete();edges.delete();contours.delete();hierarchy.delete()}
}
async function ocrCardRegion(frame,r){
  const crop=document.createElement('canvas');crop.width=Math.max(120,Math.round(r.w*.92));crop.height=Math.max(50,Math.round(r.h*.27));const c=crop.getContext('2d');
  // Card title is in the top band; inset slightly to avoid neighbouring borders.
  c.drawImage(frame,r.x+r.w*.04,r.y+r.h*.025,r.w*.92,r.h*.27,0,0,crop.width,crop.height);
  if(!window.Tesseract)return '';
  const out=await Tesseract.recognize(crop,'eng',{logger:()=>{}});return (out.data.text||'').replace(/[^A-Za-z0-9' -]/g,' ').replace(/\s+/g,' ').trim();
}
function drawLiveBoxes(items){if(!liveCtx)return;liveCtx.clearRect(0,0,liveCanvas.width,liveCanvas.height);const scaleX=liveCanvas.width/liveVideo.videoWidth,scaleY=liveCanvas.height/liveVideo.videoHeight;
  for(const item of items){const r=item.rect;const color=item.state==='known'?'#48dc91':item.state==='unknown'?'#ff5d67':'#f2c15b';liveCtx.strokeStyle=color;liveCtx.lineWidth=Math.max(3,liveCanvas.width/400);liveCtx.strokeRect(r.x*scaleX,r.y*scaleY,r.w*scaleX,r.h*scaleY);liveCtx.fillStyle=color;liveCtx.font=`bold ${Math.max(15,liveCanvas.width/55)}px sans-serif`;const label=item.name||'Identifying…';const y=Math.max(20,r.y*scaleY-7);liveCtx.fillText(label.slice(0,28),r.x*scaleX+3,y)}
}
async function identifyLiveRegion(frame,r){
  const text=await ocrCardRegion(frame,r);if(!text||text.length<4)return {state:'unknown',name:'Card detected – text unclear',text};
  const tokens=text.split(' ').filter(t=>t.length>2);const query=tokens.slice(0,6).join(' ');
  try{
    const matches=await apiSearch(query);if(!matches.length)return {state:'unknown',name:query,text};
    // Prefer closest OCR/name overlap, then identify collection membership by API card id.
    const scored=matches.map(c=>({c,score:tokens.filter(t=>normName(c.name).includes(normName(t))).length})).sort((a,b)=>b.score-a.score);
    const best=scored[0].c;const saved=await allCards();const known=saved.some(c=>String(c.apiId)===String(best.id)||normName(c.name)===normName(best.name));
    return {state:known?'known':'unknown',name:best.name,apiId:best.id,card:best,text};
  }catch(e){return {state:'unknown',name:query,text}}
}
async function processLiveFrame(){
  if(liveBusy||!liveStream||liveVideo.readyState<2)return;liveBusy=true;
  try{
    const frame=document.createElement('canvas');frame.width=liveVideo.videoWidth;frame.height=liveVideo.videoHeight;frame.getContext('2d').drawImage(liveVideo,0,0);
    if(!window.cv||!cv.Mat){setLiveStatus('Loading vision engine…');return}
    const rects=cardRectangles(frame);const items=[];
    for(let i=0;i<rects.length;i++){
      const r=rects[i];const key=[Math.round(r.x/frame.width*20),Math.round(r.y/frame.height*20),Math.round(r.w/frame.width*10),Math.round(r.h/frame.height*10)].join(':');
      let cached=liveSeen.get(key);
      if(!cached||Date.now()-cached.time>12000){cached={rect:r,state:'pending',name:'Identifying…',time:Date.now()};liveSeen.set(key,cached);items.push(cached);}
      else {cached.rect=r;items.push(cached)}
    }
    drawLiveBoxes(items);setLiveStatus(rects.length?`${rects.length} card-shaped object(s) detected. Reading card titles…`:'No card outlines detected. Try flatter cards, less glare and a plain background.');
    // OCR a maximum of two newly seen card regions per cycle to keep the phone responsive.
    const pending=items.filter(x=>x.state==='pending').slice(0,2);
    for(const item of pending){const result=await identifyLiveRegion(frame,item.rect);Object.assign(item,result,{time:Date.now()});}
    drawLiveBoxes(items);renderLiveResults(items);
  }catch(e){console.warn('Live vision frame failed',e);setLiveStatus('Vision scan paused briefly. Adjust camera and try again.')}finally{liveBusy=false}
}
function renderLiveResults(items){const root=$('liveResults');if(!root)return;root.innerHTML='';const visible=items.filter(x=>x.name).slice(0,8);visible.forEach(item=>{const row=document.createElement('div');row.className='live-result';const mark=item.state==='known'?'✓ IN COLLECTION':item.state==='unknown'?'NEW / CHECK':'READING';row.innerHTML=`<span class="result-mark"></span><span class="result-name"><strong></strong><small></small></span>`;row.querySelector('.result-mark').textContent=mark;row.querySelector('.result-mark').style.color=item.state==='known'?'#48dc91':item.state==='unknown'?'#ff5d67':'#f2c15b';row.querySelector('strong').textContent=item.name;row.querySelector('small').textContent=item.state==='known'?'Already saved in your collection':item.state==='unknown'?'Not matched to a saved card – verify before adding':'Analysing card title';if(item.state==='unknown'&&item.card){const b=document.createElement('button');b.className='secondary';b.textContent='Add';b.onclick=()=>chooseCard(item.card);row.append(b)}root.append(row)})}
