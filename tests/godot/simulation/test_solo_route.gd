extends "res://tests/godot/support/rules.gd"
# A deterministic skilled route, independent of the recorded short replays.
# Exercise full health, pickups, normal damage, cooldowns and all encounters.
const Camera = preload("res://game/presentation/camera_math.gd")
const Arena = preload("res://game/simulation/arena.gd")
func test_each_fighter_can_clear_all_rooms_after_partner_ko() -> void:
 for fighter in content.roster:
  var run := State.create_run(1, {"fighterId":fighter,"partnerId":"crow" if fighter=="cow" else "cow"},content)
  var player: Dictionary = run.actors[0]
  var frame := {}
  var bodies: Dictionary = content.resources.bodyEnvelopes
  var envelopes := {"player":bodies[fighter],"partner":bodies[run.duo.partnerId]}
  run.actors[1].hp=0
  run.actors[1].active=false
  var def: Dictionary = content.definitions[fighter].player
  var last := -50
  while run.result==null and run.tick<18000:
   var dir := Vector2.RIGHT
   var best := INF
   var action := ""
   for enemy in run.actors:
    if enemy.team!="enemy" or enemy.hp<=0: continue
    var delta := Vector2(enemy.position.x-player.position.x,enemy.position.depth-player.position.depth)
    if delta.length()<best:
     best=delta.length()
     dir=delta
   if best < INF:
    if absf(dir.x)<=def.light[0].range+0.15 and absf(dir.y)<0.6:
     dir=Vector2.ZERO
     if run.tick-last>12 and not player.has("pendingAction"):
      action="special" if player.specialMeter>=100 else "light"
      last=run.tick
    else: dir=dir.normalized()
   var danger := false
   for enemy in run.actors:
    if enemy.hp<=0 or enemy.team!="enemy" or enemy.action.kind!="windup": continue
    var dist := Vector2(enemy.position.x-player.position.x,enemy.position.depth-player.position.depth)
    if enemy.action.endTick-run.tick<=5 and (enemy.action.moveId=="shockwave" or (absf(dist.y)<0.6 and absf(dist.x)<3.1)): danger=true
   for proj in run.projectiles:
    if proj.has("remainingTicks") and Vector2(proj.position.x-player.position.x,proj.position.depth-player.position.depth).length()<0.9: danger=true
   if danger and player.dodgeReadyTick<=run.tick:
    action="dodge"
    dir=Vector2.DOWN if player.position.depth<0 else Vector2.UP
   var arena := {}
   # Only the aimed projectile requires visible regions when playing solo.
   if fighter=="plates":
    frame = Camera.compute(run, {"width":844,"height":390}, envelopes, content, frame, 1.0/60.0)
    arena.playerVisibleRegions = Arena.build(run,frame,envelopes.player,"player",content).visibleRegions
   Step.step_run(run, input(action,{"x":dir.x,"depth":dir.y}), content, arena)
  assert_eq(run.areaIndex,3,fighter)
  assert_eq(run.result,"victory",fighter)
  assert_eq(run.actors[1].hp,0)
