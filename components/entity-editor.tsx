'use client';
import {useEffect,useState} from 'react';
import {Button} from './ui/button';
import {Input} from './ui/input';
import {NativeSelect} from './ui/native-select';
import {Checkbox} from './ui/checkbox';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog';
import type {State} from '@/core/model';
export const entityLabels:Record<string,string>={employees:'Employees',brands:'Brands',pods:'Pods',processes:'Processes',rules:'Coverage rules',allocations:'Resource allocations',absences:'Leave & availability',holidays:'Public holidays'};
export function newRecord(s:State,entity:string,date:string):Record<string,unknown>{const id=crypto.randomUUID();return ({employees:{id,name:'',podId:s.pods[0]?.id,preferredOff:0,fixedOff:null,holidayOff:false,skills:s.processes.map(p=>p.id),active:true},brands:{id,name:'',podId:s.pods[0]?.id},pods:{id,name:'',leadId:s.employees[0]?.id},processes:{id,name:''},rules:{id,brandId:s.brands[0]?.id,processId:s.processes[0]?.id,calendar:'always',shift:'AM',minimum:1,dayMinimum:{}},allocations:{id,employeeId:s.employees[0]?.id,ruleId:s.rules[0]?.id,role:'primary'},absences:{id,employeeId:s.employees[0]?.id,start:date,end:date,type:'leave'},holidays:{date,name:''}} as Record<string,Record<string,unknown>>)[entity]}
export default function EntityEditor({state:s,entity,record,busy,onClose,onSave,apiError}:{apiError:string;state:State;entity:string;record:Record<string,unknown>|null;busy:boolean;onClose:()=>void;onSave:(value:Record<string,unknown>,remove?:boolean)=>Promise<void>}){
 const [draft,setDraft]=useState<Record<string,unknown>>({}),[overrides,setOverrides]=useState(''),[error,setError]=useState(''),[deleting,setDeleting]=useState(false);
 useEffect(()=>{setDraft(record??{});setOverrides(JSON.stringify(record?.dayMinimum??{},null,2));setError('');setDeleting(false)},[record]);
 const set=(key:string,value:unknown)=>setDraft(d=>({...d,[key]:value}));
 const text=(key:string,label:string,type='text')=><label className="field-label" key={key}>{label}<Input required type={type} value={String(draft[key]??'')} maxLength={80} onInput={e=>set(key,type==='number'?Number(e.currentTarget.value):e.currentTarget.value)} min={type==='number'?0:undefined} max={type==='number'?100:undefined}/></label>;
 const select=(key:string,label:string,options:{id:string;name:string}[],numeric=false)=><label className="field-label" key={key}>{label}<NativeSelect value={draft[key]===null?'none':String(draft[key]??'')} onChange={e=>set(key,e.currentTarget.value==='none'?null:numeric?Number(e.currentTarget.value):e.currentTarget.value)}>{options.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</NativeSelect></label>;
 const weekdayOptions=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((name,i)=>({id:String(i),name}));
 const checkbox=(key:string,label:string)=><label className="checkbox-field"><Checkbox checked={!!draft[key]} onCheckedChange={value=>set(key,value)}/>{label}</label>;
 const exists=(s[entity as keyof State] as unknown as Record<string,unknown>[]).some(x=>entity==='holidays'?x.date===record?.date:x.id===record?.id);
 return <Dialog open={!!record} onOpenChange={open=>!open&&onClose()}><DialogContent className="editor-dialog"><DialogTitle>{exists?'Edit':'Add'} {entityLabels[entity].toLowerCase()}</DialogTitle><DialogDescription>Save to revalidate every existing roster.</DialogDescription><form onSubmit={async e=>{e.preventDefault();setError('');try{const next={...draft};if(entity==='rules'){next.dayMinimum=JSON.parse(overrides);for(const key of Object.keys(next.dayMinimum as object))if(!/^[0-6]$|^\d{4}-\d{2}-\d{2}$/.test(key))throw Error('Overrides use weekday numbers 0–6 or YYYY-MM-DD.')}await onSave(next)}catch(e){setError(e instanceof Error?e.message:'Invalid value')}}} className="record-form">
 {'name' in draft&&text('name','Name')}
 {'podId' in draft&&select('podId','Pod',s.pods)}
 {'employeeId' in draft&&select('employeeId','Employee',s.employees)}
 {'leadId' in draft&&select('leadId','Pod lead',s.employees)}
 {'brandId' in draft&&select('brandId','Brand',s.brands)}
 {'processId' in draft&&select('processId','Process',s.processes)}
 {'ruleId' in draft&&select('ruleId','Brand, process, and shift',s.rules.map(r=>({id:r.id,name:`${s.brands.find(b=>b.id===r.brandId)?.name} / ${s.processes.find(p=>p.id===r.processId)?.name} / ${r.shift}`})))}
 {entity==='employees'&&<>{select('preferredOff','Preferred day off',weekdayOptions,true)}{select('fixedOff','Mandatory fixed day off',[{id:'none',name:'Flexible'},...weekdayOptions],true)}{checkbox('holidayOff','Public holidays are mandatory days off')}{checkbox('active','Employee is active')}<fieldset><legend>Qualified processes</legend><div className="skills-grid">{s.processes.map(p=><label key={p.id} className="checkbox-field"><Checkbox checked={(draft.skills as string[]??[]).includes(p.id)} onCheckedChange={checked=>set('skills',checked?[...(draft.skills as string[]),p.id]:(draft.skills as string[]).filter(id=>id!==p.id))}/>{p.name}</label>)}</div></fieldset></>}
 {entity==='rules'&&<>{select('calendar','Operating calendar',[{id:'always',name:'Every day, including holidays'},{id:'holidays-off',name:'Every day except public holidays'},{id:'sundays-holidays-off',name:'Sundays and public holidays off'}])}{select('shift','Shift (IST)',[{id:'AM',name:'Morning / 09:00–13:00'},{id:'PM',name:'Afternoon / 14:00–18:00'}])}{text('minimum','Minimum employees per shift','number')}<label className="field-label">Day-specific minimums (JSON)<Input value={overrides} onInput={e=>setOverrides(e.currentTarget.value)}/><span className="muted-copy">Use weekday 0–6 or a date. Example: {`{"1": 2, "2026-12-24": 3}`}</span></label></>}
 {entity==='allocations'&&select('role','Allocation role',[{id:'primary',name:'Primary owner'},{id:'backup',name:'Authorised backup'}])}
 {entity==='absences'&&<>{text('start','First day','date')}{text('end','Last day','date')}{select('type','Availability type',[{id:'leave',name:'Approved leave'},{id:'comp-off',name:'Approved comp-off'},{id:'unavailable',name:'Unavailable'}])}</>}
 {entity==='holidays'&&text('date','Date','date')}
 {(error||apiError)&&<p role="alert" className="text-destructive">{error||apiError}</p>}
 <div className="tools-row"><Button type="submit" disabled={busy}>Save record</Button>{exists&&<Button type="button" variant="ghost" onClick={()=>setDeleting(!deleting)}>Delete record</Button>}</div>
 {deleting&&<div className="delete-confirm"><p>Delete this record? Referenced records must be removed first.</p><Button type="button" variant="destructive" disabled={busy} onClick={()=>void onSave(draft,true)}>Confirm deletion</Button></div>}
 </form></DialogContent></Dialog>
}

