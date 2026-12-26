import bpy from 'bpy';
import { Vector } from 'mathutils';

// F-22-inspired game asset build: high-poly, bilateral mirror workflow.\nconst outDir=params.out_dir;
if(!outDir) throw new Error('Missing out_dir');
await ba.session.reset({width:1800,height:1200,fps:24});
const scene=C.scene;
scene.render.engine='CYCLES';
scene.cycles.device='CPU';
scene.cycles.samples=24;
scene.cycles.use_denoising=true;
scene.render.resolution_x=1800;
scene.render.resolution_y=1200;
scene.render.image_settings.file_format='PNG';

function mat(name,color,metallic,roughness,noiseScale=0){
  const m=D.materials.new(name);m.diffuse_color=[...color,1];m.use_nodes=true;
  const nt=m.node_tree,p=nt.nodes.get('Principled BSDF');
  p.inputs.get('Base Color').default_value=[...color,1];
  p.inputs.get('Metallic').default_value=metallic;
  p.inputs.get('Roughness').default_value=roughness;
  if(noiseScale>0){
    const n=nt.nodes.new('ShaderNodeTexNoise');n.inputs.get('Scale').default_value=noiseScale;n.inputs.get('Detail').default_value=3;n.inputs.get('Roughness').default_value=.72;
    const b=nt.nodes.new('ShaderNodeBump');b.inputs.get('Strength').default_value=.12;b.inputs.get('Distance').default_value=.018;
    nt.links.new(n.outputs.get('Fac'),b.inputs.get('Height'));nt.links.new(b.outputs.get('Normal'),p.inputs.get('Normal'));
  }
  return m;
}
const grey=mat('RAM matte stealth grey', [.19,.22,.24],.38,.48,38);
const grey2=mat('Stealth panel alternate grey', [.115,.14,.16],.42,.52,46);
const dark=mat('Intake and bay shadow', [.018,.025,.03],.2,.72,30);
const titanium=mat('Titanium structure', [.34,.38,.4],.82,.3,24);
const hot=mat('Heat stained nozzle alloy', [.22,.19,.16],.88,.34,16);
const gold=mat('Gold dielectric canopy', [.62,.34,.075],.68,.19,12);
const glass=mat('Canopy inner dark tint', [.012,.027,.038],.48,.12);
const rubber=mat('Landing tyre rubber', [.012,.014,.016],.04,.88);
const lightMat=mat('Integrated LED diffuser', [.72,.88,1],.15,.22);
const red=mat('Port navigation red', [.65,.018,.012],.18,.26);
const green=mat('Starboard navigation green', [.02,.42,.12],.18,.26);
const seatMat=mat('Ejection seat composite', [.045,.06,.065],.3,.66);

