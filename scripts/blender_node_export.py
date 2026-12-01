"""Export the current Blender node editor tree to ShaderGraph-Web."""

import json
import math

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


# Outputs of these nodes store user-entered constants.
CONSTANT_NODES = {"ShaderNodeValue", "ShaderNodeRGB", "CompositorNodeValue", "CompositorNodeRGB"}


def scalar_value(value):
    if isinstance(value, (bool, int, str)) or isinstance(value, float) and math.isfinite(value):
        return value
    return None


def socket_value(socket):
    value = getattr(socket, "default_value", None)
    scalar = scalar_value(value)
    if scalar is not None:
        return scalar
    if socket.type in {"VECTOR", "RGBA", "ROTATION"} and value is not None:
        components = [scalar_value(component) for component in value]
        if components and all(component is not None for component in components):
            return components
    return None


def node_settings(node):
    base_properties = bpy.types.Node.bl_rna.properties
    settings = []
    for prop in node.bl_rna.properties:
        if prop.identifier in base_properties or prop.is_readonly or prop.type not in {
            "BOOLEAN", "INT", "FLOAT", "ENUM",
        } or getattr(prop, "is_array", False):
            continue
        value = scalar_value(getattr(node, prop.identifier, None))
        if value is not None:
            settings.append({"id": prop.identifier, "name": prop.name, "value": value})
    return settings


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
            "settings": node_settings(node),
            "x": position.x,
            "y": position.y,
        }
        if hasattr(node, "color_tag"):
            entry["colorTag"] = node.color_tag

        for direction in ("inputs", "outputs"):
            ports = []
            for index, socket in enumerate(getattr(node, direction)):
                if socket.bl_idname == "NodeSocketVirtual":
                    continue
                if not socket.is_linked and (not socket.enabled or socket.hide):
                    continue
                port_id = f"{direction}{index}"
                socket_ids[socket.as_pointer()] = port_id
                port = {
                    "id": port_id,
                    "name": socket.name,
                    "valueType": socket.bl_idname,
                    "multiInput": socket.is_multi_input,
                }
                if (direction == "inputs" and not getattr(socket, "hide_value", False)
                        or node.bl_idname in CONSTANT_NODES):
                    value = socket_value(socket)
                    if value is not None:
                        port["defaultValue"] = value
                ports.append(port)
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
