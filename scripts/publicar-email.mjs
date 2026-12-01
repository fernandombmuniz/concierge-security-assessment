import { spawnSync } from 'node:child_process';
const project=process.argv[2];
if(!/^[a-z]{20}$/.test(project||'')){
 console.error('Informe o ID do mesmo projeto configurado em VITE_SUPABASE_URL no frontend publicado.');
 console.error('Uso: node scripts/publicar-email.mjs ID_DO_PROJETO [--dry-run]');
 process.exit(1);
}
const args=['supabase','functions','deploy','assessment-api','--project-ref',project,'--no-verify-jwt'];
console.log(`Publicar assessment-api no projeto ${project}. Inclui os módulos _shared importados pela função.`);
if(process.argv.includes('--dry-run')){console.log('npx '+args.join(' '));process.exit(0);}
const windows=process.platform==='win32';const result=spawnSync(windows?'cmd.exe':'npx',windows?['/d','/s','/c','npx',...args]:args,{stdio:'inherit',cwd:new URL('..',import.meta.url)});
if(result.error){console.error('Não foi possível executar a CLI. Confira Node.js, npm e a autenticação do Supabase.');process.exit(1);}
process.exit(result.status??1);
