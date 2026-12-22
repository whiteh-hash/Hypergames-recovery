import bpy, math, json, os, struct, xml.etree.ElementTree as ET
from mathutils import Vector
from math import radians, cos

ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
WORK=os.path.join(ROOT,'work'); OUT=os.path.join(ROOT,'output')
os.makedirs(OUT,exist_ok=True)
OSM=os.path.join(WORK,'cap_haitien.osm'); HGT=os.path.join(WORK,'N19W073.hgt')
SOUTH,NORTH,WEST,EAST=19.7135,19.7717,-72.2525,-72.1631
LAT0=(SOUTH+NORTH)/2; LON0=(WEST+EAST)/2
M_PER_DEG_LAT=111132.0; M_PER_DEG_LON=111320.0*cos(radians(LAT0))
def xy(lat,lon): return ((lon-LON0)*M_PER_DEG_LON,(lat-LAT0)*M_PER_DEG_LAT)
def mat(name,color,rough=0.85):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.roughness=rough; return m
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for d in bpy.data.materials: bpy.data.materials.remove(d)
groundmat=mat('Terrain | SRTM sampled',(.34,.39,.27))
buildingmat=mat('Buildings | mapped footprints',(.68,.59,.46))
roadmat=mat('Roads | OSM centerlines',(.16,.17,.17))
watermat=mat('Sea | reference plane',(.035,.20,.29),.32)
# SRTM 1 arc-second signed big-endian grid, north-to-south rows.
N=3601
with open(HGT,'rb') as f: raw=f.read()
if len(raw)!=N*N*2: raise RuntimeError('Unexpected SRTM tile size: '+str(len(raw)))
def elev(lat,lon):
 # Tile N19W073 spans lat 19..20, lon -73..-72.
 row=max(0,min(N-1,round((20.0-lat)*3600)))
 col=max(0,min(N-1,round((lon+73.0)*3600)))
 off=(row*N+col)*2
 return struct.unpack_from('>h',raw,off)[0]
# Terrain sampled at ~90 m. Keep enough relief for a broad urban/foothill context.
nx,ny=75,55
verts=[]; faces=[]
for j in range(ny+1):
 lat=SOUTH+(NORTH-SOUTH)*j/ny
 for i in range(nx+1):
  lon=WEST+(EAST-WEST)*i/nx
  x,y=xy(lat,lon); z=elev(lat,lon)
  if z < -100: z=0
  verts.append((x,y,z))
for j in range(ny):
 for i in range(nx):
  a=j*(nx+1)+i; b=a+1; c=b+(nx+1); d=a+(nx+1)
  faces.append((a,b,c,d))
mesh=bpy.data.meshes.new('SRTM_terrain_mesh'); mesh.from_pydata(verts,[],faces); mesh.materials.append(groundmat)
terrain=bpy.data.objects.new('Terrain | SRTM 1 arc-second',mesh); bpy.context.collection.objects.link(terrain)
# OSM XML parse and indexed nodes.
root=ET.parse(OSM).getroot()
nodes={}
for n in root.findall('node'):
 nodes[n.attrib['id']]=(float(n.attrib['lat']),float(n.attrib['lon']))
ways=root.findall('way')
def tags(el): return {t.attrib['k']:t.attrib['v'] for t in el.findall('tag')}
buildings=roads=waterways=0
def mesh_building(name,coords,height):
 pts=[xy(lat,lon) for lat,lon in coords]
 if len(pts)>2 and math.dist(pts[0],pts[-1])<0.01: pts=pts[:-1]
 if len(pts)<3: return False
 # Drop degenerate/oversized invalid polygons.
 area=abs(sum(pts[i][0]*pts[(i+1)%len(pts)][1]-pts[(i+1)%len(pts)][0]*pts[i][1] for i in range(len(pts)))/2)
 if area<8 or area>250000: return False
 base=[elev(lat,lon) for lat,lon in coords[:len(pts)]]
 z0=sum(base)/len(base); vs=[(x,y,z0+0.3) for x,y in pts]+[(x,y,z0+height) for x,y in pts]
 fs=[tuple(range(len(pts),2*len(pts)))]
 for i in range(len(pts)): fs.append((i,(i+1)%len(pts),(i+1)%len(pts)+len(pts),i+len(pts)))
 me=bpy.data.meshes.new('OSM_building_footprint'); me.from_pydata(vs,[],fs); me.materials.append(buildingmat)
 ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
 return True
