import { cellKey, monthDates, weekday, required, mandatoryStatus, type State, type Roster, type Conflict, type Employee, type Rule } from './model.ts';
export function eligible(s: State,e: Employee,r: Rule,date: string,roster: Roster): boolean {
 return e.active && e.skills.includes(r.processId) && s.allocations.some(a=>a.employeeId===e.id&&a.ruleId===r.id) && !mandatoryStatus(s,e,date) && roster.statuses[cellKey(e.id,date)]==='work';
}
// Each half-day is a bipartite matching. Augmenting paths avoid greedy double-bookings.
export function generate(s: State,month: string, previous?: Roster): Roster {
 const dates=monthDates(month), roster: Roster={month,statuses:{},duties:[],locks:previous?.locks??{},publishedAt:null,approvals:[],generatedAt:new Date().toISOString()};
 for(const e of s.employees) {
   let streak=0;
   for(const date of dates) {
     const mandatory=mandatoryStatus(s,e,date);
     const preferred=weekday(date)===e.preferredOff;
     // Fixed rest/absence cannot be overridden by a manual Work lock.
     const status=mandatory ?? roster.locks[cellKey(e.id,date)] ?? (preferred||streak>=6?'off':'work');
     roster.statuses[cellKey(e.id,date)]=status; streak=status==='work'?streak+1:0;
   }
 }
 const load: Record<string,number>={};
 for(const date of dates) for(const shift of ['AM','PM']) {
   const slots=s.rules.filter(r=>r.shift===shift).flatMap(r=>Array.from({length:required(s,r,date)},(_,i)=>({r,key:`${r.id}:${i}`})));
   const matches=new Map<string,typeof slots[number]>();
   const candidates=(r:Rule)=>s.employees.filter(e=>eligible(s,e,r,date,roster)).sort((a,b)=>{
     const primary=(e:Employee)=>s.allocations.some(x=>x.employeeId===e.id&&x.ruleId===r.id&&x.role==='primary')?0:1;
     return primary(a)-primary(b)||(load[a.id]??0)-(load[b.id]??0)||a.id.localeCompare(b.id);
   });
   slots.sort((a,b)=>candidates(a.r).length-candidates(b.r).length||a.key.localeCompare(b.key));
   function assign(slot:typeof slots[number],seen:Set<string>):boolean {
     for(const e of candidates(slot.r)) {
       if(seen.has(e.id))continue; seen.add(e.id);
       const old=matches.get(e.id);
       if(!old||assign(old,seen)){matches.set(e.id,slot);return true;}
     } return false;
   }
   for(const slot of slots)assign(slot,new Set());
   for(const [employeeId,slot] of matches){roster.duties.push({employeeId,ruleId:slot.r.id,date});load[employeeId]=(load[employeeId]??0)+1;}
 }
 return roster;
}
export function validate(s:State,r:Roster):Conflict[]{
 const issues:Conflict[]=[], dates=monthDates(r.month);
 const add=(c:Omit<Conflict,'id'>)=>issues.push({...c,id:`${c.type}|${c.date}|${c.ruleId??''}|${c.employeeId??''}|${issues.length}`});
 for(const date of dates){
  for(const rule of s.rules){
   const need=required(s,rule,date);
   const duties=r.duties.filter(d=>d.date===date&&d.ruleId===rule.id);
   const valid=new Set(duties.filter(d=>{const e=s.employees.find(e=>e.id===d.employeeId);return e&&eligible(s,e,rule,date,r)}).map(d=>d.employeeId));
   if(valid.size<need){const brand=s.brands.find(b=>b.id===rule.brandId)?.name;const process=s.processes.find(p=>p.id===rule.processId)?.name;add({severity:'error',type:'coverage',date,ruleId:rule.id,message:`${brand}: ${process} needs ${need}, has ${valid.size} (${rule.shift}).`,suggestion:'Review authorised backups, move a preferred off, or add qualified capacity.'});}
   if(!need&&duties.length)add({severity:'error',type:'closed',date,ruleId:rule.id,message:'Duties exist on a closed operating day.',suggestion:'Remove the duty or update the operating rule.'});
  }
  for(const e of s.employees){
   const key=cellKey(e.id,date),status=r.statuses[key],mand=mandatoryStatus(s,e,date);
   if(!status)add({severity:'error',type:'missing',date,employeeId:e.id,message:`${e.name} has no day status.`,suggestion:'Generate the month or set a status.'});
   if(mand&&status!==mand)add({severity:'error',type:'availability',date,employeeId:e.id,message:`${e.name} is ${mand}, but the roster says ${status}.`,suggestion:'Repair the roster to respect mandatory availability.'});
   if(status==='work'&&weekday(date)===e.preferredOff)add({severity:'warning',type:'preference',date,employeeId:e.id,message:`${e.name} works on their preferred day off.`,suggestion:'Coverage takes priority; agree an alternative weekly off.'});
   for(const shift of ['AM','PM']){
    const duties=r.duties.filter(d=>d.employeeId===e.id&&d.date===date&&s.rules.find(x=>x.id===d.ruleId)?.shift===shift);
    if(duties.length>1)add({severity:'error',type:'overlap',date,employeeId:e.id,message:`${e.name} has ${duties.length} overlapping ${shift} duties.`,suggestion:'Keep at most one responsibility per half-day.'});
   }
  }
 }
 for(const d of r.duties){const e=s.employees.find(e=>e.id===d.employeeId),rule=s.rules.find(x=>x.id===d.ruleId);if(!dates.includes(d.date)||!e||!rule||!eligible(s,e,rule,d.date,r))add({severity:'error',type:'invalid-duty',date:d.date,employeeId:d.employeeId,ruleId:d.ruleId,message:'Duty conflicts with availability, skills, allocation, or roster status.',suggestion:'Remove this duty or repair the affected date.'});}
 for(const e of s.employees){let streak=0;for(const date of dates){streak=r.statuses[cellKey(e.id,date)]==='work'?streak+1:0;if(streak>6)add({severity:'error',type:'rest',date,employeeId:e.id,message:`${e.name} works more than six consecutive days.`,suggestion:'Assign a rest day and recheck coverage.'});}}
 // Validate adjoining saved months as well, preventing a hidden boundary rest violation.
 const first=dates[0], priorDate=new Date(`${first}T12:00:00Z`); priorDate.setUTCDate(0);const priorMonth=priorDate.toISOString().slice(0,7), prior=s.rosters[priorMonth];
 if(prior)for(const e of s.employees){let n=0;for(const date of [...monthDates(priorMonth)].reverse()){if(prior.statuses[cellKey(e.id,date)]!=='work')break;n++;}for(const date of dates){if(r.statuses[cellKey(e.id,date)]!=='work')break;if(++n>6){add({severity:'error',type:'boundary-rest',date,employeeId:e.id,message:`${e.name} exceeds six consecutive days across months.`,suggestion:'Add rest at the month boundary.'});break;}}}
 return issues;
}
export function recommendations(s:State,r:Roster,ruleId:string,date:string){
 const rule=s.rules.find(x=>x.id===ruleId);if(!rule)return [];
 return s.employees.filter(e=>eligible(s,e,rule,date,r)&&!r.duties.some(d=>d.employeeId===e.id&&d.date===date&&s.rules.find(x=>x.id===d.ruleId)?.shift===rule.shift)).map(e=>({employeeId:e.id,name:e.name,reason:'Qualified, authorised, available, and free in this shift.'}));
}
export function coverage(s:State,r:Roster){const issues=validate(s,r),dates=monthDates(r.month);const total=dates.reduce((n,date)=>n+s.rules.filter(rule=>required(s,rule,date)>0).length,0);const gaps=issues.filter(i=>i.type==='coverage').length;return{total,gaps,percent:total?Math.floor(1000*(total-gaps)/total)/10:100,errors:issues.filter(i=>i.severity==='error').length,warnings:issues.filter(i=>i.severity==='warning').length};}
