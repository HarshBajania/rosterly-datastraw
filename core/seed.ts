import type { State } from './model.ts';
export function seed(): State {
 const names=['Aarav Shah','Diya Mehta','Kabir Rao','Ananya Iyer','Rohan Desai','Ishita Nair','Vivaan Patel','Meera Joshi','Arjun Kulkarni','Sana Khan','Aditya Menon','Kavya Singh','Reyansh Jain','Tara Kapoor','Dhruv Bhat','Nisha Verma','Krish Malhotra','Aisha Ansari','Dev Sharma','Riya Sethi','Neil Fernandes','Zoya Sheikh','Yash Gupta','Mira Das','Ishan Bose','Anika Reddy','Sahil Roy','Pooja Pillai','Ved Trivedi','Sara Dsouza','Om Chavan','Leena Thomas','Aryan Ghosh','Sia Bansal','Rahul Shetty','Priya Sen'];
 const brands=['Bloom & Root','Urban Thread','Daily Harvest','Bare Ritual','Paw & Co','Copper Cup','Moonlit Home','Good Grain','Fresh Theory','Kind Earth','True Stride','Petal Studio','Nourish Lab','Little Nest','Peak Form','Wild Coast','Quiet Hour','The Green Edit','Glow Works','Paper Trail','Nova Living','Fable Foods','Moss Essentials','Orbit Gear','Sunday Studio'];
 const s: State={employees:[],brands:[],pods:[],processes:[{id:'cs',name:'Customer support'},{id:'acc',name:'Cart recovery'},{id:'ndr',name:'Delivery follow-up'},{id:'ret',name:'Retention'}],rules:[],allocations:[],absences:[],holidays:[{date:'2026-12-25',name:'Christmas (sample calendar)'},{date:'2027-01-26',name:'Republic Day (sample calendar)'}],rosters:{},snapshots:[],audit:[]};
 s.pods=['Growth','Care','Experience'].map((name,i)=>({id:`p${i}`,name,leadId:`e${i*10}`}));
 s.employees=names.map((name,i)=>({id:`e${i}`,name,podId:`p${i<30?Math.floor(i/10):i%3}`,preferredOff:i<12?(i%6)+1:i<20?0:(i%7),fixedOff:null,holidayOff:false,skills:s.processes.map(p=>p.id),active:true}));
 s.brands=brands.map((name,i)=>({id:`b${i}`,name,podId:`p${i%3}`}));
 for(let i=0;i<25;i++) {
   for(let j=0;j<2;j++) {
     const id=`r${i}-${j}`;
     const processId=j===0?'cs':i%3===0?'ndr':i%3===1?'acc':'ret';
     s.rules.push({id,brandId:`b${i}`,processId,calendar:i<6?'always':i<12?'holidays-off':j===0&&i===20?'always':'sundays-holidays-off',shift:j===0?'AM':'PM',minimum:i===24&&j===0?2:1,dayMinimum:{}});
     const owners=i<20?[i]:i===24&&j===0?[28,29]:[20+(i-20)*2+j];
     for(const e of owners) s.allocations.push({id:`a${id}-${e}`,employeeId:`e${e}`,ruleId:id,role:'primary'});
     // Relief staff are explicitly authorised, not silently borrowed from another brand.
     for(let e=30;e<36;e++) s.allocations.push({id:`a${id}-${e}`,employeeId:`e${e}`,ruleId:id,role:'backup'});
   }
 }
 s.absences=[{id:'leave-demo',employeeId:'e3',start:'2026-12-14',end:'2026-12-15',type:'leave'},{id:'comp-demo',employeeId:'e22',start:'2026-12-09',end:'2026-12-09',type:'comp-off'}];
 return s;
}

