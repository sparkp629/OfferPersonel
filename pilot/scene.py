"""Project the moving photographic plates onto a shallow relief for a camera dolly."""
import json
import math
import os
from pathlib import Path

import bpy

edit = json.loads(Path("pilot/edit.json").read_text())
cache = Path(os.environ["PILOT_CACHE"])
scene = bpy.context.scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
scene.render.engine = "CYCLES"
scene.cycles.samples = 1
scene.cycles.use_denoising = False
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x = edit["width"]
scene.render.resolution_y = edit["height"]
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 95
scene.render.fps = edit["fps"]
scene.render.filepath = str(cache / "render") + os.sep
bpy.ops.object.camera_add(location=(0, 0, 0), rotation=(0, 0, 0))
camera = bpy.context.object
scene.camera = camera
camera.data.lens = 36
camera.data.sensor_width = 36
aspect = edit["height"] / edit["width"]
start = 1

for shot in edit["shots"]:
    end = round(shot["endSeconds"] * edit["fps"])
    verts, faces, uvs = [], [], []
    for row in range(33):
        v = row / 32
        for col in range(49):
            u = col / 48
            # Floor approaches the lens at the bottom of the original shot.
            distance = 3.8 + 2.4 * min(v / 0.62, 1)
            verts.append(((u - 0.5) * distance, (v - 0.5) * aspect * distance, -distance))
            uvs.append((u, v))
            i = len(verts) - 1
            if row and col:
                faces.append((i-50, i-49, i, i-1))
    mesh = bpy.data.meshes.new(shot["name"])
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    plate = bpy.data.objects.new(shot["name"], mesh)
    scene.collection.objects.link(plate)
    material = bpy.data.materials.new(shot["name"])
    material.use_nodes = True
    mesh.materials.append(material)
    nodes = material.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(str(cache / "public" / shot["name"] / "0001.jpg"))
    texture.image.source = "SEQUENCE"
    texture.image_user.frame_start = start
    texture.image_user.frame_duration = end - start + 1
    texture.image_user.use_auto_refresh = True
    shader = nodes.new("ShaderNodeEmission")
    material.node_tree.links.new(texture.outputs["Color"], shader.inputs["Color"])
    material.node_tree.links.new(shader.outputs[0], nodes.get("Material Output").inputs["Surface"])
    for frame, hidden in ((0, True), (start, False), (end + 1, True)):
        plate.hide_render = hidden
        plate.keyframe_insert(data_path="hide_render", frame=frame)
    for frame, progress in ((start, 0), (end, 1)):
        camera.location = (0.02 * progress, 0, -0.035 - 4 * shot["push"] * progress)
        camera.keyframe_insert(data_path="location", frame=frame)
    start = end + 1
scene.frame_end = start - 1
bpy.ops.render.render(animation=True)
