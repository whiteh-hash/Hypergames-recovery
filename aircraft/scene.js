import bpy from 'bpy';
import { Vector } from 'mathutils';

const outDir = params.out_dir;
if (!outDir) throw new Error('Missing --params out_dir');

await ba.session.reset({width: 1400, height: 1000, fps: 24});

function makeMaterial(name, color, metallic, roughness) {
  const m = D.materials.new(name);
  m.diffuse_color = [color[0], color[1], color[2], 1.0];
  m.use_nodes = true;
  const bsdf = m.node_tree.nodes.get('Principled BSDF');
  bsdf.inputs.get('Base Color').default_value = [color[0], color[1], color[2], 1.0];
  bsdf.inputs.get('Metallic').default_value = metallic;
  bsdf.inputs.get('Roughness').default_value = roughness;
  return m;
}

function addBox(name, dimensions, location, material, bevelWidth = 0.035) {
  bpy.ops.mesh.primitive_cube_add({size: 1, location});
  const ob = C.object;
  ob.name = name;
  ob.dimensions = dimensions;
  bpy.ops.object.transform_apply({location: false, rotation: false, scale: true});
  if (bevelWidth > 0) {
    const bevel = ob.modifiers.new('Machined edge highlights', 'BEVEL');
    bevel.width = bevelWidth;
    bevel.segments = 3;
  }
  ob.data.materials.append(material);
  return ob;
}

function addMesh(name, vertices, faces, material) {
  const mesh = D.meshes.new(name + ' geometry');
  mesh.from_pydata(vertices, [], faces);
  mesh.update();
  const ob = D.objects.new(name, mesh);
  C.scene.collection.objects.link(ob);
  ob.data.materials.append(material);
  return ob;
}

function addSphere(name, location, scale, material) {
  bpy.ops.mesh.primitive_uv_sphere_add({segments: 24, ring_count: 16, radius: 1, location});
  const ob = C.object;
  ob.name = name;
  ob.scale = scale;
  bpy.ops.object.transform_apply({location: false, rotation: false, scale: true});
  ob.data.materials.append(material);
  for (const p of ob.data.polygons) p.use_smooth = true;
  return ob;
}

function addSweptSurface(name, sign, rootX, tipX, rootY, tipY, trailingX, thickness, material) {
  const top = [
    [rootX, sign * rootY, 0.04],
    [tipX, sign * tipY, 0.005],
    [trailingX, sign * tipY, -0.015],
    [trailingX + 1.25, sign * rootY, 0.045]
  ];
  const bottom = top.map(v => [v[0], v[1], v[2] - thickness]);
  const vertices = [...top, ...bottom];
  const faces = [
    [0,1,2], [0,2,3],
    [4,6,5], [4,7,6],
    [0,4,5], [0,5,1],
    [1,5,6], [1,6,2],
    [2,6,7], [2,7,3],
    [3,7,4], [3,4,0]
  ];
  return addMesh(name, vertices, faces, material);
}

const graphite = makeMaterial('01 | Graphite military coating', [0.19,0.24,0.29], 0.72, 0.34);
const composite = makeMaterial('02 | Dark wing composite', [0.105,0.145,0.18], 0.58, 0.39);
const canopyMat = makeMaterial('03 | Smoked blue canopy', [0.018,0.075,0.105], 0.42, 0.16);
const exhaustMat = makeMaterial('04 | Heat-darkened exhaust', [0.035,0.042,0.05], 0.88, 0.48);
const amber = makeMaterial('05 | Rescue amber markings', [0.95,0.28,0.035], 0.18, 0.4);
const blueLamp = makeMaterial('06 | Navigation lamp', [0.045,0.48,0.82], 0.12, 0.18);

// Main body, forward radome, and twin swept wings.
addBox('Fuselage | monocoque body', [7.25,0.78,0.72], [-0.1,0,0], graphite, 0.19);
addMesh('Nose | tapered radome', [
  [5.15,0,0.02],
  [3.42,-0.28,-0.22], [3.42,0.28,-0.22],
  [3.42,0.28,0.22], [3.42,-0.28,0.22]
], [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[1,4,3],[1,3,2]], composite);

