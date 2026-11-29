"""blender -b -P tools/tripo/importer.py -- chateau.glb jeu.js [rotation_degres]"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
source, target = (Path(value).resolve() for value in args[:2])
rotation = float(args[2]) if len(args) > 2 else 0
engine = target.read_text()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
vertices = []
samples = {}
for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    mesh = obj.data
    mesh.calc_loop_triangles()
    transform = Matrix.Rotation(math.radians(rotation), 4, 'Z') @ obj.matrix_world
    for tri in mesh.loop_triangles:
        material = mesh.materials[tri.material_index] if mesh.materials else None
        shader = next((n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if material and material.use_nodes else None
        base = shader.inputs['Base Color'] if shader else None
        node = base.links[0].from_node if base and base.is_linked else None
        image = node.image if node and node.type == 'TEX_IMAGE' else None
        uv_layer = mesh.uv_layers.active
        if image and uv_layer and image.name not in samples:
            from array import array
            pixels = array('f', [0]) * len(image.pixels)
            image.pixels.foreach_get(pixels)
            samples[image.name] = pixels
        coords = [transform @ mesh.vertices[i].co for i in tri.vertices]
        normal = (coords[1]-coords[0]).cross(coords[2]-coords[0]).normalized()
        light = .76 + .24 * max(0, normal.dot(Vector((-.4,-.5,.76)).normalized()))
        for point, loop in zip(coords, tri.loops):
            rgb = list(base.default_value[:3]) if base else [.68,.56,.49]
            if image and uv_layer:
                u,v = uv_layer.data[loop].uv
                w,h = image.size
                index = image.channels * (int(v%1*h)*w+int(u%1*w))
                rgb = samples[image.name][index:index+3]
            vertices.append([point.x, point.z, -point.y, *[min(1,max(0,c)**(1/2.2)*light) for c in rgb]])
if not 3 <= len(vertices) <= 36000:
    raise ValueError("Exporter un château statique de 1 à 12 000 triangles.")
mins = [min(v[i] for v in vertices) for i in range(3)]
maxs = [max(v[i] for v in vertices) for i in range(3)]
if any(b-a < .001 for a,b in zip(mins,maxs)):
    raise ValueError("Le modèle doit avoir trois dimensions.")
# Match the existing gate and collision footprint. The entrance faces positive Z.
for v in vertices:
    for i,(size,start) in enumerate([(8.8,-4.4),(9.0,0),(5.8,-19.8)]):
        v[i] = start + size * (v[i]-mins[i]) / (maxs[i]-mins[i])
encoded=json.dumps([round(x,4) for v in vertices for x in v],separators=(',',':'),allow_nan=False)
start='// TRIPO CASTLE BEGIN'
end='// TRIPO CASTLE END'
if start not in engine:
    a=engine.index('box(0,0,-16,')
    b=engine.index('box(0,.024,-13.45',a)
    engine=engine[:a]+start+'\n'+end+'\n'+engine[b:]
    engine=engine.replace('for(let row=0;row<9;row++)','for(let row=0;row<0;row++)',1)
    # Remove old facade masonry while retaining doorway markers.
    a=engine.index('for(let row=0;row<0;row++)')
    b=engine.index('for(let i=0;i<36;i++)',a)
    engine=engine[:a]+engine[b:]
a=engine.index(start)+len(start)
b=engine.index(end,a)
block='\nfor(const component of '+encoded+')mesh.push(component);\nobstacles.push([0,-17.2,1.9],[-3.4,-14.8,1.15],[3.4,-14.8,1.15],[-2.8,-18,1.05],[2.8,-18,1.05]);\n'
tmp=target.with_suffix('.tripo.tmp')
tmp.write_text(engine[:a]+block+engine[b:])
tmp.replace(target)
print('Château importé :', len(vertices)//3, 'triangles')
