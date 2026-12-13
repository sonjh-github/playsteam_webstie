import nunjucks from 'nunjucks';
import matter from 'gray-matter';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { registerSiteContent } from '../lib/site-content.js';
import build from '../src/_data/build.js';
import services from '../src/_data/services.js';
const src = fileURLToPath(new URL('../src/',import.meta.url));
const env = new nunjucks.Environment(new nunjucks.FileSystemLoader([src+'/_includes',src]),{autoescape:true});
const collectionFns = {};
registerSiteContent({addFilter:(name,fn)=>env.addFilter(name,fn),addCollection:(name,fn)=>{collectionFns[name]=fn;}});
function template(file, data) {
  const parsed=matter(readFileSync(src+'/'+file,'utf8'));
  const context={...parsed.data,...data};
  const content=env.renderString(parsed.content,context,{path:src+'/'+file});
  return parsed.data.layout ? template('_includes/'+parsed.data.layout,{...context,content}) : content;
}
export function renderPage(pathname,snapshot) {
  const articles=snapshot.articles.filter(a=>a.frontmatter.published !== false).map(a=>({data:a.frontmatter,date:new Date(a.frontmatter.date),url:a.frontmatter.kind==='about'?'/about/philosophy/':`/playsteam/${a.slug}/`,fileSlug:a.slug}));
  const collections=Object.fromEntries(Object.entries(collectionFns).map(([key,fn])=>[key,fn({getFilteredByGlob:()=>articles})]));
  const data={...snapshot.settings,collections,services,build:{...build,pathPrefix:''},page:{url:pathname}};
  const pages={'/':'index.njk','/about/':'about.njk','/programs/':'programs.njk','/archive/':'archive.njk','/playsteam/':'playsteam/index.njk','/404.html':'404.njk','/sitemap.xml':'sitemap.njk'};
  if(pages[pathname])return template(pages[pathname],data);
  const service=services.find(s=>`/programs/${s.slug}/`===pathname);
  if(service)return template('service.njk',{...data,service,title:service.title,description:service.description});
  const article=articles.find(a=>a.url===pathname);
  if(article){
    // Only trusted, repository-owned templates are compiled. Article text stays data.
    const first=article.data.block?.photos?.[0]?.src;
    return template('_includes/article.njk',{...data,...article.data,page:{url:pathname,date:article.date},ogImage:first || '/assets/img/og.jpg'});
  }
  const issue=collections.issues.find(g=>`/playsteam/${g.slug}/`===pathname);
  if(issue)return template('playsteam/issue.njk',{...data,g:issue,title:`PLAYSTEAM ${issue.issue}`,description:`플레이스팀 소식지 PLAYSTEAM ${issue.issue}에 실린 기사`});
  return null;
}
