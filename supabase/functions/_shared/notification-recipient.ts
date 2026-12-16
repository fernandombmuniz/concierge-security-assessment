/** O endereço de teste só pode vir do ambiente privado do servidor. */
export function resolveNotificationRecipient(override:unknown, intended:string){
 const test=typeof override==='string'?override.trim():'';
 if(test&&!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(test))return {ok:false as const,reason:'invalid_test_email_override'};
 const actual=test||intended.trim();
 if(!actual||!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(actual))return {ok:false as const,reason:'invalid_notification_recipient'};
 return {ok:true as const,actual,testRecipient:test||null};
}
export async function notificationIdempotencyKey(assessmentId:string,testRecipient:string|null){
 if(!testRecipient)return 'assessment/'+assessmentId;
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(testRecipient.toLowerCase()));
 const suffix=Array.from(new Uint8Array(hash)).slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('');
 return 'assessment/'+assessmentId+'/test-v12/'+suffix;
}