addSweptSurface('Main wing | port', -1, 1.45, 0.05, 0.38, 4.05, -2.55, 0.15, composite);
addSweptSurface('Main wing | starboard', 1, 1.45, 0.05, 0.38, 4.05, -2.55, 0.15, composite);
addSweptSurface('Tailplane | port', -1, -2.15, -2.75, 0.30, 1.65, -3.75, 0.10, graphite);
addSweptSurface('Tailplane | starboard', 1, -2.15, -2.75, 0.30, 1.65, -3.75, 0.10, graphite);

// Twin vertical fins, engine nacelles and exhausts.
addBox('Vertical fin | port', [1.05,0.13,1.05], [-2.85,-0.57,0.57], graphite, 0.045);
addBox('Vertical fin | starboard', [1.05,0.13,1.05], [-2.85,0.57,0.57], graphite, 0.045);
addBox('Engine nacelle | port', [3.15,0.36,0.39], [-0.72,-0.43,-0.12], composite, 0.12);
addBox('Engine nacelle | starboard', [3.15,0.36,0.39], [-0.72,0.43,-0.12], composite, 0.12);
addBox('Exhaust | port', [0.12,0.31,0.31], [-2.36,-0.43,-0.12], exhaustMat, 0.045);
addBox('Exhaust | starboard', [0.12,0.31,0.31], [-2.36,0.43,-0.12], exhaustMat, 0.045);

// Cockpit glazing, dorsal spine, maintenance marks and navigation lights.
addSphere('Canopy | smoked blue glazing', [1.55,0,0.43], [0.72,0.245,0.17], canopyMat);
addBox('Dorsal spine', [2.15,0.22,0.15], [-0.72,0,0.39], graphite, 0.055);
addBox('Port rescue stripe', [0.48,0.055,0.018], [-0.75,-2.75,0.02], amber, 0.008);
addBox('Starboard rescue stripe', [0.48,0.055,0.018], [-0.75,2.75,0.02], amber, 0.008);
addSphere('Port navigation lamp', [-0.05,-3.92,0.10], [0.075,0.075,0.075], amber);
addSphere('Starboard navigation lamp', [-0.05,3.92,0.10], [0.075,0.075,0.075], blueLamp);

// Studio lights.
function addArea(name, location, energy, size) {
  bpy.ops.object.light_add({type: 'AREA', location});
  const light = C.object;
  light.name = name;
  light.data.energy = energy;
  light.data.shape = 'DISK';
  light.data.size = size;
  const direction = Vector([0,0,0]).sub(light.location);
  light.rotation_euler = direction.to_track_quat('-Z','Y').to_euler();
  return light;
}
addArea('Key softbox', [2.5,-6.5,8.0], 1050, 7.0);
addArea('Rim softbox', [-5.0,4.0,5.0], 650, 5.0);
addArea('Front fill', [6.0,4.5,2.5], 300, 3.0);

// Three-quarter camera, looking from the nose-side quarter.
bpy.ops.object.camera_add({location: [10.5,-13.5,9.0]});
const camera = C.object;
camera.name = 'Starfighter | hero camera';
camera.data.lens = 48;
const aim = Vector([0,0,0]).sub(camera.location);
camera.rotation_euler = aim.to_track_quat('-Z','Y').to_euler();
C.scene.camera = camera;

C.scene.render.resolution_x = 1400;
C.scene.render.resolution_y = 1000;
C.scene.render.resolution_percentage = 100;
const studioWorld = D.worlds.new('Starfighter studio world');
studioWorld.color = [0.025,0.035,0.05];
C.scene.world = studioWorld;
C.scene.render.engine = 'CYCLES';
C.scene.cycles.device = 'CPU';
C.scene.cycles.samples = 12;
C.scene.cycles.use_denoising = true;
C.scene.render.image_settings.file_format = 'PNG';
C.scene.render.film_transparent = false;

const objectCount = Array.from(D.objects).length;
await ba.session.save({path: outDir + '/starfighter.blend'});
const preview = await ba.render.frame({path: outDir + '/preview.png', preset: 'scene', device: 'CPU'});
const exported = await ba.export.glb({path: outDir + '/starfighter.glb'});
return {
  model: 'Original fictional twin-engine military aircraft',
  object_count: objectCount,
  preview_path: preview.path,
  export: exported
};
