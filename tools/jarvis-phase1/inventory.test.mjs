import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {scrub,normalize,confined,readConfiguration,references,flowInventory,save,collect,COMMANDS,definitionView} from './inventory.mjs';

test('Known bearer, nested credentials and private keys never survive redaction',()=>{
  const v=scrub({password:'abc',nested:{api_key:'xyz'},text:'Bearer test.token and known-token'},'known-token');
  assert.equal(v.password,'[REDACTED]');assert.equal(v.nested.api_key,'[REDACTED]');
  assert.ok(!JSON.stringify(v).includes('known-token'));assert.ok(!v.text.includes('test.token'));
});
test('Area override, disabled registry and unregistered runtime entities preserved; personal state masked',()=>{
  const out=normalize({devices:[{id:'d',area_id:'a',connections:[['mac','secret']]}],entities:[
    {entity_id:'light.x',device_id:'d',area_id:'b',disabled_by:'user'},
    {entity_id:'sensor.y',device_id:'d'}],states:[{entity_id:'person.z',state:'private-location',attributes:{latitude:1}},{entity_id:'light.x',state:'off'}]});
  assert.equal(out.entities[0].effective_area_id,'b');assert.equal(out.entities[1].effective_area_id,'a');
  assert.equal(out.states[0].state,'[PRIVATE]');assert.equal(out.entities.length,3);
  assert.equal(out.devices[0].connections,undefined);assert.equal(out.states[0].attributes.latitude,undefined);
});
test('Confinement rejects traversal and secret files',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'jarvis-path-'));
  try{await writeFile(path.join(root,'secrets.yaml'),'private: xyz');
    await assert.rejects(confined(root,'secrets.yaml'),/private_source/);
    await assert.rejects(confined(root,'..'),/path_escape/);
  }finally{await rm(root,{recursive:true,force:true});}
});
test('YAML includes/packages parsed, secret references not dereferenced, nested actions preserved',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'jarvis-yaml-'));
  try{await mkdir(path.join(root,'packages'));await writeFile(path.join(root,'configuration.yaml'),
    'automation: !include automations.yaml\nhomeassistant:\n  packages: !include_dir_named packages\npassword: !secret my_password\n');
    await writeFile(path.join(root,'automations.yaml'),'- id: x\n  actions:\n    - choose:\n        - conditions: []\n          sequence:\n            - action: light.turn_on\n              target:\n                entity_id: light.room\n');
    await writeFile(path.join(root,'packages','one.yaml'),'timer:\n  test:\n    duration: "00:01:00"\n');
    const out=await readConfiguration(root);assert.equal(out.definitions.automations.length,1);
    assert.equal(out.definitions.helpers.length,1);assert.equal(out.index.length,3);
    assert.ok(references(out.definitions.automations[0],'x').some(x=>x.kind==='entity_id'&&x.target==='light.room'));
    assert.ok(!JSON.stringify(out).includes('my_password'));
  }finally{await rm(root,{recursive:true,force:true});}
});
test('Include cycle and invalid YAML are reported rather than made complete',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'jarvis-cycle-'));
  try{await writeFile(path.join(root,'configuration.yaml'),'automation: !include configuration.yaml\n');
    const out=await readConfiguration(root);assert.ok(out.issues.length>0);
    await writeFile(path.join(root,'configuration.yaml'),'a: 1\na: 2\n');
    assert.ok((await readConfiguration(root)).issues.length>0);
  }finally{await rm(root,{recursive:true,force:true});}
});
test('Flow inventory retains graph and references but omits credentials/code/env values',()=>{
  const out=flowInventory([{id:'t',type:'tab',label:'Personal name'},{id:'n',type:'function',z:'t',wires:[['x']],
    func:'msg.payload = "light.room";',credentials:{password:'private'},env:[{name:'PASSWORD',value:'private'}]}],{rev:'r'});
  const text=JSON.stringify(out);assert.ok(!text.includes('private'));assert.ok(!text.includes('Personal name'));
  assert.deepEqual(out.nodes[1].wires,[['x']]);assert.equal(out.counts.tabs,1);assert.equal(out.rev,'r');
});
test('Contract exposes only fixed read commands',()=>{
  assert.ok(Object.values(COMMANDS).every(x=>x==='get_states'||x==='config_entries/get'||x.endsWith('/list')));
  assert.ok(!Object.values(COMMANDS).some(x=>/service|update|remove|restart|reload/.test(x)));
});
test('Wrong instance rejected before network access',async()=>{
  await assert.rejects(collect({instance:'ROBI_HOME'}),/instance_denied/);
});
test('Definition preserves nested action targets while discarding embedded private service fields',()=>{
  const out=definitionView({actions:[{choose:[{conditions:[],sequence:[{action:'light.turn_on',target:{entity_id:'light.room'},data:{brightness_pct:60,password:'secret',unknown_private:'hidden'}}]}]}]});
  const text=JSON.stringify(out);assert.ok(text.includes('light.room'));assert.ok(text.includes('brightness_pct'));
  assert.ok(!text.includes('secret'));assert.ok(!text.includes('hidden'));assert.equal(out.omitted_fields_count,2);
});
test('Output is immutable on disk and manifest hashes identify content',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'jarvis-save-'));
  try{const out={manifest:{schema_version:1,instance_id:'ZOLI_HOME',status:'partial',output_hashes:{}},devices:[],entities:[],areas:[],coverage:{}};
    await save(out,root);assert.match(out.manifest.output_hashes.devices,/^[a-f0-9]{64}$/);
    assert.ok((await readFile(path.join(root,'AUDIT_REPORT.md'),'utf8')).includes('RÉSZLEGES'));
    await assert.rejects(save(out,root),/EEXIST/);
  }finally{await rm(root,{recursive:true,force:true});}
});
