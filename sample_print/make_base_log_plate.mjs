// With set `all`, instead builds one plate with the tongue half, extender and groove half
// of every set, laid out like dovetail_p2s.3mf.
// Builds a Bambu Studio plate of all base-log pieces (2- and 3-notch base logs,
// tongue and groove halves, extender) for one log set, using the dovetail plate
// as the settings template.  Usage: node make_base_log_plate.mjs <set> <suffix> <out.3mf>
import fs from 'fs'; import path from 'path'; import {execSync} from 'child_process'; import crypto from 'crypto';
const [set, suf, out] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, '..');
const tpl = path.join(import.meta.dirname, 'dovetail_p2s.3mf');
const SETS = {smooth:['','Smooth'],flat_end_round:['','Flat-End-Round'],flat_end_octagonal:['_oct','Flat-End-Octagonal'],ball_end_round:['_rounded','Ball-End-Round']};
const L = {'base_log_7-1_2':190.5,'base_log_10-5_8_split_tongue':137.81,'base_log_extender_1insert_3':81.95,'base_log_10-5_8_split_groove':137.81,'base_log_4-1_2':114.3};
const parts = [];
if (set === 'all') {
  // same positions as the dovetail plate: ball, flat-round, octagonal, smooth from the back of the bed
  ['ball_end_round','flat_end_round','flat_end_octagonal','smooth'].forEach((st,i)=>{
    const [sf,lab]=SETS[st], y=226-56*i;
    parts.push({set:st,n:'base_log_10-5_8_split_tongue',label:`${lab} base-log tongue half`,suf:sf,x:78.905,y},
      {set:st,n:'base_log_extender_1insert_3',label:`${lab} base-log extender`,suf:sf,x:200.785,y},
      {set:st,n:'base_log_10-5_8_split_groove',label:`${lab} base-log groove half`,suf:sf,x:128,y:y-28});
  });
} else {
  const lay = [['base_log_7-1_2','Base log, 3 notches'],['base_log_10-5_8_split_tongue','Base log, tongue half'],['base_log_extender_1insert_3','Base-log extender'],['base_log_10-5_8_split_groove','Base log, groove half'],['base_log_4-1_2','Base log, 2 notches']];
  const gap = 10, y0 = 77, pitch = 34;
  const rows = [['base_log_7-1_2'],['base_log_10-5_8_split_tongue','base_log_extender_1insert_3'],['base_log_10-5_8_split_groove'],['base_log_4-1_2']];
  rows.forEach((r,i)=>{ const tot=r.reduce((a,n)=>a+L[n],0)+gap*(r.length-1); let x=128-tot/2;
    for(const n of r){parts.push({set,n,label:lay.find(l=>l[0]===n)[1],suf,x:x+L[n]/2,y:y0+pitch*(rows.length-1-i)}); x+=L[n]+gap;} });
}
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR||'/tmp','plate-'));
execSync(`unzip -q "${tpl}" -d "${tmp}"`);
fs.rmSync(path.join(tmp,'3D/Objects'),{recursive:true}); fs.mkdirSync(path.join(tmp,'3D/Objects'));
const uuid=()=>crypto.randomUUID(); const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
let res='',items='',cfg='<?xml version="1.0" encoding="UTF-8"?>\n<config>\n',rels='',cuts='<?xml version="1.0" encoding="utf-8"?>\n<objects>\n';
parts.forEach(({set,n,label,suf,x,y},i)=>{
  const b=fs.readFileSync(path.join(root,'stl',set,n+suf+'.stl')); const nt=b.readUInt32LE(80);
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],tri=[];
  for(let t=0;t<nt;t++)for(let v=0;v<3;v++){const o=84+t*50+12+v*12,p=[0,1,2].map(k=>b.readFloatLE(o+4*k));p.forEach((x,k)=>{mn[k]=Math.min(mn[k],x);mx[k]=Math.max(mx[k],x)});tri.push(p);}
  const c=mn.map((a,k)=>(a+mx[k])/2), map=new Map(), vs=[], fs_=[];
  for(let t=0;t<nt;t++){const f=[];for(let v=0;v<3;v++){const p=tri[t*3+v].map((x,k)=>(x-c[k]).toFixed(5));const key=p.join();
    if(!map.has(key)){map.set(key,vs.length);vs.push(p);} f.push(map.get(key));} fs_.push(f);}
  const id=i+1,oid=101+i;
  fs.writeFileSync(path.join(tmp,`3D/Objects/object_${id}.model`),
`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <resources>
  <object id="${id}" p:UUID="${uuid()}" type="model">
   <mesh>
    <vertices>
${vs.map(p=>`     <vertex x="${p[0]}" y="${p[1]}" z="${p[2]}"/>`).join('\n')}
    </vertices>
    <triangles>
${fs_.map(f=>`     <triangle v1="${f[0]}" v2="${f[1]}" v3="${f[2]}"/>`).join('\n')}
    </triangles>
   </mesh>
  </object>
 </resources>
 <build/>
</model>
`);
  const z=(mx[2]-mn[2])/2, name=`${label} (${n+suf})`;
  res+=`  <object id="${oid}" p:UUID="${uuid()}" type="model">\n   <components>\n    <component p:path="/3D/Objects/object_${id}.model" objectid="${id}" p:UUID="${uuid()}" transform="1 0 0 0 1 0 0 0 1 ${x.toFixed(3)} ${y} ${z.toFixed(3)}"/>\n   </components>\n  </object>\n`;
  items+=`  <item objectid="${oid}" p:UUID="${uuid()}" printable="1"/>\n`;
  cfg+=`  <object id="${oid}">\n    <metadata key="name" value="${esc(name)}"/>\n    <metadata key="extruder" value="1"/>\n    <metadata face_count="${nt}"/>\n    <part id="${id}" subtype="normal_part">\n      <metadata key="name" value="${esc(name)}"/>\n      <metadata key="matrix" value="1 0 0 ${x.toFixed(3)} 0 1 0 ${y} 0 0 1 ${z.toFixed(3)} 0 0 0 1"/>\n      <mesh_stat face_count="${nt}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n    </part>\n  </object>\n`;
  rels+=` <Relationship Target="/3D/Objects/object_${id}.model" Id="rel-${id}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n`;
  cuts+=` <object id="${oid}">\n  <cut_id id="0" check_sum="1" connectors_cnt="0"/>\n </object>\n`;
});
// plate section of the template's model_settings (everything after the objects)
let ms=fs.readFileSync(path.join(tmp,'Metadata/model_settings.config'),'utf8');
const tail=ms.slice(ms.indexOf('</object>',ms.lastIndexOf('<object id='))+10);
const plate=tail.replace(/<model_instance>[\s\S]*?<\/model_instance>/g,'').replace(/<model_instance[\s\S]*?\/>/g,'');
let inst=''; // rebuild plate instances
const pm=tail.match(/<plate>[\s\S]*<\/plate>/);
let plateXml=pm?pm[0]:'';
plateXml=plateXml.replace(/<model_instance>[\s\S]*?<\/model_instance>\s*/g,'');
plateXml=plateXml.replace('</plate>',parts.map((_,i)=>`    <model_instance>\n      <metadata key="object_id" value="${101+i}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${900+i}"/>\n    </model_instance>\n`).join('')+'  </plate>');
fs.writeFileSync(path.join(tmp,'Metadata/model_settings.config'),cfg+plateXml.replace(/^/,'  ')+tail.slice(tail.indexOf('</plate>')+8));
const m=fs.readFileSync(path.join(tmp,'3D/3dmodel.model'),'utf8');
fs.writeFileSync(path.join(tmp,'3D/3dmodel.model'),m.replace(/<resources>[\s\S]*<\/build>/,`<resources>\n${res} </resources>\n <build p:UUID="${uuid()}">\n${items} </build>`).replace(/(name="Title">)[^<]*/,`$1Base logs and extenders (${set})`));
const r=fs.readFileSync(path.join(tmp,'3D/_rels/3dmodel.model.rels'),'utf8');
fs.writeFileSync(path.join(tmp,'3D/_rels/3dmodel.model.rels'),r.replace(/ <Relationship[\s\S]*<\/Relationships>/,rels+'</Relationships>'));
fs.writeFileSync(path.join(tmp,'Metadata/cut_information.xml'),cuts+'</objects>\n');
fs.rmSync(path.resolve(out),{force:true});
execSync(`cd "${tmp}" && zip -qr -X "${path.resolve(out)}" '[Content_Types].xml' _rels 3D Metadata`);
console.log('wrote',out);
