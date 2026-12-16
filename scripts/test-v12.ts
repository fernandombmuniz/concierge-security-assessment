import assert from 'node:assert/strict';
import {writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {fullScenario, executiveScenario} from '../src/review/scenarios';
import {buildExecutiveAssessmentReport,buildFullAssessmentReport,reportNarrative} from '../src/lib/assessment-report';
import {calculateExecutiveResult} from '../src/lib/executive-assessment-model';
import {scoreAssessment} from '../src/scoring';
import {DecisionPages} from '../src/components/DecisionPages';
import {buildInternalNotificationEmail} from '../supabase/functions/assessment-api/internal-email';
import {resolveNotificationRecipient,notificationIdempotencyKey} from '../supabase/functions/_shared/notification-recipient';
import {continuityReference} from '../supabase/functions/_shared/continuity-reference';
import {buildExperienceHandoff} from '../supabase/functions/_shared/experience-handoff';
import {controlPriority} from '../supabase/functions/_shared/contextual-priority';
const out=process.env.V12_QA_DIR;
if(out)mkdirSync(out,{recursive:true});
async function run(){
 const corporate='executivo@example.com',test='teste@example.org';
 assert.deepEqual(resolveNotificationRecipient(' '+test+' ',corporate),{ok:true,actual:test,testRecipient:test});
 assert.deepEqual(resolveNotificationRecipient(undefined,corporate),{ok:true,actual:corporate,testRecipient:null});
 assert.equal(resolveNotificationRecipient('a@example.com,b@example.com',corporate).ok,false);
 assert.equal(await notificationIdempotencyKey('id',test),await notificationIdempotencyKey('id',test));
 assert.notEqual(await notificationIdempotencyKey('id',test),await notificationIdempotencyKey('id',null));
 assert.equal(continuityReference({maxDowntime:'unknown',devices:20}),null);
 assert.deepEqual(continuityReference({maxDowntime:'8h',devices:50}),{hours:8,people:50,low:14000,high:26000,limited:false});
 for(const mode of ['executive','full'] as const)for(const scenario of ['attention','established','unknown'] as const){
  const a=mode==='executive'?executiveScenario(scenario):fullScenario(scenario);
  const r=mode==='executive'?calculateExecutiveResult(a as ReturnType<typeof executiveScenario>):scoreAssessment(a as ReturnType<typeof fullScenario>);
  const model=mode==='executive'?buildExecutiveAssessmentReport(a as ReturnType<typeof executiveScenario>,r as ReturnType<typeof calculateExecutiveResult>):buildFullAssessmentReport(a as ReturnType<typeof fullScenario>);
  const narrative=reportNarrative(model);
  assert.equal(model.controls.length,mode==='executive'?6:17);
  assert.equal(new Set(model.controls.map(c=>c.id)).size,model.controls.length);
  if(scenario==='established')assert.equal(narrative.priorities.length,0);
  if(scenario==='unknown')assert.ok(narrative.priorities.every(c=>c.state==='unknown'));
  const html=renderToStaticMarkup(React.createElement(DecisionPages,{m:model}));
  assert.equal((html.match(/data-pdf-page="true"/g)||[]).length,mode==='executive'?4:6);
  assert.ok(!html.includes('undefined')&&!html.includes('NaN'));
  const email=buildInternalNotificationEmail({executive:mode==='executive',answers:a as unknown as Record<string,unknown>,calculated:r as unknown as Record<string,unknown>,assessment:{company_name:model.company,overall_score:model.score},manager:{name:'Executivo fictício',email:corporate},testRecipient:test,reportUrl:'https://example.com/?internalReport=TOKEN',briefingUrl:'https://example.com/?briefingInterno=TOKEN'});
  assert.ok(email.html.includes('Baixar briefing interno em PDF')&&email.html.includes(test)&&email.html.includes('Registro das respostas por etapa'));
  if(scenario==='established')assert.ok(email.html.includes('Não foram identificados pontos de atenção'));
  const handoff=buildExperienceHandoff(a as unknown as Record<string,unknown>,mode);
  assert.equal(handoff.topology.state,'not-collected');
  if(mode==='executive')assert.equal(handoff.facts.find(f=>f.field==='firewallLevel')?.state,'not-collected');
  if(out){writeFileSync(join(out,mode+'-'+scenario+'.html'),html);writeFileSync(join(out,mode+'-'+scenario+'-email.html'),email.html);}
  console.log(mode,scenario,'pages',mode==='executive'?4:6,'priority',narrative.priorities.map(c=>c.id).join(',')||'none');
 }
 const full=fullScenario('attention');full.mainConcern='Vazamento de dados';full.maxDowntime='8h';full.endpointProduct='Avast corporativo';const report=buildFullAssessmentReport(full);
 assert.ok(report.connections?.some(c=>c.id==='capacity'&&c.meaning.includes('Avast')));
 assert.ok(report.connections?.some(c=>c.id==='remote'));
 assert.ok(report.connections?.some(c=>c.id==='isolation'));
 assert.ok(reportNarrative(report).priorities.some(c=>c.id==='mfa'));
 full.backupLevel='none';full.restoreTests='once';const conflict=buildFullAssessmentReport(full);
 assert.ok(conflict.connections?.some(c=>c.id==='contradiction'));
 assert.equal(reportNarrative(conflict).priorities[0]?.id,'backup');
 assert.ok(controlPriority('ai','attention',{mainConcern:'Vazamento'},'full')<controlPriority('mfa','attention',{mainConcern:'Vazamento',vpnUsage:'yes',mfa:'partial'},'full'));
 console.log('PASS: cenários, correlações, paginação estrutural, e-mail, continuidade, destinatário e handoff.');
}
await run();