function mirror(o){
  const m=o.modifiers.new('Applied bilateral mirror symmetry','MIRROR');
  m.use_axis[0]=false;m.use_axis[1]=true;m.use_axis[2]=false;
  m.use_clip=true;
  return o;
}
function mesh(name,verts,faces,material,mirrored=false){
  const d=D.meshes.new(name);d.from_pydata(verts,[],faces);d.update();
  const o=D.objects.new(name,d);C.scene.collection.objects.link(o);
  if(material)d.materials.append(material);
  if(mirrored)mirror(o);
  return o;
}
function box(name,dim,loc,material,bevel=.025,mirrored=false){
  bpy.ops.mesh.primitive_cube_add({size:1,location:loc});
  const o=C.object;o.name=name;o.dimensions=dim;
  bpy.ops.object.transform_apply({location:false,rotation:false,scale:true});
  if(bevel){const b=o.modifiers.new('Machined edge radii','BEVEL');b.width=bevel;b.segments=3;}
  o.data.materials.append(material);
  if(mirrored)mirror(o);
  return o;
}
function uv(name,loc,scale,material,segments=48,rings=24,mirrored=false){
  bpy.ops.mesh.primitive_uv_sphere_add({segments,ring_count:rings,radius:1,location:loc});
  const o=C.object;o.name=name;o.scale=scale;
  bpy.ops.object.transform_apply({location:false,rotation:false,scale:true});
  o.data.materials.append(material);
  for(const p of o.data.polygons)p.use_smooth=true;
  if(mirrored)mirror(o);
  return o;
}
function cyl(name,radius,depth,loc,rot,material,vertices=48,mirrored=false){
  bpy.ops.mesh.primitive_cylinder_add({vertices,radius,depth,location:loc,rotation:rot});
  const o=C.object;o.name=name;o.data.materials.append(material);
  if(mirrored)mirror(o);
  return o;
}
function loft(name,sections,material,segments=64,axis='x',mirrored=false){
  const v=[],f=[];
  for(const q of sections){
    for(let j=0;j<segments;j++){
      const a=2*Math.PI*j/segments;
      if(axis==='x')v.push([q.p,q.cy+q.ry*Math.cos(a),q.cz+q.rz*Math.sin(a)]);
      else v.push([q.cx+q.rx*Math.cos(a),q.p,q.cz+q.rz*Math.sin(a)]);
    }
  }
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<segments;j++){
    const a=i*segments+j,b=i*segments+(j+1)%segments;
    f.push([a,b,b+segments,a+segments]);
  }
  const first=0,last=(sections.length-1)*segments;
  for(let j=1;j<segments-1;j++){f.push([first,first+j+1,first+j]);f.push([last,last+j,last+j+1]);}
  return mesh(name,v,f,material,mirrored);
}
function wing(name,rootY,tipY,leadRoot,trailRoot,leadTip,trailTip,z,thickness,chordSteps,spanSteps,material,mirrored=true){
  const v=[],f=[],N=chordSteps+1,M=spanSteps+1;
  const idx=(side,i,j)=>side*N*M+i*M+j;
  for(let side=0;side<2;side++){
    for(let i=0;i<=chordSteps;i++){
      const t=i/chordSteps;
      for(let j=0;j<=spanSteps;j++){
        const u=j/spanSteps,y=rootY+(tipY-rootY)*u;
        const le=leadRoot+(leadTip-leadRoot)*u,te=trailRoot+(trailTip-trailRoot)*u;
        const x=le+(te-le)*t;
        const thick=thickness*Math.pow(Math.sin(Math.PI*t),.8)*(1-.38*u);
        v.push([x,y,z+(side===0?thick:-thick)]);
      }
    }
  }
  for(let i=0;i<chordSteps;i++)for(let j=0;j<spanSteps;j++){
    const a=idx(0,i,j),b=idx(0,i,j+1),c=idx(0,i+1,j+1),d=idx(0,i+1,j);
    f.push([a,b,c,d]);
    const e=idx(1,i,j),g=idx(1,i,j+1),h=idx(1,i+1,j+1),k=idx(1,i+1,j);
    f.push([k,h,g,e]);
  }
  for(let i=0;i<chordSteps;i++){
    f.push([idx(0,i,0),idx(0,i+1,0),idx(1,i+1,0),idx(1,i,0)]);
    f.push([idx(0,i,spanSteps),idx(1,i,spanSteps),idx(1,i+1,spanSteps),idx(0,i+1,spanSteps)]);
  }
  for(let j=0;j<spanSteps;j++){
    f.push([idx(0,0,j),idx(1,0,j),idx(1,0,j+1),idx(0,0,j+1)]);
    f.push([idx(0,chordSteps,j),idx(0,chordSteps,j+1),idx(1,chordSteps,j+1),idx(1,chordSteps,j)]);
  }
  return mesh(name,v,f,material,mirrored);
}
function fin(name,zRoot,zTip,yRoot,yTip,xLeadRoot,xTrailRoot,xLeadTip,xTrailTip,material){
  const v=[],f=[],N=42,M=22;
  for(let side=0;side<2;side++)for(let i=0;i<=N;i++){
    const t=i/N;
    for(let j=0;j<=M;j++){
      const u=j/M,z=zRoot+(zTip-zRoot)*u,y=yRoot+(yTip-yRoot)*u;
      const le=xLeadRoot+(xLeadTip-xLeadRoot)*u,te=xTrailRoot+(xTrailTip-xTrailRoot)*u;
      const x=le+(te-le)*t,th=.075*Math.sin(Math.PI*t)*(1-.45*u);
      v.push([x,y+(side===0?th:-th),z]);
    }
  }
  const id=(s,i,j)=>s*(N+1)*(M+1)+i*(M+1)+j;
  for(let s=0;s<2;s++)for(let i=0;i<N;i++)for(let j=0;j<M;j++){
    const a=id(s,i,j),b=id(s,i,j+1),c=id(s,i+1,j+1),d=id(s,i+1,j);
    f.push(s===0?[a,b,c,d]:[d,c,b,a]);
  }
  for(let i=0;i<N;i++){f.push([id(0,i,0),id(0,i+1,0),id(1,i+1,0),id(1,i,0)]);f.push([id(0,i,M),id(1,i,M),id(1,i+1,M),id(0,i+1,M)]);}
  for(let j=0;j<M;j++){f.push([id(0,0,j),id(1,0,j),id(1,0,j+1),id(0,0,j+1)]);f.push([id(0,N,j),id(0,N,j+1),id(1,N,j+1),id(1,N,j)]);}
  return mesh(name,v,f,material,true);
}
function camera(name,loc,target,lens=58){
  bpy.ops.object.camera_add({location:loc});const c=C.object;c.name=name;c.data.lens=lens;
  c.rotation_euler=Vector(target).sub(c.location).to_track_quat('-Z','Y').to_euler();return c;
}

