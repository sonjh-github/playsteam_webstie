import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../supabase.public.json',import.meta.url),'utf8'));
export async function rpc(name, body={}) {
  const response = await fetch(`${process.env.SUPABASE_URL || config.url}/rest/v1/rpc/${name}`, {
    method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY || config.publishableKey,'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(10000),
  });
  if(!response.ok)throw new Error(`Homepage read failed: ${response.status}`);
  return response.json();
}
