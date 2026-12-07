import bpy, math, sys
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=6
s.cycles.use_denoising=True
s.cycles.max_bounces=3
s.render.resolution_x=864;s.render.resolution_y=486;s.render.resolution_percentage=100
s.render.fps=25;s.frame_end=75
s.view_settings.view_transform='AgX'
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93
s.render.filepath=str(root/'frames')+'/'
s.world.color=(.22,.22,.22)
def material(name,c,rough=.52,grain=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    tree=m.node_tree;bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=rough
    if grain:
        noise=tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=180
        bump=tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.14;bump.inputs['Distance'].default_value=grain
        tree.links.new(noise.outputs['Fac'],bump.inputs['Height']);tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
    return m
shell=material('Coque ivoire granitée',(.62,.53,.37),.49,.012)
charcoal=material('Caoutchouc mat',(.019,.022,.021),.68,.007)
metal=material('Aluminium satiné',(.35,.36,.34),.39)
metal.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value=.8
wood=material('Chêne huilé',(.25,.14,.06),.53)
tree=wood.node_tree;coord=tree.nodes.new('ShaderNodeTexCoord')
mapping=tree.nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(1,33,12)
tree.links.new(coord.outputs['Object'],mapping.inputs[0])
noise=tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=1.7;noise.inputs['Detail'].default_value=4.5;noise.inputs['Distortion'].default_value=.46
tree.links.new(mapping.outputs[0],noise.inputs[0])
r=tree.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(.075,.033,.015,1);r.color_ramp.elements[1].color=(.46,.25,.10,1)
tree.links.new(noise.outputs['Fac'],r.inputs[0]);tree.links.new(r.outputs[0],tree.nodes.get('Principled BSDF').inputs[0])
b=tree.nodes.new('ShaderNodeBump');b.inputs['Distance'].default_value=.006;b.inputs['Strength'].default_value=.20
tree.links.new(noise.outputs['Fac'],b.inputs['Height']);tree.links.new(b.outputs[0],tree.nodes.get('Principled BSDF').inputs['Normal'])
def block(name,loc,size,mat,edge=.035):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);obj=bpy.context.object;obj.name=name;obj.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.data.materials.append(mat)
    if edge:
        mod=obj.modifiers.new('Rayon moulé','BEVEL');mod.width=edge;mod.segments=5
        mod=obj.modifiers.new('Normales','WEIGHTED_NORMAL')
    return obj
block('Plateau du bureau',(0,0,-.13),(30,18,.25),wood,.05)
block('Socle antidérapant',(0,.31,.13),(2.42,1.69,.25),charcoal,.09)
block('Corps du mécanisme',(0,.31,.61),(2.53,1.75,.95),shell,.14)
block('Joint',(0,.31,1.02),(2.48,1.67,.13),charcoal,.07)
block('Capot amovible',(0,.31,1.12),(2.52,1.76,.26),shell,.105)
block('Bouche du massicot',(0,-.556,.86),(1.97,.112,.28),charcoal,.045)
block('Bord du guide',(0,-.616,.775),(1.82,.056,.035),metal,.01)
for i in range(5):block('Évent',(1.244,.28+i*.09,.68),(.016,.045,.27),charcoal,.008)
block('Commande papier',(.94,-.03,1.25),(.20,.31,.036),charcoal,.024)
led=material('Témoin vert',(.12,.37,.20),.3)
block('Prêt',(.93,-.30,1.249),(.10,.046,.023),led,.011)
# Paper exits a fixed, real slot. Vertices inside the housing advance out of sight.
paper=material('Papier thermique',(.88,.86,.79),.85,.001)
nt=paper.node_tree;tex=nt.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(root/'ticket.png'));nt.links.new(tex.outputs['Color'],nt.nodes.get('Principled BSDF').inputs[0])
rows=64;verts=[];faces=[];uv=[]
for j in range(rows+1):
    for u in [0,1]:
        verts.append((0,0,0));uv.append((u,j/rows))
    if j:
        k=2*j;faces.append((k-2,k-1,k+1,k))
m=bpy.data.meshes.new('Feuille continue');m.from_pydata(verts,[],faces);m.update()
layer=m.uv_layers.new()
for loop in m.loops:layer.data[loop.index].uv=uv[loop.vertex_index]
o=bpy.data.objects.new('Ticket en mouvement',m);s.collection.objects.link(o);m.materials.append(paper)
def deform(elapsed):
    for j in range(rows+1):
        along=elapsed-j/rows*2.15
        # Hide the unprinted portion inside the opaque housing, along its internal roll.
        y=-.609-min(along,0)*.35-max(along,0)*.89
        z=.86 if along<0 else max(.047,.86+.08*math.sin(along*2.6)-.237*along**1.72)
        for i in [0,1]:
            m.vertices[2*j+i].co=((i-.5)*1.65,y,z+.014*(j/rows))
    m.update()
deform(.06)
o.shape_key_add(name='Base')
# Bake the physical bend as the newly printed sheet crosses the lip.
for idx in range(1,25):
    deform(.06+2.07*idx/24)
    key=o.shape_key_add(name=f'Avance {idx:02}')
    for n,v in enumerate(m.vertices):key.data[n].co=v.co
    f=9+round(idx*51/24)
    for t,value in [(9+round((idx-1)*51/24),0),(f,1),(9+round((idx+1)*51/24),0)]:
        if idx==24 and value==0 and t>f: continue
        key.value=value;key.keyframe_insert(data_path='value',frame=t)
# Fixed camera: all screen movement here comes from geometry.
def aim(o,point):o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.36,-6.90,4.44))
cam=bpy.context.object;s.camera=cam;aim(cam,(0,-.68,.65));cam.data.lens=57
def light(name,loc,power,size,color):
    bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;aim(o,(0,-.5,.63))
light('Fenêtre',(-4,-2,5),670,3.5,(1,.85,.67))
light('Rebond froid',(2.6,-1,3.9),125,3.0,(.76,.86,1))
light('Contre-jour',(-1,3,3.1),190,2.2,(1,.78,.51))
s.render.threads_mode='FIXED';s.render.threads=3
bpy.ops.render.render(animation=True)


