extends "res://tests/godot/support/rules.gd"
func test_light_windows_hit_once_meter_and_combo_buffer() -> void:
 var run := fresh()
 run.actors.append(Actor.enemy(3, "grunt", {"x": 1.0, "depth": 0.0}, 0, content.tuning.enemyDefinitions.grunt))
 run.encounter.aliveEnemyIds = [3]
 Step.step_run(run, input("light"), content)
 assert_eq(run.actors[0].action.get("kind"), "windup")
 for tick in range(1, 5): Step.step_run(run, input(), content)
 assert_eq(run.actors[2].hp, 120.0)
 Step.step_run(run, input(), content)
 assert_eq(run.actors[2].hp, 108.0)
 assert_eq(run.actors[0].specialMeter, 10.0)
 for tick in range(6, 20): Step.step_run(run, input("light" if tick == 9 else ""), content)
 Step.step_run(run, input(), content)
 assert_eq(run.actors[0].action.get("moveId"), "light2")
func test_dodge_direction_protection_and_cooldown() -> void:
 var run := fresh()
 run.actors[0].position.x = 5.0
 Step.step_run(run, input("dodge", {"x": 0.0, "depth": -1.0}), content)
 assert_eq(run.actors[0].action.get("kind"), "dodge")
 assert_eq(run.actors[0].protectionUntilTick, 12)
 assert_eq(run.actors[0].position.x, 5.0)
 assert_almost_eq(run.actors[0].position.depth, -0.1, 1e-12)
 run.tick = 18
 Step.step_run(run, input("dodge"), content)
 assert_eq(run.actors[0].action.get("kind"), "idle")
 run.tick = 54
 Step.step_run(run, input("dodge"), content)
 assert_eq(run.actors[0].action.get("kind"), "dodge")
func test_depth_only_preserves_facing_diagonal_is_normalized_and_nonfinite_ignored() -> void:
 var run := fresh("crow")
 run.actors[0].facing = -1
 Step.step_run(run, input("", {"x": 0.0, "depth": 1.0}), content)
 assert_eq(run.actors[0].facing, -1)
 assert_almost_eq(run.actors[0].position.depth, 4.25 / 60.0, 1e-12)
 var before: Dictionary = run.actors[0].position.duplicate()
 Step.step_run(run, input("", {"x": NAN, "depth": 0.0}), content)
 assert_eq(run.actors[0].position, before)
func test_unavailable_preserves_single_buffer_and_source_cancel() -> void:
 var run := fresh()
 run.actors[0].action = Actor.action("recovery", 0, 5)
 Step.step_run(run, input("light"), content)
 Step.step_run(run, input("special"), content)
 assert_eq(run.actors[0].get("pendingAction", {}).get("kind"), "light")
 Step.step_run(run, {"move": {"x": 0.0, "depth": 0.0}, "canceledPointerIds": [9]}, content)
 assert_false(run.actors[0].has("pendingAction"))
func test_same_sample_priority_and_expiry_never_cancel_recovery() -> void:
 var run := fresh()
 run.actors[0].specialMeter = 100
 var sample := input("light")
 for kind in ["heavy", "dodge", "special"]: sample.requests.append({"kind": kind, "sourcePointerId": 2, "order": 0})
 Step.step_run(run, sample, content)
 assert_eq(run.actors[0].action.get("moveId"), "special")
 assert_eq(run.actors[0].specialMeter, 0)
 run.actors[0].action = Actor.action("recovery", 1, 30)
 Step.step_run(run, input("heavy"), content)
 for tick in range(2, 31): Step.step_run(run, input(), content)
 assert_eq(run.actors[0].action.kind, "idle")
 assert_false(run.actors[0].has("pendingAction"))
func test_turn_and_melee_assist() -> void:
 var run := fresh()
 var player: Dictionary = run.actors[0]
 player.position.x = 5.0
 run.actors.append(Actor.enemy(3, "grunt", {"x": 3.5, "depth": 0.7}, 0, content.tuning.enemyDefinitions.grunt))
 Step.step_run(run, input("light"), content)
 assert_eq(player.facing, -1)
 assert_lt(player.position.x, 5.0)
 player.action = Actor.action("idle", 1, 1)
 player.facing = -1
 Step.step_run(run, input("heavy", {"x":1.0,"depth":0.0}), content)
 assert_eq(player.facing, 1)
func test_recovery_steering_buffer_and_dodge_cancel() -> void:
 for move in ["light1", "heavy", "special"]:
  var run := fresh()
  var player: Dictionary = run.actors[0]
  player.action = Actor.action("recovery", 0, 18, move)
  Step.step_run(run, input("", {"x":1.0,"depth":0.0}), content)
  if move != "special": assert_gt(player.position.x, 0.0)
  Step.step_run(run, input("dodge"), content)
  assert_eq(player.action.kind, "recovery" if move == "special" else "dodge")
 var run := fresh()
 run.actors[0].action = Actor.action("recovery", 0, 14, "heavy")
 Step.step_run(run, input("light"), content)
 for i in 14: Step.step_run(run, input(), content)
 assert_eq(run.actors[0].action.kind, "windup")
func test_dodge_waits_for_contact_then_cancels_once_and_resets_combo() -> void:
 var run := fresh()
 var player: Dictionary = run.actors[0]
 Step.step_run(run, input("light"), content)
 Step.step_run(run, input("dodge"), content)
 assert_eq(player.action.kind,"windup")
 for i in 9: Step.step_run(run, input(),content)
 assert_eq(player.action.kind,"active")
 Step.step_run(run,input(),content)
 assert_eq(player.action.kind,"dodge")
 assert_eq(player.comboStep,0)
 assert_false(player.has("pendingAction"))
 assert_eq(run.attacks.size(),0)

func test_assist_never_reverses_directional_input_or_tracks_a_retreating_target() -> void:
 var run := fresh()
 var player: Dictionary = run.actors[0]
 player.position.x = 5.0
 var target := Actor.enemy(3,"grunt",{"x":3.5,"depth":0.0},0,content.tuning.enemyDefinitions.grunt)
 run.actors.append(target)
 Step.step_run(run,input("light",{"x":1.0,"depth":0.0}),content)
 assert_eq(player.facing,1)
 assert_eq(player.position.x,5.0)
 player.action=Actor.action("idle",1,1)
 Step.step_run(run,input("light"),content)
 target.position.x=0.0
 for i in 6: Step.step_run(run,input(),content)
 assert_gte(player.position.x,5.0-content.tuning.assistDistance)
 assert_eq(target.hp,target.maxHp)
