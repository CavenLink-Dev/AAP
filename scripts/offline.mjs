import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {extname,join} from 'node:path';

async function files(directory,prefix = '') {
  const entries = await readdir(directory,{withFileTypes:true});
  const results = await Promise.all(entries.map(entry => {
    const name = prefix+entry.name;
    return entry.isDirectory() ? files(join(directory,entry.name),name+'/') : name;
  }));
  return results.flat().filter(name => name !== 'after-hours-sw.js').sort();
}

const types = {'.html':'text/html','.js':'javascript','.css':'text/css','.webp':'image/','.mp3':'audio/'};
const digest = createHash('sha256');
const precache = {};
for (const name of await files('dist')) {
  digest.update(name);
  digest.update(await readFile(join('dist',name)));
  precache['/'+name] = types[extname(name)] ?? null;
}
const worker = await readFile('src/offline-worker.js','utf8');
const stamp = digest.update(worker).digest('hex').slice(0,16);
await writeFile('dist/after-hours-sw.js',
  'const CACHE = '+JSON.stringify('after-hours-'+stamp)+';\nconst ASSETS = '+JSON.stringify(precache)+';\n'+
  worker);
