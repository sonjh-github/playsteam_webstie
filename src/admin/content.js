export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fields = ['title','summary','category','region','date','when','corner','issue','card'];
export function articlePreview(data, rootURL, imageURL) {
  const e = escapeHTML, b = data.block, type = b.type;
  const photo = (p, ratio='') => !p ? '' : `<img class="ph ${p.focus === 'whole' ? 'whole' : ratio}" src="${e(imageURL(p.src))}" alt="${e(p.alt || data.title)}" style="object-position:center ${e(p.focus === 'whole' ? 'center' : p.focus)}">`;
  const summary = data.summary ? `<p class="sum">${e(data.summary)}</p>` : '';
  let content = '';
  if (type === 'big') content = photo(b.photos[0],'r169') + summary;
  if (type === 'trio') content = summary + `<div class="trio">${b.photos.map(p=>photo(p)).join('')}</div>`;
  if (type === 'quote') content = `<div class="qrow"><div><blockquote class="quote">${e(b.quote)}</blockquote>${b.quote_by ? `<p class="who">— ${e(b.quote_by)}</p>` : ''}</div>${photo(b.photos[0],'r11')}</div>`;
  if (type === 'nums') content = summary + `<div class="tiles">${b.stats.map(s=>`<div class="tile"><b>${e(s.value)}</b><span>${e(s.label)}</span></div>`).join('')}</div>` + photo(b.photos[0],'r169');
  const body = b.body.trim().split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${e(p).replace(/\n/g,'<br>')}</p>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Lexend:wght@400;700;800&family=IBM+Plex+Sans+KR:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap"><link rel="stylesheet" href="${e(new URL('assets/css/site.css',rootURL).href)}"><style>body{padding-left:0}.article-page{padding-top:35px}.art{margin:0 auto}.wrap{width:calc(100% - 44px)}.meta a{pointer-events:none}</style></head><body><div class="article-page"><div class="wrap"><article class="art${type === 'short' ? ' short' : ''}"><p class="meta"><b>${e(data.corner)}</b>${data.issue ? `<a>PLAYSTEAM ${e(data.issue)}</a>` : ''}<span>${e(data.category)}${data.region ? ' · '+e(data.region) : ''}</span>${data.kind === 'about' ? '' : `<time>${e(data.when || data.date.replaceAll('-','.'))}</time>`}</p><h1>${e(data.title || '이야기의 제목')}</h1>${content}<div class="body">${body || '<p style="color:#8b877e">여기에 선생님의 이야기가 담깁니다.</p>'}</div></article></div></div></body></html>`;
}
