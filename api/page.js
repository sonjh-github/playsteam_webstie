import { rpc } from '../server/content.js';
import { renderPage } from '../server/render.js';
export async function GET(request) {
  const path=new URL(request.url).searchParams.get('path') || '/';
  if(!/^\/(?:about\/|about\/philosophy\/|programs\/(?:[a-z-]+\/)?|archive\/|playsteam\/(?:[\p{L}\p{N}._-]+\/)?)?$/u.test(path))return new Response('Not found',{status:404});
  try {
    const html=renderPage(path,await rpc('homepage_content'));
    if(!html)return new Response(renderPage('/404.html',{settings:{site:{name:'플레이스팀'}},articles:[]}),{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }catch(error){
    console.error('Homepage rendering failed',error instanceof Error ? error.message : 'Unknown error');
    return new Response('홈페이지를 잠시 불러오지 못했습니다. 잠시 후 다시 접속해 주세요.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  }
}
