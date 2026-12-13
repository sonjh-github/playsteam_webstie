import { rpc } from '../server/content.js';
import { renderPage } from '../server/render.js';
export async function GET() {
  try {
    const xml = renderPage('/sitemap.xml', await rpc('homepage_content'));
    return new Response(xml, {headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  } catch {
    return new Response('Sitemap temporarily unavailable', {status:503,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}});
  }
}
