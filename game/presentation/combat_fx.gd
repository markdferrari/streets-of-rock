extends Node2D
# Camera-projected ink strokes stay legible at phone scale.
const GOLD := Color("ffce35")
const CYAN := Color("53faff")
const PINK := Color("ff335e")
const INK := Color("150c25")
const PAPER := Color("fff8d7")
var envelopes: Dictionary
var camera: Camera3D
var actors: Array
var marks: Array = []
var now := 0.0
var reduced := false
var tick := 0
var recoil := {}

func update(run: Dictionary, events: Array, active_ms: float, reduce: bool) -> void:
 actors = run.actors
 now = active_ms
 reduced = reduce
 tick = run.tick
 for i in range(marks.size()-1,-1,-1):
  if now >= marks[i].end: marks.remove_at(i)
 for event in events:
  if event.type not in ["hit","partner-hit","special-damage","headrest-hit"]: continue
  var target: Dictionary = preload("res://game/simulation/run_state.gd").find_actor(run,event.get("targetId",-1))
  if target.is_empty(): continue
  var owner: Dictionary = preload("res://game/simulation/run_state.gd").find_actor(run,event.actorId)
  if owner.is_empty(): continue
  var strong: bool = owner.action.get("moveId","") in ["light3","heavy","special"] or event.type=="headrest-hit"
  var duration := 245 if strong else 155
  marks.append({"point":Vector3(target.position.x,1.12,target.position.depth),"end":now+duration,"duration":duration,"facing":owner.facing,"strong":strong,"hurt":target.team=="ally"})
  recoil[target.id] = {"start":now,"direction":owner.facing}
 for id in recoil.keys():
  if now-recoil[id].start>=155: recoil.erase(id)
 queue_redraw()

func reset() -> void:
 marks.clear()
 actors = []
 recoil.clear()

func anchor(actor: Dictionary, height: float) -> Vector2:
 return camera.unproject_position(Vector3(actor.position.x,height,actor.position.depth))

func burst(mark: Dictionary) -> void:
 var center := camera.unproject_position(mark.point)
 var remaining: float = (mark.end-now)/mark.duration
 var radius := (32.0 if mark.strong else 21.0)*(1.0 if reduced else sqrt(remaining))
 var color := PINK if mark.hurt else GOLD
 for scale_factor in [1.14,1.0,0.55]:
  var shape := PackedVector2Array()
  for i in 20:
   var ray := Vector2.from_angle(i*TAU/20.0)
   shape.append(center+ray*radius*scale_factor*(0.44 if i%2 else (1.35 if i%4 else 0.92)))
  draw_colored_polygon(shape,INK if scale_factor>1 else (color if scale_factor==1 else PAPER))
 if mark.strong:
  var at := center+Vector2(mark.facing*12-23,-30)
  draw_string_outline(ThemeDB.fallback_font,at,"BAM!",HORIZONTAL_ALIGNMENT_LEFT,-1,19,6,INK)
  draw_string(ThemeDB.fallback_font,at,"BAM!",HORIZONTAL_ALIGNMENT_LEFT,-1,19,PAPER)

func _draw() -> void:
 if not camera or not camera.is_inside_tree(): return
 for actor in actors:
  if actor.hp<=0: continue
  var foot := anchor(actor,0.0)
  var top: float = envelopes[actor.characterId].maxY if actor.team=="ally" else (3.35 if actor.role=="liam" else 2.5)
  var head := anchor(actor,top)-Vector2(0,6)
  var state: String = actor.action.kind
  if actor.team=="enemy":
   if state=="windup" and tick>=actor.get("stunnedUntilTick",0):
    draw_circle(head,10,INK)
    draw_circle(head,8,PINK)
    draw_line(head-Vector2(0,5),head+Vector2(0,1),PAPER,3)
    draw_circle(head+Vector2(0,4),1.6,PAPER)
   continue
  var hero: bool = actor.role=="player"
  var color := GOLD if hero else CYAN
  var points := PackedVector2Array([head+Vector2(-7,-4),head+Vector2(7,-4),head+Vector2(0,4)])
  if not hero: points.append(head+Vector2(-7,-4))
  draw_polyline(PackedVector2Array([points[0],points[1],points[2],points[0]]),INK,4,true)
  if hero: draw_colored_polygon(points,color)
  else: draw_polyline(points,color,2,true)
  draw_set_transform(foot,0,Vector2(1,0.47))
  draw_arc(Vector2.ZERO,20,0,PI,24,color,3,true)
  draw_set_transform(Vector2.ZERO)
  if not hero or reduced: continue
  var center := anchor(actor,1.1)
  if state=="active" and actor.action.get("moveId")!="special":
   var facing: int = actor.facing
   var angle := 0.0 if facing>0 else PI
   for r in [29,34]: draw_arc(center+Vector2(facing*8,0),r,angle-0.9,angle+0.65,14,PAPER if r==29 else GOLD,3,true)
  if state=="dodge":
   var dir := Vector2(actor.dodgeDirection.x,actor.dodgeDirection.depth*0.55).normalized()
   for i in 3:
    var trail := center-dir*(15+i*10)
    var ghost := Color(0.2,0.92,1.0,0.23-i*0.05)
    draw_circle(trail+Vector2(6*actor.facing,-21),9,ghost)
    draw_line(trail+Vector2(4*actor.facing,-12),trail-Vector2(4*actor.facing,-11),ghost,18,true)
    for side in [-1,1]:
     draw_line(trail+Vector2(0,10),trail+Vector2(13*side,28),ghost,7,true)
    draw_line(trail+dir.orthogonal()*(i-1)*12,trail+dir.orthogonal()*(i-1)*12-dir*26,CYAN,2,true)
 for mark in marks: burst(mark)
