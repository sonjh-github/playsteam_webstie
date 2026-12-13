import { rpc } from '../server/content.js';
const mime={webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',svg:'image/svg+xml'};
export async function GET(request) {
  const path=new URL(request.url).searchParams.get('path') || '';
  if(!/^\/assets\/(img|uploads)\/[\p{L}\p{N}._/-]+\.(?:webp|jpe?g|png|svg)$/u.test(path) || path.split('/').includes('..'))return new Response('Not found',{status:404});
  try {
    const image=await rpc('homepage_image',{p_path:path});
    if(!image)return new Response('Not found',{status:404});
    return new Response(Buffer.from(image.base64,'base64'),{headers:{'Content-Type':mime[path.split('.').pop()],'Cache-Control':'public,max-age=3600','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'",'Referrer-Policy':'no-referrer'}});
  }catch(error){console.error('Homepage image read failed');return new Response('Unavailable',{status:503});}
}
