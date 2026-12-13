import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { renderPage } from '../server/render.js';
import services from '../src/_data/services.js';
import { articlePreview } from '../src/admin/content.js';
const snapshot=()=>({settings:Object.fromEntries(['site','home','programs','audiences','trends','boxes'].map(k=>[k,JSON.parse(readFileSync(`src/_data/${k}.json`,'utf8'))])),articles:readdirSync('src/playsteam/articles').filter(f=>f.endsWith('.md')).map(f=>({slug:f.slice(0,-3),frontmatter:JSON.parse(readFileSync('src/playsteam/articles/'+f,'utf8').split('---')[1])}))});
const prefix=(process.env.SITE_PATH_PREFIX || '/').replace(/\/$/,'');
const main=html=>(prefix ? html.replaceAll(prefix,'') : html).match(/<main id="main">([\s\S]*?)<\/main>/)[1].replace(/>\s+</g,'><').replace(/=""/g,'').trim();
test('live rendering preserves the existing static page body for all generated routes',()=>{
 const data=snapshot();const manifest=JSON.parse(readFileSync('.cache/homepage-manifest.json','utf8'));
 const issues=[...new Set(data.articles.map(a=>a.frontmatter.issue).filter(Boolean))].map(x=>'/playsteam/'+x.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9가-힣.-]/g,'').replace(/\./g,'-')+'/');
 for(const path of ['/', '/about/','/programs/','/archive/','/playsteam/',...manifest.article_routes,...issues,...services.map(s=>`/programs/${s.slug}/`)]){
  const live=renderPage(path,data),built=readFileSync('_site'+path+'index.html','utf8');assert.equal(main(live),main(built),path);
 }
});
test('new articles are readable without a build and text cannot execute as HTML or template code',()=>{
 const data=snapshot();data.articles.push({slug:'new-story',frontmatter:{title:'<script>alert(1)</script> {{ 7*7 }}',published:true,date:'2026-12-13',category:'교육 소식',block:{type:'short',body:'<img src=x onerror=alert(1)>',photos:[]}}});
 const html=renderPage('/playsteam/new-story/',data);assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('{{ 7*7 }}'));assert.ok(!html.includes('<img src=x'));
 assert.ok(renderPage('/',data).includes('/playsteam/new-story/'));
 assert.equal(renderPage('/playsteam/missing/',data),null);
});
test('preview escapes teacher text and uses existing article classes for every layout',()=>{
 for(const type of ['short','big','trio','quote','nums']){
 const html=articlePreview({title:'<script>bad</script>',date:'2026-12-13',block:{type,body:'one\n\ntwo',quote:'<svg onload=bad>',photos:[],stats:[]}},'https://example.test/',x=>x);
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<svg'));assert.ok(html.includes('<p>one</p><p>two</p>'));assert.ok(html.includes('assets/css/site.css'));
 }
});
