import {rolldown} from 'rolldown';
import {resolve} from 'node:path';
import {mkdirSync,rmSync} from 'node:fs';
const dir=resolve('.v12-test-temp');mkdirSync(dir,{recursive:true});
try {
 const bundle=await rolldown({input:resolve('scripts/test-v12.ts'),platform:'node',external:['react','react-dom/server','react/jsx-runtime'],plugins:[{name:'css-noop',resolveId(source){if(source.endsWith('.css'))return '\0css'},load(id){if(id==='\0css')return 'export {};'}}]});
 await bundle.write({file:resolve(dir,'test.mjs'),format:'esm'});
 await import(resolve(dir,'test.mjs'));
}finally{rmSync(dir,{recursive:true,force:true});}
