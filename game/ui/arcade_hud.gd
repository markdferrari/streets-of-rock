extends RefCounted
const INK := Color("100c22")
const PAPER := Color("fff2d3")
const GOLD := Color("ffcc42")
const BLUE := Color("4de7ee")
const RED := Color("ff3865")
var portraits := {}
var run: Dictionary
var phase: String
var extent: Vector2
var inset: Vector2
var font := ThemeDB.fallback_font
var pressed: Array = []

func panel(c: Control, rect: Rect2, fill: Color, skew := 8.0) -> void:
 var a := rect.position
 var b := rect.end
 c.draw_colored_polygon(PackedVector2Array([a+Vector2(skew,0), Vector2(b.x,a.y), b-Vector2(skew,0), Vector2(a.x,b.y)]), fill)

func poster(c: Control) -> void:
 c.draw_rect(Rect2(Vector2.ZERO,extent), Color("171029"))
 var origin := extent*Vector2(0.78,0.41)
 for i in 28:
  var angle := TAU*i/28.0
  c.draw_colored_polygon(PackedVector2Array([origin,origin+Vector2.from_angle(angle)*extent.x*2,origin+Vector2.from_angle(angle+0.095)*extent.x*2]),Color("2b1742"))
 panel(c,Rect2(-extent.x*0.45,-10,extent.x*1.07,extent.y+20),Color("431c4c"),extent.y*0.29)
 panel(c,Rect2(-extent.x*0.45,-10,extent.x*1.06,extent.y+20),Color("160f29"),extent.y*0.29)
 for i in 18:
  var x := extent.x-190+i*13
  c.draw_line(Vector2(x,extent.y),Vector2(x+75,extent.y-100),Color("572153"),4)
 if phase != "home": return
 # A gig poster built from the roster portraits and a diagonal ticket strip.
 for i in 4:
  var at := Vector2(extent.x*0.72+i%2*minf(extent.y*0.241,extent.x*0.13),extent.y*(0.19+floori(i/2.0)*0.25))
  var side := minf(extent.y*0.222,extent.x*0.119)
  var box := Rect2(at, Vector2.ONE*side)
  c.draw_rect(box.grow(4),INK)
  c.draw_rect(box.grow(2),[RED,GOLD,BLUE,PAPER][i])
  c.draw_texture_rect(portraits.values()[i],box,false)
 panel(c,Rect2(0,extent.y-58,extent.x*0.66,34),RED,18)
 c.draw_string(font,Vector2(inset.x+24,extent.y-34),"BONDI BEACH    /    LIVE & LOUD",HORIZONTAL_ALIGNMENT_LEFT,-1,17,PAPER)

func bar(c: Control, rect: Rect2, ratio: float, color: Color) -> void:
 panel(c,rect.grow(2),INK,4)
 panel(c,rect,Color("473351"),4)
 if ratio>0:
  var fill := Rect2(rect.position,Vector2(maxf(4,rect.size.x*ratio),rect.size.y))
  panel(c,fill,color,3)
 for i in range(1,10):
  var point := rect.position+Vector2(i*rect.size.x/10,0)
  c.draw_line(point,point+Vector2(-3,rect.size.y),INK,1)

func draw(c: Control) -> void:
 if c.modal or c.credits_open or c.labels.has("install-title"):
  c.draw_rect(Rect2(Vector2.ZERO,extent),INK)
  return
 if phase in ["home","selecting"]:
  poster(c)
  return
 if phase in ["paused","victory","defeat","error"]:
  c.draw_rect(Rect2(Vector2.ZERO,extent),Color("0d071ea0"))
  panel(c,Rect2(extent*Vector2(0.18,0.235),extent*Vector2(0.65,0.49)),RED,36)
  panel(c,Rect2(extent*Vector2(0.19,0.22),extent*Vector2(0.65,0.49)),INK,36)
  return
 if run.is_empty() or phase != "running": return
 for i in 2:
  var actor: Dictionary = run.actors[i]
  var origin := inset+Vector2(10,8+i*46)
  var color := GOLD if i==0 else BLUE
  var width := 158 if i==0 else 112
  panel(c,Rect2(origin-Vector2(3,3),Vector2(width+60,44 if i==0 else 36)),INK,10)
  var face := Rect2(origin,Vector2.ONE*(36 if i==0 else 30))
  c.draw_rect(face.grow(2),color)
  c.draw_texture_rect(portraits[actor.characterId],face,false)
  var title: String = actor.characterId.to_upper()+("   /   P1" if i==0 else ("   /   AI" if actor.hp>0 else "   /   KO"))
  c.draw_string(font,origin+Vector2(43,12),title,HORIZONTAL_ALIGNMENT_LEFT,-1,13,color)
  bar(c,Rect2(origin+Vector2(41,16),Vector2(width,9)),actor.hp/actor.maxHp,color)
  if i==0: bar(c,Rect2(origin+Vector2(41,29),Vector2(width,5)),actor.specialMeter/100.0,RED)
 for actor in run.actors:
  if actor.role != "liam" or actor.hp<=0: continue
  var start := Vector2(extent.x*0.49, inset.y+7)
  panel(c,Rect2(start, Vector2(extent.x*0.26,36)),INK)
  c.draw_string(font,start+Vector2(12,14),"LIAM   /   PHASE "+str(actor.phase),HORIZONTAL_ALIGNMENT_LEFT,-1,13,PAPER)
  bar(c,Rect2(start+Vector2(8,19),Vector2(extent.x*0.26-20,11)),actor.hp/actor.maxHp,RED)
 if c.labels.prompt.text!="":
  panel(c,c.labels.prompt.get_rect().grow(3),INK,6)
 for id in ["light","heavy","special","dodge"]:
  var rect: Rect2 = c.controls[id].get_rect()
  var radius := rect.size.x/2.0
  var center := rect.get_center()
  c.draw_circle(center+Vector2(0,3),radius+3,INK)
  if id in pressed: c.draw_circle(center,radius+5,PAPER)
  var player: Dictionary = run.actors[0]
  var ratio := 0.0
  if id=="dodge": ratio=clampf((player.dodgeReadyTick-run.tick)/54.0,0,1)
  if id=="special": ratio=player.specialMeter/100.0
  if ratio>0: c.draw_arc(center,radius+2,-PI/2,TAU*ratio-PI/2,36,BLUE if id=="dodge" else RED,4,true)

func icon(button: Button, id: String) -> void:
 var center := button.size*Vector2(0.5,0.34)
 var fill := PAPER if button.disabled else INK
 var path := PackedVector2Array()
 match id:
  "dodge":
   for x in [-6,2]:
    button.draw_polyline(PackedVector2Array([center+Vector2(x,-6),center+Vector2(x+6,0),center+Vector2(x,6)]),fill,3,true)
   return
  "heavy":
   path = PackedVector2Array([Vector2(-9,-7),Vector2(9,-7),Vector2(9,1),Vector2(2,1),Vector2(2,9),Vector2(-2,9),Vector2(-2,1),Vector2(-9,1)])
  "light":
   path = PackedVector2Array([Vector2(6,-11),Vector2(-9,2),Vector2(-1,2),Vector2(-6,12),Vector2(9,-3),Vector2(2,-3)])
  "special":
   for i in 10: path.append(Vector2.from_angle(i*PI/5-PI/2)*(10 if i%2==0 else 4))
 for i in path.size(): path[i]+=center
 button.draw_colored_polygon(path,fill)
