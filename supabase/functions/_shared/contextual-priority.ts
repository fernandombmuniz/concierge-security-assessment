import { concernOrder } from './concern-context.ts';
import { diagnosticConnections } from './diagnostic-story.ts';
export type ContextMode = 'executive'|'full';
export type ControlStatus = 'attention'|'unknown'|'confirmed'|'informed'|'not-applicable'|'na';
const core:Record<string,number>={backup:30,isolation:29,restore:28,mfa:29,firewall:25,threat:23,endpoint:24,protection:24,'endpoint-response':22,monitoring:21,'after-hours':21,incident:20,owner:22,shared:20,offboarding:20,inventory:17,vulnerability:19,reporting:8,ai:12};
const fields:Record<string,string>={backupLevel:'backup',backupIsolation:'isolation',restoreTests:'restore',firewallLevel:'firewall',firewallThreatPrevention:'threat',firewallReporting:'reporting',endpointLevel:'endpoint',endpointResponse:'endpoint-response',assetInventory:'inventory',vulnerabilityManagement:'vulnerability',sharedAccounts:'shared',afterHours:'after-hours',afterHoursResponse:'after-hours',incidentResponse:'incident',aiGovernance:'ai',aiUsageGovernance:'ai',itOwner:'owner',securityOperationsModel:'owner'};
export const canonicalControlId=(id:string)=>fields[id]||id;
export const controlFamily=(id:string)=>['backup','restore','isolation'].includes(id)?'recovery':['incident','after-hours','owner'].includes(id)?'response':['mfa','shared','offboarding'].includes(id)?'identity':['firewall','threat','monitoring','reporting'].includes(id)?'network':['endpoint','protection','endpoint-response','inventory','vulnerability'].includes(id)?'endpoint':id;
export function controlPriority(id:string,status:ControlStatus,a:Record<string,unknown>,mode:ContextMode,concern:unknown=a['mainConcern']){
 const key=canonicalControlId(id);
 if(status==='not-applicable'||status==='na')return -1000;
 if(status==='confirmed'||status==='informed')return 0;
 const relevance=Math.max(0,18-concernOrder(concern,[key]));
 if(status==='unknown')return 100+(core[key]??10)+relevance/2;
 let weight=200+(core[key]??10)+relevance;
 const full=mode==='full';
 if(key==='backup'&&a[full?'backupLevel':'backup']==='none')weight+=75;
 if(key==='mfa'&&full&&a['vpnUsage']==='yes'&&['partial','no'].includes(String(a['mfa'])))weight+=40;
 if(key==='isolation'&&a['backupIsolation']==='same_environment'&&a['backupLevel']!=='none'&&a['backupLevel']!=='unknown')weight+=30;
 if(key==='restore'&&a['restoreTests']==='never'&&a['backupLevel']!=='none'&&a['backupLevel']!=='unknown')weight+=24;
 if(['backup','restore','isolation','after-hours','incident'].includes(key)&&['4h','8h'].includes(String(a['maxDowntime'])))weight+=15;
 if(['endpoint','endpoint-response'].includes(key)&&a['endpointResponse']==='alerts_only'&&a['securityOperationsModel']==='generalist_overloaded')weight+=19;
 if(['firewall','threat','monitoring'].includes(key)&&full&&a['vpnUsage']==='yes'&&['isp','router'].includes(String(a['firewallLevel'])))weight+=19;
 if(key==='owner'&&mode==='executive'&&a['itOwner']==='none')weight+=45;
 if(key==='ai'&&['open','partial'].includes(String(a[full?'aiUsageGovernance':'aiGovernance']))&&a['sensitiveData']==='yes')weight+=7;
 return weight;
}
export function connectionPriority(id:string,a:Record<string,unknown>,mode:ContextMode){
 const controls:Record<string,string[]>={recovery:['backup','restore'],isolation:['isolation'],identity:['mfa'],remote:['mfa'],response:['after-hours','incident'],capacity:['endpoint-response'],coverage:['inventory','endpoint'],edge:['firewall','threat'],sites:['firewall'],links:['firewall'],contradiction:['backup'],ai:['ai']};
 return Math.max(...(controls[id]||[id]).map(key=>controlPriority(key,'attention',a,mode)));
}
export function rankedConnections(a:Record<string,unknown>,mode:ContextMode){
 return diagnosticConnections(a,mode).sort((x,y)=>connectionPriority(y.id,a,mode)-connectionPriority(x.id,a,mode));
}
