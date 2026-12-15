import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
let claimed=false, existing=false, mailFails=false, metricFails=false, saved=0, sent=0, metrics=[], deleted=0;
const jar={set:()=>{}};
const draft={tokenHash:'fixture',data:{personInfo:{},loanAmount:500,loanType:'Personal Loan',placement:'calculator',singpassSub:'fixture-identity'}};
const tx={myinfoDraft:{deleteMany:async()=>{if(claimed)return {count:0};claimed=true;return {count:1};}},
  $queryRaw:async()=>[],applicant:{findUnique:async()=>existing?{id:'fixture'}:null,upsert:async({create})=>{saved++;return create;}}};
const prisma={myinfoDraft:{deleteMany:async()=>{deleted++;}},$transaction:async(fn)=>{const before={claimed,saved};try{return await fn(tx);}catch(e){claimed=before.claimed;saved=before.saved;throw e;}}};
const modules={
  'next/headers':{cookies:async()=>jar},'next/navigation':{redirect:url=>{throw {redirect:url};}},
  '@/lib/prisma':{prisma},'@/generated/prisma/client':{Prisma:{DbNull:null}},
  '@/lib/singpass/drafts':{readDraft:async()=>draft,DRAFT_COOKIE:'draft'},
  '@/lib/singpass/myinfo':{mapMyInfoToApplicant:()=>({nric:'TEST',name:'TEST',residentialStatus:'CITIZEN'})},
  '@/lib/singpass/reviewFields':{applyUserEdits:v=>v},
  '@/lib/singpass/receipt':{createReceipt:async()=>'fixture',RECEIPT_COOKIE:'receipt'},
  '@/lib/email':{sendNewApplicantAdminEmail:async()=>{sent++;if(mailFails)throw Error('mail');}},
  '@/lib/intakeMetrics':{intakeEnvironment:()=> 'development',recordIntakeMetric:async()=>{},incrementIntakeMetric:async(_,value)=>{if(metricFails)throw Error('metric');metrics.push(value);}},
  '@/lib/applicationContext':{parseApplicationContext:value=>({loanAmount:Number(value.loanAmount),placement:value.placement}),buildApplyUrl:value=>`/apply?loanAmount=${value.loanAmount}`},
};
const context={exports:{},require:key=>{if(!(key in modules))throw Error('Unexpected import '+key);return modules[key];},Date,console:{error:()=>{}},process:{env:{NODE_ENV:'test'}}};
vm.runInNewContext(ts.transpileModule(readFileSync('src/app/apply/review/actions.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
const form=new FormData();for(const [k,v]of Object.entries({consent:'yes',loanAmount:'500',contactMobile:'91234567',contactEmail:'fixture@example.test'}))form.set(k,v);
const submit=()=>context.exports.submitReviewedApplication(form).catch(e=>e.redirect??'failed');
assert.equal(await submit(),'/apply/success');assert.equal(saved,1);assert.equal(sent,1);assert.equal(metrics[0].event,'submitted_new');
assert.equal(await submit(),'/apply?reviewError=session');assert.equal(saved,1);assert.equal(metrics.length,1);
claimed=false;existing=true;mailFails=true;
assert.equal(await submit(),'/apply/success');assert.equal(metrics[1].event,'submitted_repeat');assert.equal(saved,2);
claimed=false;metricFails=true;const count=saved;
assert.equal(await submit(),'/apply/review?error=save');assert.equal(saved,count);assert.equal(claimed,false);
form.set('loanAmount','499');assert.equal(await submit(),'/apply/review?error=details');
form.set('loanAmount','750');assert.equal(await context.exports.cancelApplication(form).catch(e=>e.redirect),'/apply?loanAmount=750');assert.equal(deleted,1);
console.log('PASS: save and metric transaction, new/repeat classification, single-use draft replay, notification outage preserves success, amount validation and edited-amount cancellation recovery. No live data or email.');
