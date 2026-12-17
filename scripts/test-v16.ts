import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {fullScenario,executiveScenario} from '../src/review/scenarios';
import {buildFullAssessmentReport,buildExecutiveAssessmentReport,reportNarrative} from '../src/lib/assessment-report';
import {calculateExecutiveResult} from '../src/lib/executive-assessment-model';
import {chaptersFor} from '../src/components/AssessmentJourney';
import {DecisionPages} from '../src/components/DecisionPages';
import {insight} from '../src/lib/decision-reading';
for(const scenario of ['attention','established','unknown'] as const){
 const e=executiveScenario(scenario);
 for(const m of [buildFullAssessmentReport(fullScenario(scenario)),buildExecutiveAssessmentReport(e,calculateExecutiveResult(e))]){
  assert.equal(chaptersFor(m.mode).length,m.mode==='full'?6:5);
  assert.ok(reportNarrative(m).priorities.length<=3);
  const active=m.controls.filter(c=>c.state!=='not-applicable');
  for(const field of ['impact','action','evidence'] as const) assert.equal(new Set(active.map(c=>c[field])).size,active.length,field);
  for(const c of active){assert.ok(insight(c).ref);assert.ok(c.url.startsWith('https://'));assert.ok(c.reference);}
  const html=renderToStaticMarkup(React.createElement(DecisionPages,{m}));
  assert.ok(html.includes('https://doi.org/10.6028/NIST.CSWP.29'));
  assert.ok(html.includes('https://doi.org/10.6028/NIST.AI.600-1'));
  assert.ok(html.includes('CIS v8 · 6'));
  assert.equal((html.match(/data-pdf-page="true"/g)||[]).length,m.mode==='full'?6:4);
  console.log('PASS',m.mode,scenario,active.length,'leituras distintas e referenciadas');
 }
}
