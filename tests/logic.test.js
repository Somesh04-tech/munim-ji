// Run: node tests/logic.test.js
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','munim-ji.html'),'utf8');
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const ctx={console};vm.createContext(ctx);
vm.runInContext(js+';globalThis.T={parseSpokenAmount,matchMember,waLink,toCsv,parseSms,classifySms,randomCreditSms,interpret,pendingMembers,computeTotals,LANG,MEMBERS,SIM_SAMPLES};',ctx);
const {parseSpokenAmount,matchMember,waLink,toCsv,parseSms,classifySms,randomCreditSms,interpret,pendingMembers,computeTotals,LANG,MEMBERS,SIM_SAMPLES}=ctx.T;
let fail=0;const eq=(a,b,m)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok){fail++;console.log('FAIL',m,'\n got',JSON.stringify(a),'\n want',JSON.stringify(b));}};
// SMS classification: credits are read, everything else is ignored
const cls=SIM_SAMPLES.map(x=>{const c=classifySms(x.text);return c.kind==='credit'?[c.name,c.amount]:c.reason;});
eq(cls,[["Ramesh Patil",2000],["Priya Sharma",2000],["Venkatesh Reddy",2000],["Lakshmi Iyer",2000],["Suresh Kumar",500],'otp','debit','debit','unrecognised'],'classify samples');
eq(classifySms('Your OTP is 1234 for Rs 2000 credited from RAMESH PATIL').reason,'otp','otp wins even with credit words');
eq(classifySms('Happy Diwali from your bank!').reason,'not_credit','not a credit');
let allCredit=true;for(let i=0;i<200;i++){const t=randomCreditSms();const c=classifySms(t);if(c.kind!=='credit'||!c.amount||!c.name){allCredit=false;console.log('bad random',t,c);break;}}
eq(allCredit,true,'random credits all parse');
const en=LANG.en, I=(t,s)=>{const r=interpret(t,s,en);return JSON.parse(JSON.stringify(r));};
eq(I('Chit fund','await_category'),{type:'category',cat:'chit',forWhom:null},'chit');
eq(I('bhishi','await_category').cat,'chit','bhishi');
eq(I('Personal.','await_category').cat,'personal','personal');
eq(I('Send to Sunil','await_category'),{type:'category',cat:'other',forWhom:'Sunil'},'send to');
eq(I('for someone else','await_category'),{type:'category',cat:'other',forWhom:null},'someone else');
eq(I('Sunil bhai','await_other_name'),{type:'name',value:'Sunil Bhai'},'name');
eq(I('give it to Anil please','await_other_name'),{type:'name',value:'Anil'},'name2');
eq(I('Yes','await_confirm').type,'yes','yes');
eq(I('haan','await_confirm').type,'yes','haan');
eq(I('avunu','await_confirm').type,'yes','avunu');
eq(I('not correct','await_confirm').type,'no','not correct');
eq(I('illa','await_confirm').type,'no','illa');
eq(I('no, personal','await_confirm'),{type:'category',cat:'personal',forWhom:null},'correction');
eq(I("Who hasn't paid this month?",'await_confirm').type,'pending','pending global');
eq(I('How much came in?','await_category').type,'totals','totals global');
eq(I('cancel','await_category').type,'cancel','cancel');
eq(I('change language','idle').type,'change_language','lang');
eq(I('what is the weather','await_category').type,'unclear','unclear');
eq(I('yes','idle').type,'unclear','yes idle');
const now=new Date();const led=[{name:'Ramesh Patil',amount:2000,cat:'chit',date:now},{name:'Suresh Kumar',amount:500,cat:'personal',date:now}];
eq(pendingMembers(led,MEMBERS,now).length,7,'pending');
eq(JSON.parse(JSON.stringify(computeTotals(led,now))),{total:2500,chit:2000,personal:500,other:0},'totals');
eq(I('download the sheet','await_confirm').type,'export','export global');
const d=new Date(2026,10,28);
const csv=toCsv([{date:d,name:'Ramesh Patil',amount:2000,cat:'chit',forWhom:null},{date:d,name:'=HACK, "X"',amount:500,cat:'other',forWhom:'Sunil'}],en);
eq(csv.split('\r\n'),['Date,Name,Amount,Category,For whom','2026-11-28,Ramesh Patil,2000,Chit fund,',`2026-11-28,"'=HACK, ""X""",500,Someone else,Sunil`,''],'csv');
// Step 3: reminders
eq(I('remind them','idle').type,'remind','remind');
eq(I('send reminders to the pending ones','idle').type,'remind','remind beats pending');
eq(I("who hasn't paid",'idle').type,'pending','pending still works');
eq(I('haan','await_remind_confirm').type,'yes','remind yes');
eq(I('nahi','await_remind_confirm').type,'no','remind no');
eq(I('skip','reminding').type,'skip','skip');
eq(I('next one','reminding').type,'skip','next');
eq(I('open it','reminding').type,'tap_hint','tap hint');
eq(I('stop','reminding').type,'cancel','stop reminders');
const link=waLink(MEMBERS[1],en);
eq(link.startsWith('https://wa.me/919800000002?text='),true,'wa.me link');
eq(decodeURIComponent(link.split('text=')[1]),"Namaskar Sunita, this month's chit amount of Rs 2,000 is pending. Please pay when convenient. Thank you.",'reminder text');
// Step 4: spoken amounts
const A=t=>parseSpokenAmount(t,en);
eq([A('2000'),A('2,000 rupees'),A('two thousand'),A('fifteen hundred'),A('two thousand five hundred'),A('1 lakh'),A('2k'),A('chit fund'),A('option 2'),A('rs 1500 for chit')],
   [2000,2000,2000,1500,2500,100000,2000,null,null,1500],'spoken amounts');
eq(I('chit fund 1500','await_category'),{type:'category',cat:'chit',forWhom:null,amount:1500},'amount noted with category');
eq(I('yes two thousand','await_confirm'),{type:'yes',amount:2000},'amount noted with yes');
// Step 4: fuzzy member names
const M=t=>{const m=matchMember(t,MEMBERS);return m?[m.member.name,m.exact]:null;};
eq([M('Venkatesh'),M('venkatesh reddy'),M('vyankatesh'),M('laxmi'),M('venkatesh redy'),M('mohamad ansari'),M('Anil'),M('xyz')],
   [['Venkatesh Reddy',true],['Venkatesh Reddy',true],['Venkatesh Reddy',false],['Lakshmi Iyer',false],['Venkatesh Reddy',false],['Mohammed Ansari',false],null,null],'fuzzy names');
// Step 4: "has X paid?"
eq(I('has venkatesh paid','idle'),{type:'member_status',name:'venkatesh'},'has X paid');
eq(I('did laxmi pay this month','await_category'),{type:'member_status',name:'laxmi'},'did X pay (global)');
eq(I('has venkatesh not paid','idle'),{type:'member_status',name:'venkatesh'},'has X not paid');
eq(I('who has not paid','idle').type,'pending','who has not paid stays pending');
eq(I('has everyone paid','idle').type,'pending','has everyone paid -> pending list');
eq(I('haan','await_name_confirm').type,'yes','name confirm yes');
eq(I('illa','await_name_confirm').type,'no','name confirm no');
console.log(fail?fail+' failures':'all passed');
process.exitCode=fail?1:0;
