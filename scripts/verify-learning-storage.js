import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import '../study-learning.js';
const L=globalThis.KotobaStudyLearning;
const empty=()=>({started_at:null,ended_at:null,active_ms:0,elapsed_ms:0,confirmed:[],completed:false,ratings:null});
let record={id:crypto.randomUUID(),sequence:1,started_at:new Date().toISOString(),protocol:L.protocol,consent_version:'comparison-daily-3',run_type:'pilot',is_test:true,language:'ja',order:null,planned_minutes:0,
    profile:{jlpt:'N3',years:'1to3',games:'weekly',known:null,level_self:'',test_language:'en'},stage:'registering',position:0,cards:{...empty(),index:0},game:{...empty(),completed_tasks:0,game_stage:'opening',sample_count:0,issue_count:0},final:null,
    assignment:null,protocol_confirmed:false,tests:{pre:L.makeQuiz(L.words.map(w=>w.id)),cards:null,game:null}};
const token=crypto.randomBytes(32).toString('hex');
async function post(op,p=record,key=token){
    const response=await fetch('https://lzjbxukiptyyzebbvrro.supabase.co/functions/v1/record-study',{method:'POST',headers:{origin:'http://127.0.0.1:8000','content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({op,record:p}),signal:AbortSignal.timeout(20000)});
    return {status:response.status,body:await response.json()};
}
const initial=structuredClone(record),start=await post('start');assert.equal(start.status,200);
assert.deepEqual(await post('start',initial),start,'Registration retries return the same assignment');
record={...record,assignment:start.body.assignment,order:start.body.order,stage:'pretest',sequence:2};
assert.equal((await post('save')).status,200);
record.tests.pre.items[0].answer=4;record.sequence++;
assert.equal((await post('save')).status,200,'Partial answers save');
record.tests.pre.items.forEach(item=>item.answer=0);record.tests.pre.submitted_at=new Date().toISOString();record.tests.pre.score=12;record.stage='ready';record.sequence++;
assert.equal((await post('save')).status,200);
let changed=structuredClone(record);changed.sequence++;changed.tests.pre.items[0].answer=4;changed.tests.pre.score=11;
assert.equal((await post('save',changed)).status,409,'Submitted answers are immutable even with a consistent recomputed score');
changed=structuredClone(record);changed.sequence++;changed.tests.pre.items[0].choices.reverse();
assert.equal((await post('save',changed)).status,409,'Submitted choice order is immutable');
changed=structuredClone(record);changed.tests.pre.items[0].id=changed.tests.pre.items[1].id;
assert.equal((await post('save',changed)).status,400,'Duplicate word IDs rejected');
changed=structuredClone(record);changed.tests.pre.items[0].choices=[0,0,2,3];
assert.equal((await post('save',changed)).status,400,'Repeated choice IDs rejected');
changed=structuredClone(record);changed.tests.pre.score=11;
assert.equal((await post('save',changed)).status,400,'Incorrect score rejected');
record.sequence++;record.stage='withdrawn';assert.equal((await post('save')).status,200);
console.log('PASS: live registration retry, partial save, frozen submitted answers/options, duplicate IDs, score validation, test withdrawal',start.body.code);
