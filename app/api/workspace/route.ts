import { env } from 'cloudflare:workers';
import { seed } from '@/core/seed';
import { generate } from '@/core/engine';
import { command } from '@/core/commands';
import type { State } from '@/core/model';
export const dynamic='force-dynamic';
const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
const json=(data:unknown,status=200,extra:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{...headers,...extra}});
function workspaceId(req:Request){return req.headers.get('cookie')?.match(/(?:^|;\s*)roster_workspace=([a-f0-9-]{36})\b/)?.[1];}
async function read(req:Request){const id=workspaceId(req);if(!id)return null;return env.DB!.prepare('SELECT state, revision FROM workspaces WHERE id = ?').bind(id).first<{state:string;revision:number}>();}
export async function GET(req:Request){
 try{const row=await read(req);if(row)return json({state:JSON.parse(row.state),revision:row.revision});
 const id=crypto.randomUUID(),s=seed();s.rosters['2026-12']=generate(s,'2026-12');
 await env.DB!.prepare('INSERT INTO workspaces (id,state,revision,updated_at) VALUES (?,?,0,?)').bind(id,JSON.stringify(s),new Date().toISOString()).run();
 return json({state:s,revision:0},200,{'Set-Cookie':`roster_workspace=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${new URL(req.url).protocol==='https:'?'; Secure':''}`});
 }catch{return json({error:'The database is unavailable. Please retry.'},503)}
}
export async function POST(req:Request){
 try{
 const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin)return json({error:'Request origin rejected.'},403);
 const raw=await req.text();if(raw.length>100000)return json({error:'Request too large.'},413);
 const body=JSON.parse(raw);const row=await read(req);if(!row)return json({error:'Open a demo workspace first.'},401);
 if(body.revision!==row.revision)return json({error:'Another tab changed this workspace. Reload before editing.'},409);
 const next=command(JSON.parse(row.state) as State,body);
 const result=await env.DB!.prepare('UPDATE workspaces SET state=?, revision=revision+1, updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(next),new Date().toISOString(),workspaceId(req),row.revision).run();
 if(!result.meta.changes)return json({error:'Concurrent edit detected. Reload before editing.'},409);
 return json({state:next,revision:row.revision+1});
 }catch(e){return json({error:e instanceof Error?e.message:'Unable to save change.'},400)}
}
