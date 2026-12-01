"""Extract node trees from the project opened by Blender in background mode."""

import json
from pathlib import Path
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_node_export import TREE_TYPES, serialize_tree


def collect_trees():
    seen = set()
    sources = [
        ("マテリアル", bpy.data.materials),
        ("ワールド", bpy.data.worlds),
        ("ライト", bpy.data.lights),
        ("シーン", bpy.data.scenes),
        ("ノードグループ", bpy.data.node_groups),
    ]
    for category, datablocks in sources:
        for block in datablocks:
            if category == "ノードグループ":
                tree = block
            elif isinstance(block, bpy.types.Scene):
                tree = getattr(block, "compositing_node_group", None) or getattr(block, "node_tree", None)
            else:
                tree = getattr(block, "node_tree", None)

            if tree is None or tree.bl_idname not in TREE_TYPES or tree.as_pointer() in seen:
                continue

            seen.add(tree.as_pointer())
            graph = serialize_tree(tree)
            graph["title"] = block.name
            graph["label"] = f"{category} · {block.name}"
            yield graph


if __name__ == "__main__":
    output = Path(sys.argv[sys.argv.index("--") + 1])
    with output.open("w", encoding="utf-8") as stream:
        json.dump({"graphs": list(collect_trees())}, stream, ensure_ascii=False, allow_nan=False)
