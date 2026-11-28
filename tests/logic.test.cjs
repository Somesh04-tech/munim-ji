// Run: node tests/logic.test.cjs
const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'..','munim-ji.html'),'utf8');
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const ctx={console};vm.createContext(ctx);
vm.runInContext(js+';globalThis.T={findWake,detectLang,devaToLatin,parseSpokenAmount,matchMember,waLink,toCsv,parseSms,classifySms,randomCreditSms,interpret,pendingMembers,computeTotals,LANG,MEMBERS,SIM_SAMPLES};',ctx);
const {findWake,detectLang,devaToLatin,parseSpokenAmount,matchMember,waLink,toCsv,parseSms,classifySms,randomCreditSms,interpret,pendingMembers,computeTotals,LANG,MEMBERS,SIM_SAMPLES}=ctx.T;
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
eq([M('sunil'),M('rakesh')],[null,['Ramesh Patil',false]],'Sunil is not Sunita; Rakesh may be Ramesh');
eq(I('has venkatesh paid','idle'),{type:'member_status',name:'venkatesh'},'has X paid');
eq(I('did laxmi pay this month','await_category'),{type:'member_status',name:'laxmi'},'did X pay (global)');
eq(I('has venkatesh not paid','idle'),{type:'member_status',name:'venkatesh'},'has X not paid');
eq(I('who has not paid','idle').type,'pending','who has not paid stays pending');
eq(I('has everyone paid','idle').type,'pending','has everyone paid -> pending list');
eq(I('haan','await_name_confirm').type,'yes','name confirm yes');
eq(I('illa','await_name_confirm').type,'no','name confirm no');
// Step 5: every language has every key the English table has, with the same type
const missing=[];
const walk=(a,b,path)=>{for(const k of Object.keys(a)){const p=path+'.'+k;if(!(k in b)){missing.push(p);continue;}
  if(typeof a[k]!==typeof b[k]&&!(a[k] instanceof RegExp)) missing.push(p+' (type)');
  else if(a[k]&&typeof a[k]==='object'&&!Array.isArray(a[k])&&!(a[k] instanceof RegExp)&&!['units','tens','scales'].includes(k)) walk(a[k],b[k],p);}};
['hi','mr'].forEach(c=>walk(en,LANG[c],c));
eq(missing,[],'language key parity');
// Step 5: Hindi
const hi=LANG.hi, H=(t,s)=>JSON.parse(JSON.stringify(interpret(t,s,hi)));
eq(H('चिट फंड','await_category').cat,'chit','hi chit');
eq(H('पर्सनल है','await_category').cat,'personal','hi personal');
eq(H('सुनील को दे दो','await_category'),{type:'category',cat:'other',forWhom:'सुनील'},'hi send to Sunil');
eq(H('किसी और के लिए','await_category'),{type:'category',cat:'other',forWhom:null},'hi someone else');
eq(['हाँ','हां जी','ठीक है','haan'].map(x=>H(x,'await_confirm').type),['yes','yes','yes','yes'],'hi yes');
eq(['नहीं','गलत','nahi'].map(x=>H(x,'await_confirm').type),['no','no','no'],'hi no');
eq(H('नहीं, पर्सनल','await_confirm').cat,'personal','hi correction');
eq(['किसने नहीं दिया','कितना आया','याद दिलाओ','भाषा बदलो','रहने दो','डाउनलोड करो','who hasnt paid'].map(x=>H(x,'idle').type),
   ['pending','totals','remind','change_language','cancel','export','pending'],'hi commands');
eq(H('क्या वेंकटेश ने पैसे दिए','idle'),{type:'member_status',name:'वेंकटेश'},'hi has X paid');
eq(H('चिट फंड डेढ़ हज़ार','await_category').amount,1500,'hi amount with category');
eq(['दो हजार','डेढ़ हज़ार','ढाई हजार','पांच सौ','पाँच सौ','२०००','हजार रुपये'].map(x=>parseSpokenAmount(x,hi)),[2000,1500,2500,500,500,2000,1000],'hi amounts');
eq(parseSpokenAmount('सुनील को दे दो',hi),null,'hi "do" (give) is not an amount');
// Step 5: Marathi
const mr=LANG.mr, R=(t,s)=>JSON.parse(JSON.stringify(interpret(t,s,mr)));
eq(['भिशी','भिशीचे आहेत','वैयक्तिक','माझे आहेत'].map(x=>R(x,'await_category').cat),['chit','chit','personal','personal'],'mr categories');
eq(R('सुनीलला दे','await_category'),{type:'category',cat:'other',forWhom:'सुनील'},'mr send to Sunil');
eq(R('सुनीलसाठी','await_category'),{type:'category',cat:'other',forWhom:'सुनील'},'mr for Sunil');
eq(R('दुसऱ्यासाठी','await_category'),{type:'category',cat:'other',forWhom:null},'mr someone else');
eq(['हो','होय','बरोबर','ho'].map(x=>R(x,'await_confirm').type),['yes','yes','yes','yes'],'mr yes');
eq(['नाही','नको','kadhu'].map(x=>R(x,'await_confirm').type),['no','no','no'],'mr no');
eq(['कोणी भरले नाही','किती आले','आठवण पाठवा','भाषा बदला','राहू दे'].map(x=>R(x,'idle').type),['pending','totals','remind','change_language','cancel'],'mr commands');
eq(R('वेंकटेशने पैसे भरले का','idle'),{type:'member_status',name:'वेंकटेश'},'mr has X paid');
eq(R('सगळ्यांनी भरले का','idle').type,'pending','mr has everyone paid');
eq(['दोन हजार','दीड हजार','अडीच हजार','पाचशे','शंभर'].map(x=>parseSpokenAmount(x,mr)),[2000,1500,2500,500,100],'mr amounts');
// Step 5: names spoken in Devanagari match SMS names
eq([devaToLatin('रमेश'),devaToLatin('वेंकटेश'),devaToLatin('सुनीता')],['ramesh','venkatesh','suneeta'],'transliteration');
eq([M('वेंकटेश'),M('लक्ष्मी'),M('रमेश पाटील'),M('व्यंकटेश'),M('सुनील')],
   [['Venkatesh Reddy',true],['Lakshmi Iyer',true],['Ramesh Patil',true],['Venkatesh Reddy',true],null],'Devanagari names (व्यंकटेश is the Marathi spelling)');
// A3: wake word in every script; the words after it are the command
const W=t=>{const h=findWake(t);return h?h.rest:null;};
eq([W('Munim Ji'),W("Munim ji, what's my account balance?"),W('ok munimji how many people still have to pay'),W('मुनीम जी मेरा बैलेंस कितना है'),
    W('ಮುನೀಮ್ ಜೀ'),W('முனீம் ஜீ'),W('మునీమ్ జీ'),W('what is my balance'),W('Muneem jee total')],
   ['',"whats my account balance",'how many people still have to pay','मेरा बैलेंस कितना है','','','',null,'total'],'wake word');
// A4: language of an utterance
eq(['what is my balance','मेरा बैलेंस कितना है','माझे पैसे किती आले','ನನ್ನ ಬ್ಯಾಲೆನ್ಸ್ ಎಷ್ಟು','என் இருப்பு எவ்வளவு','నా బ్యాలెన్స్ ఎంత'].map(detectLang),
   ['en','hi','mr','kn','ta','te'],'detect language');
console.log(fail?fail+' failures':'all passed');
process.exitCode=fail?1:0;
