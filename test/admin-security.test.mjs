import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('legacy credential queries and fragments are removed without reading or forwarding their values',()=>{
 const calls=[];
 vm.runInNewContext(read('src/admin/url-cleanup.js'),{location:{pathname:'/admin',search:'?email=fixture&password=fixture',hash:'#token=fixture'},history:{replaceState:(...args)=>calls.push(args)}});
 assert.deepEqual(Array.from(calls[0]),[null,'','/admin']);
});
test('admin uses HttpOnly cookie requests and neither persists nor adds bearer tokens to URLs',()=>{
 const js=read('src/admin/admin.js');
 assert.match(js,/credentials:'include'/);assert.doesNotMatch(js,/sessionStorage\.setItem|localStorage\.setItem|Authorization:|searchParams\.set/);
 assert.match(js,/api\('\/api\/login\/logout'/);
 const html=read('src/admin/index.njk');assert.match(html,/form-action 'none'/);assert.match(html,/name="referrer" content="no-referrer"/);
 const routing=JSON.parse(read('vercel.json')).routes.find(r=>r.src.startsWith('/admin'));
 assert.equal(routing.headers['Cache-Control'],'no-store');assert.equal(routing.headers['Referrer-Policy'],'no-referrer');assert.equal(routing.headers['X-Frame-Options'],'DENY');
});
