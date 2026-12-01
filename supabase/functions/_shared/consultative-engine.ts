import knowledge from './consultativeKnowledge.json' with { type: 'json' };
export type ConsultativeMode = 'executive' | 'full';
type Rule = {id:string;modes:string[];when:Record<string,string[]>;requires?:Record<string,string[]>;controlIds:string[];priority:number;title:string;interpretation:string;action:string;evidence:string;question:string;source:string};
export function consultativeReadings(answers:Record<string,unknown>, mode:ConsultativeMode) {
  const matches=(conditions:Record<string,string[]>)=>Object.entries(conditions).every(([key,values])=>values.includes(String(answers[key] ?? '')));
  return (knowledge.rules as Rule[]).filter(rule=>rule.modes.includes(mode)&&matches(rule.when)&&matches(rule.requires??{})).sort((a,b)=>b.priority-a.priority);
}
export const consultativeVersion = knowledge.version;
export const consultativeSources = knowledge.sources;
