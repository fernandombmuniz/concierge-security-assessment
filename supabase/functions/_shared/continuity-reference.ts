/** Referência exclusivamente ilustrativa de produtividade, não de prejuízo. */
export function continuityReference(a:Record<string,unknown>){
 const hours=({'4h':4,'8h':8,'1d':24,'2d':48} as Record<string,number>)[String(a['maxDowntime'])];
 const devices=Number(a['endpointCount']||a['devices']);
 if(!hours||!Number.isFinite(devices)||devices<=0)return null;
 const people=Math.min(Math.floor(devices),300);
 const low=people*hours*35,high=people*hours*65;
 return {hours,people,low,high,limited:devices>300};
}