for w in ways:
 t=tags(w); refs=[nd.attrib['ref'] for nd in w.findall('nd')]
 coords=[nodes[r] for r in refs if r in nodes]
 if len(coords)<2: continue
 if 'building' in t and len(coords)>=4:
  levels=t.get('building:levels')
  try: h=float(t.get('height') or (float(levels)*3.0 if levels else 6.0))
  except: h=6.0
  h=max(2.5,min(45,h))
  if mesh_building('OSM Building '+w.attrib['id'],coords,h): buildings+=1
 hw=t.get('highway')
 if hw and len(coords)>=2:
  pts=[xy(a,b) for a,b in coords]
  cu=bpy.data.curves.new('OSM road '+w.attrib['id'],'CURVE'); cu.dimensions='3D'; cu.resolution_u=1
  sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
  for p,(lat,lon),(x,y) in zip(sp.points,coords,pts): p.co=(x,y,elev(lat,lon)+1.2,1)
  widths={'motorway':5.5,'trunk':5.0,'primary':4.2,'secondary':3.2,'tertiary':2.4,'residential':1.5,'service':1.0}
  cu.bevel_depth=widths.get(hw,1.0)*0.5; cu.bevel_resolution=1
  ob=bpy.data.objects.new('Road '+hw+' '+w.attrib['id'],cu); bpy.context.collection.objects.link(ob); cu.materials.append(roadmat); roads+=1
 if ('waterway' in t or t.get('natural')=='water') and len(coords)>=2: waterways+=1
# Sea-level plane for visual orientation, intentionally not asserted as surveyed shoreline.
bpy.ops.mesh.primitive_plane_add(size=1, location=(0,0,0))
sea=bpy.context.object; sea.name='Sea level reference plane'; sea.dimensions=(12000,9000,1); sea.location.z=-1
sea.data.materials.append(watermat)
# Camera and sun.
centerx,centery=0,0
bpy.ops.object.light_add(type='SUN', location=(0,0,1800)); sun=bpy.context.object; sun.name='Sun'; sun.rotation_euler=(radians(25),radians(-25),radians(-25)); sun.data.energy=2.0
bpy.ops.object.camera_add(location=(6200,-8200,5400)); cam=bpy.context.object; cam.name='City overview camera'
direction=Vector((0,0,350))-cam.location; cam.rotation_euler=direction.to_track_quat('-Z','Y').to_euler(); cam.data.lens=48
scene=bpy.context.scene; scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1600; scene.render.resolution_y=1100; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath=os.path.join(OUT,'preview.png')
scene.world.color=(.12,.12,.12)
scene['city']='Cap-Haïtien, Haiti'; scene['source_bbox']=f'{WEST},{SOUTH},{EAST},{NORTH}'
scene['terrain_source']='SRTM 1 arc-second N19W073'; scene['building_source']='OpenStreetMap contributors (ODbL)'
scene['fidelity_note']='Mapped massing reconstruction; not a photogrammetric digital twin.'
# Pack the licensed local-photo reference set into the native .blend as a review gallery.
# References are deliberately kept out of the rendered city and GLB: they guide later
# building-specific modeling but are not falsely presented as measured facade textures.
ref_dir=os.path.join(OUT,'reference_photos')
ref_collection=bpy.data.collections.new('CAP-HAITIEN PHOTO REFERENCES | licensed')
bpy.context.scene.collection.children.link(ref_collection)
reference_files=[]
if os.path.isdir(ref_dir):
 for filename in sorted(os.listdir(ref_dir)):
  full=os.path.join(ref_dir,filename)
  if not filename.lower().endswith(('.jpg','.jpeg','.png')): continue
  image=bpy.data.images.load(full,check_existing=True)
  image.pack()
  empty=bpy.data.objects.new('PHOTO REFERENCE | '+filename,None)
  empty.empty_display_type='IMAGE'; empty.data=image
  empty.empty_display_size=42
  empty.location=(7800.0,(len(reference_files)%4)*95.0,30.0+(len(reference_files)//4)*65.0)
  empty.hide_render=True
  ref_collection.objects.link(empty)
  reference_files.append(filename)
scene['licensed_photo_reference_count']=len(reference_files)
scene['licensed_photo_references']='See output/reference_photos/ATTRIBUTION.txt; references packed in .blend, excluded from render and GLB.'
print('PHOTO_REFERENCES_PACKED',json.dumps(reference_files))
# Save and export.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'cap_haitien.blend'))
bpy.ops.render.render(write_still=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'cap_haitien.glb'),export_format='GLB',use_selection=False)
report={'city':'Cap-Haïtien, Haiti','bbox_wsen':[WEST,SOUTH,EAST,NORTH],'building_features':buildings,'road_features':roads,'waterway_features_seen':waterways,'terrain_source':'SRTM 1 arc-second N19W073','terrain_grid_vertices':(nx+1)*(ny+1),'osm_source':'Geofabrik Haiti and Dominican Republic regional extract / OpenStreetMap contributors','license':'ODbL 1.0','limitations':['OSM coverage is incomplete','building facades and roof forms are schematic','unmapped structures are absent','SRTM is not building-scale ground truth']}
with open(os.path.join(OUT,'coverage_report.json'),'w') as f: json.dump(report,f,indent=2)
print('BUILD_REPORT',json.dumps(report))