// Continuous faceted fuselage loft: sharp nose, broad shoulders, twin-engine aft body.
loft('Primary continuous faceted fuselage',[
 {p:-5.2,cy:0,cz:.16,ry:.025,rz:.035},{p:-4.6,cy:0,cz:.16,ry:.12,rz:.12},
 {p:-3.7,cy:0,cz:.16,ry:.24,rz:.22},{p:-2.5,cy:0,cz:.17,ry:.38,rz:.3},
 {p:-1.1,cy:0,cz:.18,ry:.52,rz:.39},{p:.4,cy:0,cz:.2,ry:.58,rz:.43},
 {p:1.5,cy:0,cz:.24,ry:.51,rz:.42},{p:2.5,cy:0,cz:.23,ry:.38,rz:.34},
 {p:3.45,cy:0,cz:.18,ry:.24,rz:.23},{p:4.15,cy:0,cz:.14,ry:.12,rz:.13},
 {p:4.55,cy:0,cz:.13,ry:.025,rz:.035}
],grey,96);

// Diamond wings and twin all-moving horizontal stabilators. Dense airfoil grids provide game-ready silhouette.
wing('Right diamond main wing',.42,4.9,1.85,-1.35,-2.15,-3.55,.02,.105,100,40,grey,true);
wing('Right horizontal stabilator',.42,2.55,-2.35,-3.55,-3.15,-4.25,.16,.09,80,24,grey2,true);

// Twin outward-canted vertical tails.
fin('Right outward canted vertical stabilizer',.35,1.75,.78,1.95,-2.8,-4.05,-3.85,-4.45,grey2);

