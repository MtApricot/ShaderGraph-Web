"""Export the current Blender node editor tree to ShaderGraph-Web."""

import json

import bpy
from bpy_extras.io_utils import ExportHelper


bl_info = {
    "name": "ShaderGraph-Web Node Export",
    "author": "ShaderGraph-Web",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "Node Editor > Node > Export to ShaderGraph-Web",
    "category": "Import-Export",
}

TREE_TYPES = {"ShaderNodeTree", "GeometryNodeTree", "CompositorNodeTree"}


def absolute_position(node):
    if hasattr(node, "location_absolute"):
        return node.location_absolute
    position = node.location.copy()
    parent = node.parent
    while parent is not None:
        position += parent.location
        parent = parent.parent
    return position


def serialize_tree(tree):
    nodes = []
    node_ids = {}
    socket_ids = {}
    for node in tree.nodes:
        if node.bl_idname == "NodeFrame":
            continue

        node_id = f"n{len(nodes)}"
        node_ids[node.as_pointer()] = node_id
        position = absolute_position(node)
        entry = {
            "id": node_id,
            "title": node.label or node.name,
            "type": node.bl_idname,
            "x": position.x,
            "y": position.y,
        }
        for direction in ("inputs", "outputs"):
            ports = []
            for index, socket in enumerate(getattr(node, direction)):
                if socket.bl_idname == "NodeSocketVirtual":
                    continue
                if not socket.is_linked and (not socket.enabled or socket.hide):
                    continue
                port_id = f"{direction}{index}"
                socket_ids[socket.as_pointer()] = port_id
                ports.append({
                    "id": port_id,
                    "name": socket.name,
                    "valueType": socket.bl_idname,
                    "multiInput": socket.is_multi_input,
                })
            entry[direction] = ports
        nodes.append(entry)

    links = []
    for link in tree.links:
        from_port = socket_ids.get(link.from_socket.as_pointer())
        to_port = socket_ids.get(link.to_socket.as_pointer())
        if from_port is None or to_port is None:
            continue
        links.append({
            "fromNode": node_ids[link.from_node.as_pointer()],
            "fromPort": from_port,
            "toNode": node_ids[link.to_node.as_pointer()],
            "toPort": to_port,
        })

    return {
        "format": "shadergraph-web-blender",
        "version": 1,
        "treeType": tree.bl_idname,
        "title": tree.name,
        "nodes": nodes,
        "links": links,
    }


class NODE_OT_shadergraph_web_export(bpy.types.Operator, ExportHelper):
    bl_idname = "node.shadergraph_web_export"
    bl_label = "Export to ShaderGraph-Web"
    filename_ext = ".blender.json"
    filter_glob: bpy.props.StringProperty(default="*.blender.json", options={"HIDDEN"})

    @classmethod
    def poll(cls, context):
        space = context.space_data
        tree = getattr(space, "edit_tree", None)
        return tree is not None and tree.bl_idname in TREE_TYPES

    def invoke(self, context, event):
        self.filepath = bpy.path.clean_name(context.space_data.edit_tree.name) + self.filename_ext
        return ExportHelper.invoke(self, context, event)

    def execute(self, context):
        try:
            payload = serialize_tree(context.space_data.edit_tree)
            with open(self.filepath, "w", encoding="utf-8") as output:
                json.dump(payload, output, ensure_ascii=False, allow_nan=False, indent=2)
        except (OSError, ValueError) as error:
            self.report({"ERROR"}, str(error))
            return {"CANCELLED"}
        return {"FINISHED"}


def draw_export(self, context):
    if NODE_OT_shadergraph_web_export.poll(context):
        self.layout.operator(NODE_OT_shadergraph_web_export.bl_idname)


def register():
    bpy.utils.register_class(NODE_OT_shadergraph_web_export)
    bpy.types.NODE_MT_node.append(draw_export)


def unregister():
    bpy.types.NODE_MT_node.remove(draw_export)
    bpy.utils.unregister_class(NODE_OT_shadergraph_web_export)


if __name__ == "__main__":
    register()
