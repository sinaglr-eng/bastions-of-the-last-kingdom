import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {nextEdition,prepareGameVersion} from '../tools/prepare-game-version.mjs';

test('ordinary editions advance within the owner-selected series',()=>{
 assert.equal(nextEdition('0.9.6.1'),'0.9.6.2');
 assert.equal(nextEdition('0.9.6.2','feature'),'0.9.7');
 assert.equal(nextEdition('0.9.7'),'0.9.7.1');
 assert.equal(nextEdition('0.9.6.999'),'0.9.7');
 assert.throws(()=>nextEdition('0.9.999.999'),/series/);
});

test('retries, identical builds and promotion to production reuse the prepared edition',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'fa-version-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.mkdirSync(path.join(root,'public'));
 const pkg=path.join(root,'package.json'),release=path.join(root,'public/release.json');
 fs.writeFileSync(pkg,'{"version":"0.9.6+1"}');
 fs.writeFileSync(release,'{"version":"0.9.6.1","sourceFingerprint":"first"}');
 const prepare=(key,opts={})=>prepareGameVersion({root,fingerprint:()=>key,...opts});
 assert.throws(()=>prepare('second',{check:true}),/stale/);
 assert.equal(prepare('second'),'0.9.6.2');
 const record=fs.readFileSync(release,'utf8');
 assert.equal(prepare('second',{kind:'feature'}),'0.9.6.2');
 assert.equal(prepare('second',{check:true}),'0.9.6.2');
 // Simulate interruption between recording the edition and updating the private package.
 fs.writeFileSync(pkg,'{"version":"0.9.6+1"}');
 assert.equal(prepare('second'),'0.9.6.2');
 assert.equal(JSON.parse(fs.readFileSync(pkg)).version,'0.9.6+2');
 assert.equal(fs.readFileSync(release,'utf8'),record);
 assert.equal(prepare('third',{kind:'feature'}),'0.9.7');
 assert.equal(JSON.parse(fs.readFileSync(pkg)).version,'0.9.7');
});
