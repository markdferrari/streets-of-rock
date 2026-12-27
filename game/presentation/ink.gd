extends RefCounted
const PAINT = preload("res://game/presentation/ink.gdshader")
const STROKE = preload("res://game/presentation/outline.gdshader")
var paints := {}
var outline := ShaderMaterial.new()
func _init() -> void:
 outline.shader = STROKE
func apply(root: Node3D) -> void:
 for node in root.find_children("*", "MeshInstance3D", true, false):
  if not node.visible or not node.mesh: continue
  for surface in node.mesh.get_surface_count():
   var source: Material = node.get_active_material(surface)
   if not source is StandardMaterial3D: continue
   if not paints.has(source):
    var ink := ShaderMaterial.new()
    ink.shader = PAINT
    ink.set_shader_parameter("paint", source.albedo_color)
    ink.set_shader_parameter("palette", source.albedo_texture)
    ink.set_shader_parameter("tint_vertices", source.vertex_color_use_as_albedo)
    ink.next_pass = outline
    paints[source] = ink
   if node.material_override: node.material_override = paints[source]
   else: node.set_surface_override_material(surface, paints[source])
