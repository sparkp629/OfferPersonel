"""Native Blender montage. Hero shots use a tracked camera and textured relief."""
from pathlib import Path
import json
import os
import bpy

root = Path(__file__).resolve().parent
plates = root.parent / "out/film"
shots = json.loads((root/"timeline.json").read_text(encoding="utf8"))
master = bpy.context.scene

def configure(scene):
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.view_settings.view_transform = "Standard"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 6

def relief(code, path, frames, sign):
    scene = bpy.data.scenes.new(code)
    configure(scene)
    scene.frame_end = frames
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    camera = bpy.data.objects.new("Travelling "+code,bpy.data.cameras.new(code))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.lens = 36
    camera.data.sensor_width = 36
    for f,s in [(1,0),(frames,1)]:
        camera.location = (sign*(s-.5)*.09, .015*s, -.19-.19*s)
        camera.keyframe_insert(data_path="location",frame=f)
    verts=[]; faces=[]; uv=[]
    for j in range(19):
        for i in range(33):
            u,v=i/32,j/18
            d=3.25+2.5*min(1,v/.68)
            verts.append(((u-.5)*d,(v-.5)*d*9/16,-d))
            uv.append((u,v))
            k=len(verts)-1
            if i and j: faces.append((k-34,k-33,k,k-1))
    mesh=bpy.data.meshes.new(code)
    mesh.from_pydata(verts,[],faces)
    layer=mesh.uv_layers.new()
    for loop in mesh.loops: layer.data[loop.index].uv=uv[loop.vertex_index]
    obj=bpy.data.objects.new(code,mesh)
    scene.collection.objects.link(obj)
    mat=bpy.data.materials.new(code)
    mat.use_nodes=True
    mesh.materials.append(mat)
    nodes=mat.node_tree.nodes
    image=nodes.new("ShaderNodeTexImage")
    image.image=bpy.data.images.load(str(path))
    image.image_user.frame_duration=frames
    image.image_user.use_auto_refresh=True
    shader=nodes.new("ShaderNodeEmission")
    mat.node_tree.links.new(image.outputs["Color"],shader.inputs["Color"])
    mat.node_tree.links.new(shader.outputs[0],nodes.get("Material Output").inputs["Surface"])
    return scene

configure(master)
master.frame_end=shots[-1]["end"]
strips=master.sequence_editor_create().strips
for i,shot in enumerate(shots):
    code=shot["id"]; start=1+shot["start"]; length=shot["end"]-shot["start"]
    path=plates/(code+".mp4")
    sign=1 if i%2==0 else -1
    if code in ("O04","O06","S15","S25"):
        strip=strips.new_scene(code,relief(code,path,length,sign),1,start)
    else:
        strip=strips.new_movie(code,str(path),1,start,fit_method="FILL")
        strip.frame_final_duration=length
        transform=strip.transform
        sx,sy=transform.scale_x,transform.scale_y
        for f,p in [(start,0),(start+length-1,1)]:
            zoom=1.055+.055*(1-p if i%3==0 else p)
            transform.scale_x=sx*zoom; transform.scale_y=sy*zoom
            transform.offset_x=sign*(p-.5)*31
            transform.offset_y=(p-.5)*12
            for field in ("scale_x","scale_y","offset_x","offset_y"):
                transform.keyframe_insert(data_path=field,frame=f)
master.render.image_settings.media_type="VIDEO"
master.render.image_settings.file_format="FFMPEG"
master.render.ffmpeg.format="MPEG4"
master.render.ffmpeg.codec="H264"
master.render.ffmpeg.constant_rate_factor="HIGH"
master.render.filepath=os.environ.get("FILM_BLENDER_OUTPUT",str(root.parent/"out/film-blender.mp4"))
bpy.ops.render.render(animation=True)


