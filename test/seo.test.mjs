import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../server/render.js';
import { GET as getPage } from '../api/page.js';
import { GET as getSitemap } from '../api/sitemap.js';
import build from '../src/_data/build.js';
import { canonicalOrigin } from '../lib/seo.js';
const data=()=>({settings:{site:{name:'플레이스팀',description:'AI 교육',contact:{email:'roota.edu@gmail.com',phone:'052-294-6664'}},home:{},programs:{items:[],steps:[]},trends:{items:[]},boxes:{items:[]}},articles:[
 {slug:'live',frontmatter:{title:'공개 글',published:true,date:'2026-12-13',issue:'2026 Vol.02',block:{body:'교육 사례'}}},
 {slug:'private',frontmatter:{title:'비공개 글',published:false,date:'2026-12-13',block:{body:'숨겨진 본문'}}}
]});
test('sitemap includes core pages, services, issues and only currently public articles',()=>{
 const snapshot=data(), xml=renderPage('/sitemap.xml',snapshot);
 for(const path of ['/about/','/programs/','/archive/','/programs/teacher-ai/','/programs/institution-ai/','/programs/robot-coding/','/playsteam/2026-vol-02/','/playsteam/live/'])assert.ok(xml.includes(build.url+path),path);
 assert.ok(!xml.includes('/private/'));assert.ok(!xml.includes('<lastmod>'));
 snapshot.articles=snapshot.articles.filter(a=>a.slug!=='live');assert.ok(!renderPage('/sitemap.xml',snapshot).includes('/live/'));
 assert.equal(renderPage('/playsteam/private/',data()),null);
});
test('canonical aliases normalize without breaking GitHub Pages origins',()=>{
 assert.equal(canonicalOrigin('https://playsteam.org'),'https://www.playsteam.org');
 assert.equal(canonicalOrigin('https://sonjh-github.github.io'),'https://sonjh-github.github.io');
});
test('structured data is valid JSON and article text cannot break out of the script',()=>{
 const snapshot=data();snapshot.articles[0].frontmatter.title='</script><img src=x onerror=alert(1)> {{7*7}}';
 const html=renderPage('/playsteam/live/',snapshot);
 const json=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
 assert.ok(!json.includes('<'));const graph=JSON.parse(json)['@graph'];
 assert.equal(graph.find(x=>x['@type']==='Article').headline,snapshot.articles[0].frontmatter.title);
 assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('mailto:roota.edu@gmail.com'));assert.ok(html.includes('tel:0522946664'));
});
test('missing pages return 404, live sitemap reflects data, and failures are not hidden as success',async()=>{
 const original=globalThis.fetch;
 try {
  globalThis.fetch=async()=>Response.json(data());
  const missing=await getPage(new Request('https://www.playsteam.org/api/page?path=/playsteam/missing/'));
  assert.equal(missing.status,404);assert.equal(missing.headers.get('location'),null);assert.match(await missing.text(),/noindex,follow/);
  const service=await getPage(new Request('https://www.playsteam.org/api/page?path=/programs/teacher-ai/'));
  assert.equal(service.status,200);assert.match(await service.text(),/교사 AI·디지털 연수/);
  const sitemap=await getSitemap();assert.equal(sitemap.status,200);assert.match(sitemap.headers.get('content-type'),/application\/xml/);assert.match(await sitemap.text(),/playsteam\/live/);
  globalThis.fetch=async()=>new Response('unavailable',{status:503});
  assert.equal((await getSitemap()).status,503);
 } finally {globalThis.fetch=original;}
});
