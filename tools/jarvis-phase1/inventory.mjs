import { readFile, writeFile, mkdir, realpath, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';

export const COMMANDS = Object.freeze({
  devices: 'config/device_registry/list', entities: 'config/entity_registry/list',
  areas: 'config/area_registry/list', floors: 'config/floor_registry/list',
  labels: 'config/label_registry/list', states: 'get_states', integrations: 'config_entries/get',
});
const PRIVATE_DOMAINS = new Set(['person', 'device_tracker', 'calendar', 'camera']);
const ID = /^(?:[a-z_]+)\.[a-zA-Z0-9_]+$/;
const SUPERVISOR = Object.freeze({supervisor:'/supervisor/info',os:'/os/info',addons:'/addons',backup:'/backups',hardware:'/host/info'});
const HASH = value => createHash('sha256').update(value).digest('hex');
export function minimal(item, keys) {
  return Object.fromEntries(keys.filter(k => item[k] !== undefined).map(k => [k, item[k]]));
}
export function definitionView(value) {
  const allowed=new Set(['id','domain','alias','mode','trigger','triggers','condition','conditions','action','actions',
    'sequence','choose','default','repeat','parallel','while','until','count','for_each','target','entity_id','device_id',
    'area_id','label_id','platform','type','subtype','state','from','to','for','at','event','event_type','enabled',
    'use_blueprint','path','input','delay','wait_template','wait_for_trigger','timeout','continue_on_timeout',
    'service','data','brightness','brightness_pct','color_temp_kelvin','hs_color','rgb_color','transition',
    'temperature','hvac_mode','min','max','step','duration','unit_of_measurement']);
  let omitted=0;
  function visit(v) {
    if(Array.isArray(v))return v.map(visit);
    if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>{
      if(!allowed.has(k)){omitted++;return false;}return true;
    }).map(([k,x])=>[k,visit(x)]));
    return scrub(v);
  }
  return {definition:visit(value),omitted_fields_count:omitted};
}
export function scrub(value, token = '') {
  if (typeof value === 'string') {
    let s = token ? value.split(token).join('[REDACTED]') : value;
    return s.replace(/Bearer\s+[\w.~-]+/gi, 'Bearer [REDACTED]')
      .replace(/eyJ[\w-]{15,}\.[\w-]{15,}\.[\w-]{15,}/g, '[REDACTED]')
      .replace(/([?&](?:token|key|password|secret)=)[^&\s]+/gi, '$1[REDACTED]')
      .replace(/((?:password|token|api[_-]?key|secret|authorization)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
      .replace(/-----BEGIN [\s\S]*?PRIVATE KEY-----[\s\S]*?-----END [\s\S]*?PRIVATE KEY-----/g, '[REDACTED]');
  }
  if (Array.isArray(value)) return value.map(v => scrub(v, token));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) =>
    [k, /password|token|secret|authorization|credential|api.?key|network.?key/i.test(k) ? '[REDACTED]' : scrub(v, token)]));
  return value;
}
export function normalize(results) {
  const arrays = key => Array.isArray(results[key]) ? results[key] : [];
  const deviceKeys = ['id','area_id','config_entries','via_device_id','manufacturer','model','disabled_by'];
  const devices = arrays('devices').map(x => minimal(x, deviceKeys));
  const dm = new Map(devices.map(x => [x.id,x]));
  const entities = arrays('entities').map(x => ({...minimal(x,
    ['entity_id','device_id','area_id','config_entry_id','platform','disabled_by','hidden_by','entity_category','labels']),
    effective_area_id: x.area_id ?? dm.get(x.device_id)?.area_id ?? null,
    area_source: x.area_id ? 'entity' : dm.get(x.device_id)?.area_id ? 'device' : 'unresolved'}));
  const em = new Map(entities.map(x => [x.entity_id,x]));
  const states = arrays('states').map(x => {
    const domain = x.entity_id.split('.')[0];
    return {...minimal(x,['entity_id','last_changed','last_updated']),
      state: PRIVATE_DOMAINS.has(domain) ? '[PRIVATE]' : scrub(x.state),
      attributes: minimal(x.attributes ?? {}, ['device_class','unit_of_measurement','supported_features','id']),
      registered: em.has(x.entity_id)};
  });
  for (const s of states) if (!em.has(s.entity_id)) entities.push({entity_id:s.entity_id, registered:false,
    effective_area_id:null, area_source:'unresolved'});
  return {devices, entities, states,
    areas:arrays('areas').map(x => minimal(x,['area_id','name','floor_id','labels'])),
    floors:arrays('floors').map(x => minimal(x,['floor_id','name','level'])),
    labels:arrays('labels').map(x => minimal(x,['label_id'])),
    integrations:arrays('integrations').map(x => minimal(x,['entry_id','domain','state','disabled_by','source']))};
}
export async function confined(root, relative) {
  const base = await realpath(root), target = await realpath(path.resolve(base, relative));
  const rel = path.relative(base,target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('path_escape');
  if (/(^|[\\/])(?:\.codex|\.storage|secrets\.yaml|.*credentials.*|.*\.env|.*\.key|.*\.pem)([\\/]|$)/i.test(rel))
    throw new Error('private_source');
  return target;
}
const INCLUDE_TAGS = ['include','include_dir_list','include_dir_named','include_dir_merge_list','include_dir_merge_named'];
export async function readConfiguration(root) {
  const index=[], issues=[], cache=new Map(), active=new Set();
  async function load(relative) {
    const full=await confined(root,relative);
    if(active.has(full)) throw new Error('include_cycle');
    if(cache.has(full)) return cache.get(full);
    active.add(full);
    try {
      const info=await stat(full);
      if(info.size>4*1024*1024) throw new Error('file_size_limit');
      const text=await readFile(full,'utf8');
      const document=YAML.parseDocument(text, {customTags:[...INCLUDE_TAGS,'secret'].map(tag => ({
        tag:'!'+tag, resolve:v => ({__ha_tag:tag,value:v})
      })), uniqueKeys:true});
      if(document.errors.length) throw new Error('yaml_schema_error');
      index.push({path:path.relative(root,full).replaceAll('\\','/'),sha256:HASH(text),modified_at:info.mtime.toISOString()});
      const raw=document.toJS({maxAliasCount:100});
      async function resolve(value) {
        if(Array.isArray(value)) return Promise.all(value.map(resolve));
        if(value && typeof value==='object') {
          if(value.__ha_tag==='secret') return '[SECRET_REFERENCE]';
          if(value.__ha_tag && INCLUDE_TAGS.includes(value.__ha_tag)) {
            const included=path.resolve(path.dirname(full),value.value);
            const rel=path.relative(root,included);
            if(value.__ha_tag==='include') return load(rel);
            const dir=await confined(root,rel);
            const names=(await readdir(dir)).filter(x => /\.ya?ml$/i.test(x)).sort();
            const pairs=[];
            for(const name of names) pairs.push([path.basename(name,path.extname(name)),await load(path.relative(root,path.join(dir,name)))]);
            if(value.__ha_tag==='include_dir_list') return pairs.map(x=>x[1]);
            if(value.__ha_tag==='include_dir_named') return Object.fromEntries(pairs);
            if(value.__ha_tag==='include_dir_merge_list') return pairs.flatMap(x => {
              if(!Array.isArray(x[1])) throw new Error('include_list_schema');return x[1];
            });
            return Object.assign({},...pairs.map(x=>x[1]));
          }
          const out={};
          for(const [k,v] of Object.entries(value)) {
            try {out[k]=await resolve(v);} catch {issues.push({source:path.relative(root,full),field:k,reason:'include_unresolved'});}
          }
          return out;
        }
        return value;
      }
      const parsed=await resolve(raw);cache.set(full,parsed);return parsed;
    } finally {active.delete(full);}
  }
  let config={};
  try{config=await load('configuration.yaml');}catch{issues.push({reason:'configuration_unreadable'});}
  const blocks=[config,...Object.values(config.homeassistant?.packages ?? {})];
  const definitions={automations:[],scripts:[],scenes:[],helpers:[]};
  const helperDomains=new Set(['input_boolean','input_button','input_datetime','input_number','input_select','input_text','timer','counter','schedule','group','template']);
  for(const block of blocks) for(const [k,v] of Object.entries(block ?? {})) {
    const domain=k.split(' ')[0];
    if(domain==='automation') for(const a of Array.isArray(v)?v:[]) definitions.automations.push(a);
    else if(domain==='script') for(const [id,s] of Object.entries(v??{})) definitions.scripts.push({id,...s});
    else if(domain==='scene') definitions.scenes.push(...(Array.isArray(v)?v:[]));
    else if(helperDomains.has(domain)) definitions.helpers.push({domain,definition:v});
  }
  return {index,issues,definitions};
}
export function references(value, source, edges=[]) {
  if(typeof value==='string') {
    const matches=value.match(/[a-z_]+\.[a-zA-Z0-9_]+/g)??[];
    for(const target of matches.filter(x=>ID.test(x))) edges.push({source,target,kind:'static_candidate'});
    if(value.includes('{{') || value.includes('$env') || value.includes('msg.')) edges.push({source,kind:'dynamic_unresolved'});
  } else if(Array.isArray(value)) value.forEach(x=>references(x,source,edges));
  else if(value && typeof value==='object') for(const [k,v] of Object.entries(value)) {
    if(['entity_id','device_id','area_id','label_id'].includes(k)) {
      for(const target of Array.isArray(v)?v:[v]) if(typeof target==='string') edges.push({source,target,kind:k});
    } else references(v,source,edges);
  }
  return edges;
}
export async function readFlowFile(root,relative) {
  const file=await confined(root,relative), info=await stat(file);
  if(info.size>16*1024*1024) throw new Error('flow_size_limit');
  const text=await readFile(file,'utf8'), obj=JSON.parse(text);
  const flows=Array.isArray(obj)?obj:obj.flows;
  if(!Array.isArray(flows)) throw new Error('flow_schema');
  return flowInventory(flows,{source:'local_file',sha256:HASH(text),rev:obj.rev??null});
}
export function flowInventory(flows,meta) {
  const nodes=flows.map(x=>({...minimal(x,['id','type','z','disabled','wires','links']),
    references:references(minimal(x,['entityId','entity_id','action','service','domain','data','func','env','topic','links']),x.id),
    code_present:typeof x.func==='string',env_present:Array.isArray(x.env)}));
  return {...meta,nodes,counts:{nodes:nodes.length,tabs:nodes.filter(x=>x.type==='tab').length,
    subflows:nodes.filter(x=>x.type==='subflow').length},definition_policy:'No source code, credentials, names or env values exported'};
}
async function wsRead(url,token,key) {
  const command=COMMANDS[key]?{type:COMMANDS[key]}:SUPERVISOR[key]?{type:'supervisor/api',endpoint:SUPERVISOR[key],method:'get'}:null;
  if(!command) throw new Error('command_denied');
  return new Promise((resolve,reject)=>{
    const socket=new WebSocket(url.replace(/^http/,'ws')+'/api/websocket');
    const timer=setTimeout(()=>finish(new Error('read_timeout')),15000);
    function finish(error,data){clearTimeout(timer);socket.close();error?reject(error):resolve(data);}
    socket.addEventListener('error',()=>finish(new Error('connection_failed')));
    socket.addEventListener('message',event=>{
      try{
        if(Buffer.byteLength(String(event.data))>32*1024*1024) return finish(new Error('response_size_limit'));
        const m=JSON.parse(event.data);
        if(m.type==='auth_required')socket.send(JSON.stringify({type:'auth',access_token:token}));
        else if(m.type==='auth_invalid')finish(new Error('unauthorized'));
        else if(m.type==='auth_ok')socket.send(JSON.stringify({id:1,...command}));
        else if(m.type==='result'&&m.id===1) m.success?finish(null,m.result):finish(new Error('read_rejected'));
      }catch{finish(new Error('invalid_response'));}
    });
  });
}
async function getJSON(url,token,endpoint){
  if(!['/api/config','/api/components'].includes(endpoint))throw new Error('path_denied');
  const r=await fetch(url+endpoint,{method:'GET',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!r.ok)throw new Error('http_'+r.status);
  const text=await r.text();if(Buffer.byteLength(text)>4*1024*1024)throw new Error('response_size_limit');return JSON.parse(text);
}
export async function collect({url,token,configRoot,flowFile,nodeRedUrl,instance='ZOLI_HOME'}) {
  if(instance!=='ZOLI_HOME')throw new Error('instance_denied');
  const started=new Date().toISOString(), run_id=randomUUID(), raw={}, coverage={};
  for(const key of Object.keys(COMMANDS)) {
    try{raw[key]=await wsRead(url,token,key);if(!Array.isArray(raw[key]))throw new Error('schema');
      coverage[key]={status:'full',observed_count:raw[key].length,source:'live_websocket'};
    }catch{coverage[key]={status:'blocked',reason:'live_read_failed'};}
  }
  let config={};try{config=await getJSON(url,token,'/api/config');}catch{coverage.environment={status:'blocked'};}
  const out=normalize(raw);out.environment=minimal(config,['version','state','safe_mode','recovery_mode','time_zone','language']);
  try{out.components=await getJSON(url,token,'/api/components');}catch{out.components=[];}
  const local=configRoot?await readConfiguration(configRoot):{index:[],issues:[{reason:'source_not_selected'}],definitions:{automations:[],scripts:[],scenes:[],helpers:[]}};
  out.config_index=local.index;
  for(const key of ['automations','scripts','scenes','helpers']) {
    const runtime=out.states.filter(x=> key==='helpers'?
      /^(input_|timer\.|counter\.|schedule\.|group\.)/.test(x.entity_id):x.entity_id.startsWith(({automations:'automation',scripts:'script',scenes:'scene'})[key]+'.'));
    out[key]={definitions:local.definitions[key].map((x,i)=>({index:i,...definitionView(x),...minimal(x,['id','alias','mode','use_blueprint','domain']),
      references:references(x,key+':'+i)})),runtime};
    coverage[key]={status:'partial',observed_count:runtime.length,definition_count:local.definitions[key].length,
      reason:'Local/live equality, blueprint expansion and UI helper definitions require reconciliation',issues:local.issues};
  }
  try{
    if(nodeRedUrl){
      if(nodeRedUrl!=='http://192.168.1.212:1880')throw new Error('target_denied');
      const res=await fetch(nodeRedUrl+'/flows',{method:'GET',headers:{'Node-RED-API-Version':'v2'},redirect:'error',signal:AbortSignal.timeout(15000)});
      if(!res.ok)throw new Error('flow_unavailable');
      const text=await res.text();if(Buffer.byteLength(text)>16*1024*1024)throw new Error('flow_size_limit');
      const data=JSON.parse(text);const flows=Array.isArray(data)?data:data.flows;
      if(!Array.isArray(flows))throw new Error('flow_schema');
      out.node_red=flowInventory(flows,{source:'live_admin_api',rev:data.rev??null,sha256:HASH(text)});
    }else out.node_red=flowFile?await readFlowFile(configRoot,flowFile):null;
    coverage.node_red={status:out.node_red?'partial':'blocked',reason:out.node_red?
      (out.node_red.source==='live_admin_api'?'Live graph collected; code/env redacted and dynamic references require review':'Local flow/live revision equality unverified'):
      'No approved flow source selected'};
  }catch{out.node_red=null;coverage.node_red={status:'blocked',reason:'flow_read_failed'};}
  out.relationships=out.entities.map(x=>({source:x.entity_id,device_id:x.device_id??null,area_id:x.effective_area_id,config_entry_id:x.config_entry_id??null}));
  for(const key of ['automations','scripts','scenes','helpers']) out.relationships.push(...out[key].definitions.flatMap(x=>x.references));
  for(const key of Object.keys(SUPERVISOR)) {
    try {
      const data=await wsRead(url,token,key);
      if(!data||typeof data!=='object')throw new Error('schema');
      out[key]=key==='addons'?(data.addons??[]).map(x=>minimal(x,['slug','version','version_latest','state','update_available'])):
        key==='backup'?(data.backups??[]).map(x=>minimal(x,['slug','date','type'])):
        minimal(data,['version','version_latest','update_available','healthy','supported','reboot_required','boot_timestamp','disk_total','disk_used','disk_free']);
      coverage[key]={status:'full',source:'live_supervisor_get'};
    }catch{coverage[key]={status:'blocked',reason:'Existing Supervisor access did not return supported data'};}
  }
  coverage.voice={status:'blocked',reason:'Private pipeline adapter not enabled'};
  const entityIds=new Set(out.entities.map(x=>x.entity_id));
  out.findings={unresolved_entity_references:out.relationships.filter(x=>x.kind==='entity_id'&&ID.test(x.target)&&!entityIds.has(x.target)),
    unavailable_count:out.states.filter(x=>x.state==='unavailable').length,
    unknown_count:out.states.filter(x=>x.state==='unknown').length,
    ownership_status:'requires_review',freshness:'HA record timestamps do not prove physical telemetry freshness'};
  out.coverage=coverage;
  out.manifest={schema_version:1,instance_id:instance,run_id,started_at:started,completed_at:new Date().toISOString(),
    ha_version:config.version??null,status:'partial',redaction_version:1,source_equality:'unverified',
    approval:'read_only_inventory',output_hashes:{}};
  return scrub(out,token);
}
export async function save(out,directory) {
  await mkdir(directory,{recursive:true});
  for(const [key,data] of Object.entries(out)) if(key!=='manifest') {
    const text=JSON.stringify({metadata:minimal(out.manifest,['schema_version','instance_id','run_id','ha_version']),data},null,2)+'\n';
    await writeFile(path.join(directory,key+'.json'),text,{flag:'wx'});out.manifest.output_hashes[key]=HASH(text);
  }
  const report=`# ZOLI_HOME audit\n\nIdő: ${out.manifest.completed_at}\n\nÁllapot: RÉSZLEGES\n\nCore: ${out.manifest.ha_version??'ismeretlen'}\n\nEszközök: ${out.devices.length}; entitások: ${out.entities.length}; areas: ${out.areas.length}.\n\n${Object.entries(out.coverage).map(([k,v])=>'- '+k+': '+v.status).join('\n')}\n\nA helyi definíciók élő egyezése és a vezérlési tulajdonosok még nem igazoltak. Éles módosítás nem történt.\n`;
  await writeFile(path.join(directory,'AUDIT_REPORT.md'),report,{flag:'wx'});
  await writeFile(path.join(directory,'manifest.json'),JSON.stringify(out.manifest,null,2)+'\n',{flag:'wx'});
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const args=Object.fromEntries(process.argv.slice(2).map(x=>{const i=x.indexOf('=');if(!x.startsWith('--')||i<0)throw new Error('invalid_argument');return[x.slice(2,i),x.slice(i+1)];}));
    if(Object.keys(args).some(x=>!['env','url','config-root','flow-file','node-red-url','output'].includes(x)))throw new Error('unknown_argument');
    if(!args.env||!args.url||!args.output)throw new Error('required_arguments');
    const u=new URL(args.url);if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!['http:','https:'].includes(u.protocol))throw new Error('invalid_url');
    // Explicit invocation binds this collector to Zoli's existing installation.
    if(u.hostname!=='192.168.1.212'||u.port!=='8123')throw new Error('target_denied');
    const token=(await readFile(args.env,'utf8')).match(/^HA_TOKEN=(.+)$/m)?.[1]?.trim();if(!token)throw new Error('token_missing');
    const output=await collect({url:u.origin,token,configRoot:args['config-root'],flowFile:args['flow-file'],nodeRedUrl:args['node-red-url']});
    await save(output,args.output);console.log(JSON.stringify({status:output.manifest.status,devices:output.devices.length,entities:output.entities.length,areas:output.areas.length}));
  }catch {console.error('Inventory failed; credentials and raw errors omitted.');process.exitCode=1;}
}