// Twin deep serpentine intake ducts, with inner dark throat and metallic splitter lips.
loft('Right intake outer duct',[
 {p:1.65,cy:.57,cz:.24,ry:.34,rz:.27},{p:1.1,cy:.72,cz:.24,ry:.38,rz:.3},
 {p:.25,cy:.78,cz:.18,ry:.31,rz:.24},{p:-.75,cy:.72,cz:.12,ry:.25,rz:.2},
 {p:-1.65,cy:.68,cz:.1,ry:.21,rz:.18}
],grey2,64,'x',true);
loft('Right intake dark inner tunnel',[
 {p:1.66,cy:.57,cz:.24,ry:.265,rz:.205},{p:1.12,cy:.72,cz:.24,ry:.29,rz:.22},
 {p:.25,cy:.78,cz:.18,ry:.235,rz:.17},{p:-.75,cy:.72,cz:.12,ry:.18,rz:.135},
 {p:-1.64,cy:.68,cz:.1,ry:.145,rz:.12}
],dark,64,'x',true);
loft('Right intake splitter lip',[
 {p:1.69,cy:.57,cz:.24,ry:.35,rz:.28},{p:1.58,cy:.59,cz:.24,ry:.35,rz:.28}
],titanium,64,'x',true);

// Twin flat, faceted exhaust nozzles with internal hot-section liners.
loft('Right flat exhaust outer shroud',[
 {p:-4.35,cy:.48,cz:.15,ry:.29,rz:.25},{p:-4.8,cy:.48,cz:.15,ry:.3,rz:.22},
 {p:-5.18,cy:.48,cz:.15,ry:.27,rz:.18}
],hot,64,'x',true);
loft('Right nozzle inner dark liner',[
 {p:-4.34,cy:.48,cz:.15,ry:.215,rz:.18},{p:-4.82,cy:.48,cz:.15,ry:.22,rz:.16},
 {p:-5.17,cy:.48,cz:.15,ry:.19,rz:.13}
],dark,64,'x',true);
for(let i=0;i<16;i++){
 const a=2*Math.PI*i/16;
 const y=.48+Math.cos(a)*.225,z=.15+Math.sin(a)*.17;
 const p=box('Right nozzle variable petal '+i,[.42,.045,.035],[-4.95,y,z],titanium,.012,true);
 p.rotation_euler.x=a;
}

// Gold bubble canopy, inner tint, cockpit coaming, seat and instrument panel.
uv('Gold coated bubble canopy',[1.28,0,.58],[1.12,.43,.43],gold,64,40,false);
uv('Canopy inner dark glazing',[1.28,0,.57],[1.045,.395,.385],glass,64,40,false);
box('Canopy armored front bow',[.075,.78,.09],[2.03,0,.58],titanium,.025);
box('Canopy rear bow',[.07,.78,.08],[.36,0,.58],grey2,.02);
box('Cockpit instrument coaming',[.42,.68,.12],[.8,0,.31],dark,.04);
box('Multifunction cockpit display',[.055,.42,.25],[.68,0,.405],dark,.025);
box('Pilot ejection seat shell',[.48,.42,.78],[-.05,0,.43],seatMat,.06);
box('Ejection seat headrest',[.25,.36,.24],[-.22,0,.82],grey2,.05);
box('Seat cushion',[.38,.34,.12],[.02,0,.13],dark,.035);
box('Control stick',[.055,.055,.32],[.55,-.19,.16],titanium,.02);

// Surface panel fields, flush maintenance covers and access fasteners.
for(let i=0;i<11;i++){
 const x=-2.5+i*.36;
 box('Upper fuselage access seam '+i,[.018,.52,.009],[x,0,.43],grey2,.003);
}
for(let i=0;i<7;i++){
 const y=.8+i*.48,x=.95-i*.76;
 box('Right wing service panel '+i,[.38,.27,.018],[x,y,.14],grey2,.012,true);
 for(let k=0;k<4;k++)uv('Panel flush fastener '+i+' '+k,[x+(k%2)*.28-.14,y+Math.floor(k/2)*.17-.085,.153],[.018,.018,.006],titanium,12,8,true);
}
for(let i=0;i<8;i++){
 const y=.68+i*.39;
 box('Right wing trailing edge actuator fairing '+i,[.32,.13,.065],[-1.65-i*.19,y,.075],grey2,.025,true);
}
for(let i=0;i<9;i++){
 const y=.78+i*.12;
 box('Right engine dorsal cooling slot '+i,[.32,.025,.012],[-2.45,y,.365],dark,.006,true);
}
// Small integrated navigation and formation lights.
uv('Right wing green navigation light',[-2.0,4.78,.045],[.12,.075,.045],green,24,12,true);
uv('Right wing white formation light',[-1.5,4.5,.06],[.075,.045,.035],lightMat,20,10,true);
uv('Right wing red anti-collision light',[-1.8,4.35,.06],[.055,.04,.03],red,20,10,true);

