import {SourceTextModule} from 'node:vm';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
// Link the complete browser entry point without evaluating DOM-dependent code.
// Syntax checks alone do not catch imports of names that a module does not export.
const cache=new Map();
async function load(url){if(!cache.has(url))cache.set(url,readFile(fileURLToPath(url),'utf8').then(source=>new SourceTextModule(source,{identifier:url})));return cache.get(url);}
const entry=await load(pathToFileURL(path.resolve(process.argv[2]||'web/app.js')).href);
await entry.link((specifier,referencing)=>load(new URL(specifier,referencing.identifier).href));
console.log(`Browser module graph linked: ${cache.size} modules`);
