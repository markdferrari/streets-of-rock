extends RefCounted
# A single flat-colour mesh per room, behind the playable lane.
const DARK := Color("0c0a20")
const SLATE := Color("332841")
const MILK := Color("fff3d2")
const PINK := Color("ff2968")
const CYAN := Color("38e6ff")
const AMBER := Color("ffae43")
var batch := SurfaceTool.new()
func point(x: float, y: float, z: float, color: Color) -> void:
 batch.set_color(color)
 batch.add_vertex(Vector3(x,y,z))
func rect(x: float,y: float,w: float,h: float,color: Color,z := -3.89) -> void:
 for p in [Vector2.ZERO,Vector2.UP,Vector2(1,-1),Vector2.ZERO,Vector2(1,-1),Vector2.RIGHT]:
  point(x+p.x*w,y-p.y*h,z,color)
func disc(x: float,y: float,r: float,color: Color,z: float) -> void:
 for i in 20:
  point(x,y,z,color)
  for j in [i,i+1]: point(x+cos(j*TAU/20)*r,y+sin(j*TAU/20)*r,z,color)
func speaker(x: float, accent: Color) -> void:
 rect(x,0,1.48,2.95,DARK,-3.65)
 rect(x+0.04,0.06,1.4,2.83,SLATE,-3.64)
 rect(x+0.1,0.12,1.28,2.72,DARK,-3.63)
 for y in [0.83,2.11]:
  disc(x+0.74,y,0.56,accent,-3.62)
  disc(x+0.74,y,0.51,SLATE,-3.61)
  disc(x+0.74,y,0.38,DARK,-3.60)
  disc(x+0.74,y,0.17,SLATE,-3.59)
  disc(x+0.71,y+0.05,0.085,accent,-3.58)
func sign_text(room: Node3D, at: Vector3, title: String, color: Color, height: float) -> void:
 var label := Label3D.new()
 label.text = title
 label.font_size = 64
 label.pixel_size = height/64.0
 label.outline_size = 16
 label.outline_modulate = DARK
 label.modulate = color
 label.position = at
 room.add_child(label)
func build(room: Node3D,index: int) -> void:
 batch.begin(Mesh.PRIMITIVE_TRIANGLES)
 var accent: Color = [CYAN,AMBER,PINK,PINK][index]
 rect(0,0,16,0.17,DARK,-3.51)
 rect(0,0.17,16,0.045,accent,-3.5)
 match index:
  0:
   for x in [1.65,3.18,4.71,6.24]:
    rect(x,0.31,1.38,1.17,DARK,-4.08)
    rect(x+0.05,0.37,1.28,1.04,AMBER if x<4 else PINK,-4.07)
    for i in 4: rect(x+0.15,0.43+i*0.08,0.85+i*0.09,0.035,DARK,-4.05)
    sign_text(room,Vector3(x+0.68,1.1,-4.03),"GIG" if x<4 else "PUNK",MILK,0.38)
   rect(1.5,1.65,9,1.13,DARK,-4.02)
   sign_text(room,Vector3(6,2.19,-4.0),"B O N D I   B E A C H",CYAN,0.82)
   for x in [11.0,15.65]:
    rect(x,0.22,0.19,3.55,DARK)
    rect(x+0.06,0.37,0.065,3.15,PINK,-3.85)
   for x in [12.95,14.02]: rect(x,0.25,1.03,2.57,DARK)
   sign_text(room,Vector3(14,1.76,-3.84),"BAR  ›",AMBER,0.54)
   for i in 4:
    rect(0.3+i*2.3,0.04,0.1,1.0,SLATE,-3.39)
    disc(0.35+i*2.3,1.04,0.085,MILK,-3.38)
   rect(0.35,0.88,6.9,0.075,PINK,-3.4)
  1:
   rect(0.7,0.12,9.8,1.1,Color("4e2431"),-3.65)
   for i in 24: rect(0.8+i*0.4,0.13,0.04,1.0,DARK,-3.63)
   rect(0.58,1.22,10.04,0.16,DARK,-3.62)
   rect(0.58,1.34,10.04,0.065,AMBER,-3.61)
   for i in 6:
    var x := 1.0+i*1.6
    rect(x,0.0,0.13,0.82,DARK,-3.47)
    rect(x-0.28,0.02,0.7,0.09,DARK,-3.46)
    rect(x-0.33,0.8,0.8,0.15,PINK,-3.45)
   sign_text(room,Vector3(11.9,2.1,-3.75),"OPEN",AMBER,0.55)
  2,3:
   for x in [0.6,13.9]: speaker(x,accent)
   if index==2:
    for i in 28:
     var h := 2+roundi(4*abs(sin(i*0.44)))
     for j in h: rect(3.25+i*0.34,0.28+j*0.145,0.28,0.105,CYAN if j<4 else PINK,-3.67)
   else:
    for x in [2.25,11.68]:
     rect(x,0.24,2.05,1.56,DARK)
     rect(x+0.08,0.33,1.89,1.04,SLATE,-3.86)
     for i in 6: disc(x+0.23+i*0.31,1.59,0.06,AMBER,-3.81)
     sign_text(room,Vector3(x+1,0.89,-3.8),"ROCK",MILK,0.39)
   for i in 12: disc(3.0+i*0.91,3.17,0.105,AMBER if index==3 else CYAN,-3.65)
 var detail := MeshInstance3D.new()
 detail.name = "StageDetails"
 var paint := StandardMaterial3D.new()
 paint.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
 paint.vertex_color_use_as_albedo = true
 paint.cull_mode = BaseMaterial3D.CULL_DISABLED
 detail.mesh = batch.commit()
 detail.material_override = paint
 room.add_child(detail)
