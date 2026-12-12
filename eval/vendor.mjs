// Compile browser-only dependencies into the portable page. PeerJS loads on explicit opt-in.
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=async path=>(await readFile(path,'utf8')).replaceAll('\r\n','\n').trim()
const dir='node_modules/'
const peerLicense=await read(dir+'peerjs/LICENSE')
const licenses=[]
for(const pkg of ['peerjs','peerjs-js-binarypack','eventemitter3','sdp','webrtc-adapter','@msgpack/msgpack','qrcode-generator']){
  const root=dir+pkg+'/'
  const {version}=JSON.parse(await read(root+'package.json'))
  const license=pkg==='qrcode-generator'?
    'Copyright (c) 2009 Kazuhiko Arase\n\n'+peerLicense.slice(peerLicense.indexOf('(The MIT License)')):
    await read(root+(pkg==='webrtc-adapter'?'LICENSE.md':'LICENSE'))
  licenses.push(pkg+' '+version+'\n'+license)
}
async function moduleCode(pkg,name){
  const result=await build({stdin:{contents:'export {default} from "'+pkg+'"',resolveDir:process.cwd()},target:'es2021',
    bundle:true,globalName:name,format:'iife',platform:'browser',write:false,minify:true,legalComments:'none'})
  return result.outputFiles[0].text.trim().replace(/<\/script/ig,'<\\/script')
}
const vendors=[
  '// VENDOR BEGIN',
  '/*\n'+licenses.join('\n\n')+'\n*/',
  'function loadPeers(){',
  await moduleCode('peerjs','p2p'),
  'return p2p.default\n}',
  'function makeQR(){',
  await moduleCode('qrcode-generator','qr'),
  'return qr.default\n}',
  '// VENDOR END'
].join('\n')
const before=await readFile('index.html','utf8')
const after=before.replace(/\/\/ VENDOR BEGIN[\s\S]*?\/\/ VENDOR END/,()=>vendors)
assert(after.includes(vendors))
if(process.argv.includes('--check'))assert(before===after,'Bundled dependencies need a rebuild')
else await writeFile('index.html',after)
console.log('Embedded dependencies',vendors.length)