// Main and nose landing gear, recessed bays and flush doors.
box('Right main gear bay shadow',[1.45,.48,.035],[-1.2,.78,-.19],dark,.04,true);
box('Right main bay door',[1.25,.4,.045],[-1.35,.78,-.205],grey2,.035,true);
cyl('Right main landing strut',.055,.78,[-1.35,.82,-.55],[0,0,0],titanium,32,true);
cyl('Right main tyre',.24,.17,[-1.35,.82,-.98],[Math.PI/2,0,0],rubber,48,true);
cyl('Right main wheel hub',.12,.185,[-1.35,.82,-.98],[Math.PI/2,0,0],titanium,40,true);
box('Nose gear bay shadow',[.9,.34,.035],[2.15,.22,-.2],dark,.035);
box('Nose gear bay door',[.78,.28,.04],[2.12,.22,-.22],grey2,.025);
cyl('Nose gear oleo',.045,.62,[2.3,0,-.53],[0,0,0],titanium,32);
cyl('Nose gear tyre',.17,.12,[2.3,0,-.88],[Math.PI/2,0,0],rubber,40);
cyl('Nose gear hub',.085,.14,[2.3,0,-.88],[Math.PI/2,0,0],titanium,32);

// Weapon bay doors are closed flush; subtle panel outlines only, no exposed weapon payload.
box('Right internal bay door perimeter',[1.42,.54,.018],[-.15,.55,-.03],grey2,.012,true);
box('Right bay hinge strip',[1.18,.035,.025],[-.15,.82,-.015],titanium,.008,true);

// Lighting, studio world and four orthographic-style inspection cameras.
function area(name,loc,power,size){
 bpy.ops.object.light_add({type:'AREA',location:loc});const l=C.object;l.name=name;l.data.energy=power;l.data.shape='DISK';l.data.size=size;
 l.rotation_euler=Vector([0,0,0]).sub(l.location).to_track_quat('-Z','Y').to_euler();
}
area('Large soft key',[5,-7,10],1800,8);area('Cool rim',[-5,6,7],1450,6);area('Front fill',[8,2,4],650,5);
const world=D.worlds.new('Stealth aircraft neutral studio');world.color=[.028,.036,.045];scene.world=world;
const cFront=camera('Inspection front',[11,0,2.1],[0,0,.1],62);
const cSide=camera('Inspection side',[0,-15,2.1],[0,0,.1],62);
const cTop=camera('Inspection top',[0,0,17],[0,0,0],58);
const cThree=camera('Inspection three quarter',[10,-12,8],[0,0,.1],58);
async function renderView(cam,file){scene.camera=cam;await ba.render.frame({path:outDir+'/'+file,preset:'scene',device:'CPU'});}
await renderView(cFront,'f22-front.png');
await renderView(cSide,'f22-side.png');
await renderView(cTop,'f22-top.png');
await renderView(cThree,'f22-three-quarter.png');
await ba.session.save({path:outDir+'/f22-stealth-fighter.blend'});
const exported=await ba.export.glb({path:outDir+'/f22-stealth-fighter.glb',apply_modifiers:true});
return {model:'F-22-inspired stealth fighter',target_triangles:'60000-80000',export:exported,render_views:4};
