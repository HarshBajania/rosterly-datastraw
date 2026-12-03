import { z } from 'zod';
import { seed } from './seed.ts';
import { generate, validate, eligible } from './engine.ts';
import { cellKey, monthDates, type State, type Status } from './model.ts';
const id=z.string().min(1).max(80), name=z.string().trim().min(1).max(80), day=z.number().int().min(0).max(6);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,'Invalid date');
const status=z.enum(['work','off','leave','comp-off','unavailable','holiday']);
const schemas={
 employees:z.object({id,name,podId:id,preferredOff:day,fixedOff:day.nullable(),holidayOff:z.boolean(),skills:z.array(id).max(30),active:z.boolean()}),
 brands:z.object({id,name,podId:id}),
 pods:z.object({id,name,leadId:id}),
 processes:z.object({id,name}),
 rules:z.object({id,brandId:id,processId:id,calendar:z.enum(['always','holidays-off','sundays-holidays-off']),shift:z.enum(['AM','PM']),minimum:z.number().int().min(0).max(100),dayMinimum:z.record(z.number().int().min(0).max(100))}),
 allocations:z.object({id,employeeId:id,ruleId:id,role:z.enum(['primary','backup'])}),
 absences:z.object({id,employeeId:id,start:date,end:date,type:z.enum(['leave','comp-off','unavailable'])}).refine(a=>a.end>=a.start,'End must follow start'),
 holidays:z.object({date,name}),
};
function checkRelations(s:State){
 const has=(items:{id:string}[],id:string)=>items.some(x=>x.id===id);
 for(const e of s.employees)if(!has(s.pods,e.podId)||e.skills.some(id=>!has(s.processes,id)))throw Error('Employee needs an existing pod and process skills.');
 for(const p of s.pods)if(!has(s.employees,p.leadId))throw Error('Choose an existing employee as pod lead.');
 for(const b of s.brands)if(!has(s.pods,b.podId))throw Error('Brand needs an existing pod.');
 for(const r of s.rules)if(!has(s.brands,r.brandId)||!has(s.processes,r.processId))throw Error('Rule needs an existing brand and process.');
 for(const a of s.allocations)if(!has(s.employees,a.employeeId)||!has(s.rules,a.ruleId))throw Error('Allocation needs an existing employee and coverage rule.');
 for(const a of s.absences)if(!has(s.employees,a.employeeId))throw Error('Absence needs an existing employee.');
}
export function command(current:State,input:unknown):State{
 const c=z.object({action:z.string(),month:z.string().default('2026-12'),data:z.unknown().optional()}).parse(input);monthDates(c.month);
 let s=structuredClone(current);const r=s.rosters[c.month];let message='';
 const invalidate=()=>{for(const roster of Object.values(s.rosters)){roster.publishedAt=null;roster.approvals=[];}};
 if(c.action==='generate'){s.rosters[c.month]=generate(s,c.month,r);message=`Generated ${c.month}; manual locks preserved.`;}
 else if(c.action==='repair'){
  if(!r)throw Error('Generate a roster first.');
  const impacted=new Set(validate(s,r).filter(i=>i.severity==='error').map(i=>i.date));
  const fresh=generate(s,c.month,r);
  for(const d of impacted){for(const e of s.employees)r.statuses[cellKey(e.id,d)]=fresh.statuses[cellKey(e.id,d)];r.duties=r.duties.filter(x=>x.date!==d).concat(fresh.duties.filter(x=>x.date===d));}
  r.publishedAt=null;r.approvals=[];message=`Repaired ${impacted.size} affected dates; other dates unchanged.`;
 }
 else if(c.action==='cell'){
  if(!r)throw Error('Generate a roster first.');const d=z.object({employeeId:id,date,status}).parse(c.data);
  if(!s.employees.some(e=>e.id===d.employeeId)||!monthDates(c.month).includes(d.date))throw Error('Unknown employee or date.');
  r.statuses[cellKey(d.employeeId,d.date)]=d.status;r.locks[cellKey(d.employeeId,d.date)]=d.status;
  if(d.status!=='work')r.duties=r.duties.filter(x=>!(x.employeeId===d.employeeId&&x.date===d.date));
  r.publishedAt=null;r.approvals=[];message=`Changed ${s.employees.find(e=>e.id===d.employeeId)?.name} to ${d.status} on ${d.date}.`;
 }
 else if(c.action==='unlock'){
  if(!r)throw Error('Generate a roster first.');const d=z.object({employeeId:id,date}).parse(c.data);delete r.locks[cellKey(d.employeeId,d.date)];r.publishedAt=null;r.approvals=[];message='Removed manual day lock.';
 }
 else if(c.action==='duty'){
  if(!r)throw Error('Generate a roster first.');const d=z.object({employeeId:id,ruleId:id,date,remove:z.boolean().optional()}).parse(c.data);
  if(!monthDates(c.month).includes(d.date))throw Error('Date is outside this roster.');
  if(d.remove)r.duties=r.duties.filter(x=>!(x.employeeId===d.employeeId&&x.ruleId===d.ruleId&&x.date===d.date));
  else{const e=s.employees.find(e=>e.id===d.employeeId),rule=s.rules.find(x=>x.id===d.ruleId);if(!e||!rule||!eligible(s,e,rule,d.date,r))throw Error('Employee must be available, skilled, and authorised.');if(r.duties.some(x=>x.date===d.date&&x.employeeId===d.employeeId&&s.rules.find(rule=>rule.id===x.ruleId)?.shift===rule.shift))throw Error('This employee already has a duty in this shift.');r.duties.push({employeeId:d.employeeId,ruleId:d.ruleId,date:d.date});}
  r.publishedAt=null;r.approvals=[];message='Updated duty; revalidated the whole month.';
 }
 else if(c.action==='upsert'||c.action==='delete'){
  const d=z.object({entity:z.enum(['employees','brands','pods','processes','rules','allocations','absences','holidays']),value:z.any()}).parse(c.data);
  const key=d.entity==='holidays'?'date':'id';const list=s[d.entity] as unknown as Record<string,unknown>[];
  if(c.action==='delete'){const target=id.parse(d.value[key]);const idx=list.findIndex(x=>x[key]===target);if(idx<0)throw Error('Record not found.');list.splice(idx,1);}
  else{const value=schemas[d.entity].parse(d.value) as Record<string,unknown>;const idx=list.findIndex(x=>x[key]===value[key]);if(idx<0){if(list.length>=1000)throw Error('Demo limit reached.');list.push(value)}else list[idx]=value;}
  checkRelations(s);invalidate();message=`${c.action==='delete'?'Removed':'Saved'} ${d.entity}; roster approval reset.`;
 }
 else if(c.action==='approve'){
  if(!r)throw Error('Generate a roster first.');const podId=id.parse((c.data as {podId:string})?.podId);if(!s.pods.some(p=>p.id===podId))throw Error('Unknown pod.');
  if(validate(s,r).some(i=>i.severity==='error'))throw Error('Resolve mandatory conflicts before approval.');
  r.approvals=[...new Set([...r.approvals,podId])];message=`Recorded demo approval for ${s.pods.find(p=>p.id===podId)?.name}.`;
 }
 else if(c.action==='publish'){
  if(!r)throw Error('Generate a roster first.');const errors=validate(s,r).filter(i=>i.severity==='error');if(errors.length)throw Error(`Publication blocked: ${errors.length} mandatory conflicts.`);
  if(s.pods.some(p=>!r.approvals.includes(p.id)))throw Error('Record all pod approvals before publishing.');r.publishedAt=new Date().toISOString();message=`Published ${c.month}.`;
 }
 else if(c.action==='snapshot'){if(!r)throw Error('Generate a roster first.');const label=name.parse((c.data as {name:string})?.name);s.snapshots=[{name:label,roster:structuredClone(r)},...s.snapshots].slice(0,8);message=`Saved comparison plan: ${label}.`;}
 else if(c.action==='restore'){const index=z.number().int().min(0).parse((c.data as {index:number})?.index),snap=s.snapshots[index];if(!snap)throw Error('Plan not found.');s.rosters[snap.roster.month]=structuredClone(snap.roster);s.rosters[snap.roster.month].publishedAt=null;s.rosters[snap.roster.month].approvals=[];message='Restored comparison plan; current rules will revalidate it.';}
 else if(c.action==='reset'){s=seed();s.rosters[c.month]=generate(s,c.month);message='Reset this private demo workspace.';}
 else throw Error('Unknown action.');
 s.audit=[{at:new Date().toISOString(),message},...s.audit].slice(0,150);return s;
}
