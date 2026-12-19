export function canonicalOrigin(value) {
  const url = new URL(value || 'https://www.playsteam.org');
  if (url.hostname === 'playsteam.org') url.hostname = 'www.playsteam.org';
  return url.origin;
}

export function jsonLd(data) {
  // JSON is embedded in an HTML script element: escape markup delimiters too.
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function structuredData(site, build, page, title, description, image, article) {
  const base = canonicalOrigin(build.url || site.url) + (build.pathPrefix || '');
  const orgId = base + '/#organization';
  const brandName = site.name + ' AI·로봇 교육';
  const org = {'@type':'Organization','@id':orgId,name:site.name,alternateName:[brandName,'PLAYSTEAM'],url:base+'/',description:site.description};
  if(site.contact?.email) org.email=site.contact.email;
  if(site.contact?.phone) org.telephone=site.contact.phone;
  // Public profile verified in the owner's Naver Smart Place account.
  org.sameAs=['https://pcmap.place.naver.com/place/35013366/home'];
  const graph=[org,{'@type':'WebSite','@id':base+'/#website',url:base+'/',name:brandName,alternateName:[site.name,'PLAYSTEAM'],description:site.description,inLanguage:'ko',publisher:{'@id':orgId}}];
  if(article) {
    const item={'@type':'Article','@id':base+page.url+'#article',headline:title,description,url:base+page.url,
      mainEntityOfPage:base+page.url,inLanguage:'ko',author:{'@id':orgId},publisher:{'@id':orgId}};
    if(image) item.image=image.startsWith('/') ? base + image : new URL(image,base+'/').href;
    // Existing dates identify the event, not necessarily the publication date.
    graph.push(item);
  }
  if(page.url!=='/') graph.push({'@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:site.name,item:base+'/'},
    {'@type':'ListItem',position:2,name:title,item:base+page.url}
  ]});
  return {'@context':'https://schema.org','@graph':graph};
}
