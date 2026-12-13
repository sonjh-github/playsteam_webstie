import { fields, escapeHTML as e, articlePreview } from './content.js';
const API = 'https://api.playsteam.org';
// Resolve from the module URL so /admin and /admin/ both work, including Pages prefixes.
const rootURL = new URL('../',import.meta.url);
const $ = id => document.getElementById(id);
const tokenKey = 'homepage_teacher_token';
sessionStorage.removeItem(tokenKey);
let token = false, articles = [], current = null, photos = [], uploads = new Map(), savedImages = new Map();
let dirty = false, busy = false, previewTimer;
const message = (id, text, error=false) => { $(id).textContent=text; $(id).classList.toggle('error',error); };
const show = view => { for (const id of ['login','list','editor']) $(id+'-view').hidden=id!==view; $('logout').hidden=!token; window.scrollTo(0,0); };
const imageURL = path => uploads.get(path)?.url || savedImages.get(path) || new URL(path.replace(/^\//,''),rootURL).href;
async function api(path, options={}) {
  let response;
  try { response = await fetch(API+path,{...options, credentials:'include', headers:{'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(45000)}); }
  catch { throw new Error('서버에 연결하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.'); }
  const data = await response.json().catch(()=>({}));
  if (!response.ok) {
    if (response.status === 401) { token=null; sessionStorage.removeItem(tokenKey); $('logout').hidden=true; }
    throw new Error(response.status === 401 && path !== '/api/login/editor' ? '로그인이 만료되었습니다. 입력 내용을 복사해 두고 다시 로그인해 주세요.' : data.error || data.message || '요청을 처리하지 못했습니다. 다시 시도해 주세요.');
  }
  return data;
}
$('login-form').addEventListener('submit', async event => {
  event.preventDefault(); $('login-button').disabled=true; message('login-status','계정을 확인하고 있습니다.');
  try {
    const form = new FormData(event.currentTarget);
    const result = await api('/api/login/editor',{method:'POST',body:JSON.stringify({email:form.get('email'),password:form.get('password')})});
    if (!result.token) throw new Error('이메일과 비밀번호를 확인해 주세요.');
    token=true; $('login-form').elements.password.value='';
    await loadArticles(); message('login-status',''); show('list');
  } catch(error) { token=null; sessionStorage.removeItem(tokenKey); message('login-status',error.message,true); }
  finally { $('login-form').elements.password.value=''; $('login-button').disabled=false; }
});
async function loadArticles() {
  const result = await api('/api/homepage/articles'); articles=result.articles;
  $('greeting').textContent=`${result.name || '선생님'}, 오늘의 이야기를 남겨 주세요.`;
  $('regions').innerHTML=[...new Set(articles.map(a=>a.frontmatter.region).filter(Boolean))].map(v=>`<option value="${e(v)}"></option>`).join('');
  renderList();
}
function renderList() {
  const query=$('search').value.trim().toLowerCase();
  const list=articles.filter(a=>[a.frontmatter.title,a.frontmatter.category,a.frontmatter.region].join(' ').toLowerCase().includes(query));
  $('article-count').textContent=String(articles.length);
  $('article-list').innerHTML=list.map(a=>{const d=a.frontmatter, pic=d.block?.photos?.[0];return `<article class="story-card">${pic ? `<img src="${e(imageURL(pic.src))}" alt="" loading="lazy">` : `<div class="text-cover">${e((d.date || '').slice(0,4) || 'STORY')}</div>`}<div class="story-info"><span class="story-meta">${e(d.category)}${d.region ? ' · '+e(d.region) : ''} · ${e(d.when || d.date?.slice(0,10))}</span><h2>${e(d.title)}</h2><p>${e((d.summary || d.block?.body || '').slice(0,95))}</p><button data-edit="${e(a.slug)}">이 글 수정하기 →</button></div></article>`;}).join('') || '<p class="empty-state">찾는 글이 없습니다. 다른 검색어로 찾아보세요.</p>';
}
$('article-list').addEventListener('click', event=>{ const button=event.target.closest('[data-edit]'); if(button) openArticle(articles.find(a=>a.slug===button.dataset.edit)); });
$('search').addEventListener('input',renderList);
$('refresh').addEventListener('click',async()=>{ $('refresh').disabled=true; try {await loadArticles();message('list-status','목록을 새로 불러왔습니다.');} catch(error){message('list-status',error.message,true);} finally{$('refresh').disabled=false;} });
$('new-article').addEventListener('click',()=>openArticle(null));
function openArticle(article) {
  current=article ? structuredClone(article) : {slug:'story-'+crypto.randomUUID(),version:null,frontmatter:{corner:"What's New"}};
  const d=current.frontmatter,b=d.block || {}, today=new Date().toLocaleDateString('en-CA');
  $('article-form').reset();
  $('category').querySelector('[data-existing-category]')?.remove();
  if(d.category && ![...$('category').options].some(option=>option.value===d.category)) {
    const option=new Option(d.category,d.category);option.dataset.existingCategory='';$('category').add(option);
  }
  for(const key of fields) $(key).value = d[key] || (key==='date' ? today : '');
  $('date').value=$('date').value.slice(0,10);
  $('type').value=b.type || 'big'; $('body').value=b.body || ''; $('quote').value=b.quote || ''; $('quote_by').value=b.quote_by || '';
  for(let i=0;i<3;i++){ $('stat-value-'+i).value=b.stats?.[i]?.value || ''; $('stat-label-'+i).value=b.stats?.[i]?.label || ''; }
  photos=structuredClone(b.photos || []).map(p=>({...p,focus:p.focus || 'center'}));uploads.clear();dirty=false;
  $('save').textContent=article ? '수정 저장하기' : '등록하기';
  message('save-status',article ? '기존 글을 수정하고 있습니다.' : '새 이야기');message('photo-status','');
  renderPhotos();updatePreview();show('editor');$('title').focus();
}
function collect() {
  return {...Object.fromEntries(fields.map(key=>[key,$(key).value])),corner:current.frontmatter.corner ?? '',block:{type:$('type').value,body:$('body').value,quote:$('quote').value,quote_by:$('quote_by').value,photos:photos.map(({src,alt,focus})=>({src,alt:alt || '',focus})),stats:[0,1,2].map(i=>({value:$('stat-value-'+i).value,label:$('stat-label-'+i).value})).filter(s=>s.value || s.label)}};
}
function changed() { dirty=true;message('save-status','아직 저장하지 않은 변경이 있습니다.');clearTimeout(previewTimer);previewTimer=setTimeout(updatePreview,180); }
function updatePreview() {
  const d=collect();$('quote-fields').hidden=d.block.type!=='quote';$('stats-fields').hidden=d.block.type!=='nums';
  $('photo-hint').textContent=d.block.type==='short' ? '짧은 소식은 사진이 글 목록에만 보입니다. 최대 3장까지 보관할 수 있습니다.' : d.block.type==='trio' ? '최대 3장이 나란히 보입니다. 첫 번째 사진이 목록에 표시됩니다.' : '첫 번째 사진이 본문과 목록에 보입니다. 사진 세 장 형식을 선택하면 3장이 모두 보입니다.';
  $('preview').srcdoc=articlePreview({...current.frontmatter,...d},rootURL,imageURL);
}
$('article-form').addEventListener('input',changed);
$('type').addEventListener('change',()=>{changed();updatePreview();});
function renderPhotos() {
  $('photo-list').innerHTML=photos.map((p,i)=>`<div class="photo-item" data-photo="${i}"><img src="${e(imageURL(p.src))}" alt="${e(p.alt)}"><div class="photo-fields"><label>사진 설명<input data-alt value="${e(p.alt || '')}" maxlength="300" placeholder="예: 로봇을 조립하는 학생들"></label><label>사진 표시<select data-focus>${[['center','가운데 맞춤'],['whole','사진 전체 보기'],['top','위쪽 맞춤'],['bottom','아래쪽 맞춤'],['25%','위쪽을 조금 더'],['75%','아래쪽을 조금 더']].map(([v,label])=>`<option value="${v}" ${p.focus===v?'selected':''}>${label}</option>`).join('')}</select></label><div class="photo-buttons"><button type="button" data-move="-1" ${i===0?'disabled':''} aria-label="${i+1}번 사진 앞으로">↑ 앞으로</button><button type="button" data-move="1" ${i===photos.length-1?'disabled':''} aria-label="${i+1}번 사진 뒤로">↓ 뒤로</button><button type="button" data-remove aria-label="${i+1}번 사진 빼기">사진 빼기</button></div></div></div>`).join('');
}
$('photo-list').addEventListener('input',event=>{ const row=event.target.closest('[data-photo]');if(!row)return;const p=photos[Number(row.dataset.photo)];if(event.target.hasAttribute('data-alt'))p.alt=event.target.value;if(event.target.hasAttribute('data-focus'))p.focus=event.target.value; });
$('photo-list').addEventListener('click',event=>{ const row=event.target.closest('[data-photo]'),button=event.target.closest('button');if(!row || !button)return;const i=Number(row.dataset.photo);if(button.hasAttribute('data-remove')) photos.splice(i,1);else{const target=i+Number(button.dataset.move);if(target<0 || target>=photos.length)return;[photos[i],photos[target]]=[photos[target],photos[i]];}renderPhotos();changed(); });
async function prepareImage(file) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>20*1024*1024)throw new Error('20MB 이하 JPG, PNG, WEBP 사진을 선택해 주세요.');
  const bitmap=await createImageBitmap(file);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.84));
  if(!blob || blob.size>921600)throw new Error('사진 용량을 줄이지 못했습니다. 더 작은 사진으로 다시 시도해 주세요.');
  const url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});
  const extension=blob.type==='image/webp'?'webp':'png',path='/assets/uploads/'+crypto.randomUUID()+'.'+extension;
  return {path,mime:blob.type,base64:url.split(',')[1],url};
}
$('photos').addEventListener('change',async event=>{
  const files=[...event.target.files];if(photos.length+files.length>3){message('photo-status','사진은 최대 3장까지 추가할 수 있습니다.',true);event.target.value='';return;}
  setBusy(true);message('photo-status','사진을 준비하고 있습니다.');
  try {const prepared=await Promise.all(files.map(prepareImage));for(const file of prepared){uploads.set(file.path,file);photos.push({src:file.path,alt:'',focus:'center'});}renderPhotos();changed();message('photo-status','사진을 추가했습니다. 저장하기를 누르면 글과 함께 저장됩니다.');}
  catch(error){message('photo-status',error.message || '사진을 읽지 못했습니다.',true);}
  finally{event.target.value='';setBusy(false);}
});
function setBusy(value){busy=value;for(const el of $('article-form').elements)el.disabled=value;$('save').disabled=value;$('back').disabled=value;$('logout').disabled=value;if(!value){$('save').textContent=current.version===null ? '등록하기' : '수정 저장하기';renderPhotos();}}
$('article-form').addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;const isNew=current.version===null,patch=collect();setBusy(true);$('save').textContent=isNew ? '등록 중…' : '수정 저장 중…';message('save-status',isNew ? '새 글과 사진을 등록하고 있습니다.' : '글과 사진의 수정 내용을 저장하고 있습니다.');
  try {
    const media=photos.filter(p=>uploads.has(p.src)).map(p=>{const {url,...file}=uploads.get(p.src);return file;});
    const result=await api('/api/homepage/articles/'+encodeURIComponent(current.slug),{method:'PUT',body:JSON.stringify({patch,version:current.version,media})});
    current=result.article;dirty=false;for(const file of uploads.values())savedImages.set(file.path,file.url);uploads.clear();
    const index=articles.findIndex(a=>a.slug===current.slug);if(index<0)articles.unshift(current);else articles[index]=current;
    message('save-status',(isNew ? '새 글을 등록했습니다. ' : '수정 내용을 저장했습니다. ')+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}));renderList();
  }catch(error){message('save-status',error.message,true);}finally{setBusy(false);}
});
const mayLeave=()=>!busy && (!dirty || confirm('저장하지 않은 내용이 있습니다. 화면을 나갈까요?'));
$('back').addEventListener('click',()=>{if(mayLeave()){dirty=false;show(token?'list':'login');}});
$('logout').addEventListener('click',async()=>{if(!mayLeave())return;try{await api('/api/login/logout',{method:'POST',body:'{}'});}catch(error){message('save-status',error.message,true);return;}dirty=false;token=null;sessionStorage.removeItem(tokenKey);articles=[];savedImages.clear();uploads.clear();$('article-list').replaceChildren();$('article-form').reset();$('preview').srcdoc='';show('login');});
window.addEventListener('beforeunload',event=>{if(dirty || busy){event.preventDefault();event.returnValue='';}});
for(const id of ['desktop','mobile'])$(id).addEventListener('click',()=>{$('preview').classList.toggle('mobile',id==='mobile');$('desktop').setAttribute('aria-pressed',String(id==='desktop'));$('mobile').setAttribute('aria-pressed',String(id==='mobile'));});
// Finish restoring the cookie session before accepting a new login.
loadArticles().then(()=>{token=true;show('list');}).catch(()=>{token=false;show('login');}).finally(()=>{
  $('login-button').disabled=false;
  $('login-button').textContent='로그인 →';
});
