import type { ContextMode } from './contextual-priority.ts';
import { rankedConnections } from './contextual-priority.ts';
export interface ExperienceFact{field:string;state:'declared'|'unknown'|'not-collected';value?:unknown}
const executiveFields=['companyName','computerCount','internetSpeedMbps','itOwner','operationalImpact','protection','backup','mfa','aiGovernance','afterHours','mainConcern'];
const fullFields=['companyName','devices','endpointCount','sites','servers','itTeamSize','securityOperationsModel','internetLinkCount','links','edgeEquipment','edgeOther','firewallLevel','firewallVendor','firewallModel','firewallThreatPrevention','monitoring','vpnUsage','vpnRemote','vpnSite','vlans','endpointLevel','endpointVendor','endpointProduct','endpointResponse','assetInventory','backupLevel','backupVendor','backupProduct','backupVolumeGb','backupIsolation','restoreTests','maxDowntime','operationalImpact','mfa','incidentResponse','afterHoursResponse','aiUsageGovernance','mainConcern'];
export function buildExperienceHandoff(a:Record<string,unknown>,mode:ContextMode){
 const collected=mode==='executive'?executiveFields:fullFields;
 const fields=[...new Set([...collected,...fullFields])];
 const facts:ExperienceFact[]=fields.map(field=>{
  if(!collected.includes(field))return {field,state:'not-collected'};
  const v=a[field];
  if(v===undefined||v===null||v===''||v==='unknown'||v===0||(Array.isArray(v)&&(!v.length||v.every(x=>x==='unknown'))))return {field,state:'unknown'};
  return {field,state:'declared',value:v};
 });
 return {schema:'concierge.assessment-handoff.v1',mode,source:'assessment',facts,hypotheses:rankedConnections(a,mode).map(c=>({id:c.id,statement:c.meaning,source:c.basis,question:c.question,state:'to-validate' as const})),topology:{state:'not-collected',note:'Não inferir conexões físicas, VLANs ou cobertura a partir de contagens. Validar topologia ao vivo.'}};
}
