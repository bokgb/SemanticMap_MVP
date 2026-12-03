import assert from 'node:assert/strict';
import handler from '../api/gemini.js';

const original={fetch:globalThis.fetch,key:process.env.GEMINI_API_KEY,model:process.env.GEMINI_MODEL};
const sent=[];
process.env.GEMINI_API_KEY='local-test-placeholder';delete process.env.GEMINI_MODEL;
globalThis.fetch=async(url,options)=>{sent.push({url,options,body:JSON.parse(options.body)});return {ok:true,status:200,headers:new Headers({'Content-Type':'application/json'}),json:async()=>({modelVersion:'gemini-4-hydrogen',candidates:[{content:{parts:[{text:'{"ok":true}'}]}}]})};};
async function request(body,method='POST'){
    const response={headers:{},statusCode:200,setHeader(k,v){this.headers[k]=v;},status(code){this.statusCode=code;return this;},json(value){this.body=value;return this;}};
    await handler({method,headers:{'x-game-session':crypto.randomUUID(),'x-forwarded-for':'192.0.2.83'},body},response);return response;
}
try{
    const schema={type:'OBJECT',properties:{ok:{type:'BOOLEAN'}},required:['ok']};
    const body={contents:[{parts:[{text:'test'}]}],generationConfig:{temperature:.35,topP:.9,topK:20,top_p:.8,top_k:10,response_mime_type:'application/json',response_schema:schema,maxOutputTokens:512,thinkingConfig:{thinkingBudget:0,includeThoughts:true}}};
    const snapshot=structuredClone(body),response=await request(body),first=sent[0];
    assert.equal(response.statusCode,200);assert.equal(response.body.modelVersion,'gemini-4-hydrogen');
    assert.equal(first.url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent');
    assert.ok(!first.url.includes(process.env.GEMINI_API_KEY));assert.equal(first.options.headers['x-goog-api-key'],process.env.GEMINI_API_KEY);
    assert.deepEqual(first.body.contents,body.contents);assert.deepEqual(first.body.generationConfig.response_schema,schema);
    assert.deepEqual(first.body.generationConfig.thinkingConfig,{thinkingLevel:'LOW',includeThoughts:false});assert.equal(first.body.generationConfig.maxOutputTokens,2048);
    for(const name of ['temperature','topP','topK','top_p','top_k'])assert.equal(first.body.generationConfig[name],undefined);
    assert.deepEqual(body,snapshot,'Migration must not mutate the client request');assert.ok(first.options.signal instanceof AbortSignal);
    await request({contents:body.contents});assert.deepEqual(sent[1].body.generationConfig,{thinkingConfig:{thinkingLevel:'LOW',includeThoughts:false},maxOutputTokens:2048});
    await request({...body,generationConfig:{...body.generationConfig,maxOutputTokens:4096}});assert.equal(sent[2].body.generationConfig.maxOutputTokens,4096);
    process.env.GEMINI_MODEL='gemini-2.5-flash-lite';await request(body);assert.ok(sent[3].url.includes('/gemini-2.5-flash-lite:generateContent'));assert.deepEqual(sent[3].body.generationConfig,body.generationConfig,'An explicit model override retains its own compatible parameters');
    const before=sent.length;assert.equal((await request({})).statusCode,400);assert.equal((await request({},'GET')).statusCode,405);assert.equal(sent.length,before);
    console.log('PASS: Hydrogen default, LOW thinking, 2048 minimum budget, JSON schema compatibility, removed sampling controls, server-only key header, timeout, immutable requests, override and input validation. Mocked provider calls only.');
}finally{
    globalThis.fetch=original.fetch;
    for(const [name,value] of [['GEMINI_API_KEY',original.key],['GEMINI_MODEL',original.model]])if(value===undefined)delete process.env[name];else process.env[name]=value;
}
