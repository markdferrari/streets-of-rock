extends Control
signal action(id: String)
var arcade := preload("res://game/ui/arcade_hud.gd").new()
const Credits = preload("res://game/ui/art_credits.gd")
const Gesture = preload("res://game/platform/gesture_button.gd")
const Selection = preload("res://game/ui/selection_screen.gd")
const Hud = preload("res://game/ui/combat_hud.gd")
const GO_ARROW: Array[Vector2] = [Vector2(0, 0), Vector2(28, 0), Vector2(18, -10), Vector2(28, 0), Vector2(18, 10)]
var controls: Dictionary = {}
var labels: Dictionary = {}
var descriptors: Array = []
var control_bounds: Dictionary = {}
var render_key: String = ""
var state_key: String = ""
var modal: bool = false
var credits_open: bool = false
var pwa: Dictionary = {}
var focused_id: String = ""
func _ready() -> void: mouse_filter = Control.MOUSE_FILTER_IGNORE
func clear_ui() -> void:
 for child in get_children():
  child.hide()
  child.queue_free()
 controls.clear()
 labels.clear()
 descriptors.clear()
 control_bounds.clear()
func label(id: String, text: String, rect: Rect2, font_size: int = 18, color: Color = Color("f5e5c6")) -> void:
 var node := Label.new()
 if id in ["install-text", "pwa-guidance", "rotate-device"]: node.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
 node.text = text
 node.position = rect.position
 node.size = rect.size
 node.add_theme_font_size_override("font_size", font_size)
 node.add_theme_color_override("font_color", color)
 node.add_theme_color_override("font_outline_color", Color("100c22"))
 node.add_theme_constant_override("outline_size", 5 if id in ["brand","title","result","countdown"] else 2)
 if id in ["brand","title","result","countdown"]:
  var bold := FontVariation.new()
  bold.base_font = ThemeDB.fallback_font
  bold.variation_embolden = 1.2
  bold.variation_transform = Transform2D(Vector2(1,0),Vector2(-0.13,1),Vector2.ZERO)
  node.add_theme_font_override("font",bold)
 node.mouse_filter = Control.MOUSE_FILTER_IGNORE
 add_child(node)
 labels[id] = node
func button(id: String, text: String, rect: Rect2, disabled: bool = false, pressed: bool = false, image: Texture2D = null, physical: bool = true) -> void:
 var node := Gesture.new()
 node.text = text
 node.position = rect.position
 node.size = rect.size
 node.disabled = disabled
 node.add_theme_font_size_override("font_size", 12 if id in ["heavy", "dodge", "special"] else (13 if id == "light" else 17))
 node.add_theme_color_override("font_color", Color("f5e5c6"))
 var style := StyleBoxFlat.new()
 style.bg_color = Color("55394f") if pressed else Color("25212f")
 style.border_color = Color("f8bb54") if pressed or focused_id == id else Color("7c526c")
 style.set_border_width_all(2)
 style.set_corner_radius_all(3)
 style.shadow_color = Color("080619")
 style.shadow_size = 2
 style.shadow_offset = Vector2(0,4)
 if id == "play" or pressed:
  style.bg_color = Color("d91f56")
  style.border_color = Color("ffe6bd")
 if id.begins_with("character-"):
  node.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
  node.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
  node.alignment = HORIZONTAL_ALIGNMENT_CENTER
  node.add_theme_font_size_override("font_size", 15)
 if id in ["light", "heavy", "dodge", "special", "pause"]:
  style.bg_color = {"light": arcade.GOLD, "heavy": Color("ff8551"),"dodge":arcade.BLUE,"special":Color("ff6391"),"pause":arcade.PAPER}[id]
  if id != "pause":
   node.text = "\n"+text
   node.draw.connect(arcade.icon.bind(node,id))
   node.add_theme_font_size_override("font_size", 15 if id=="light" else 11)
   node.add_theme_color_override("font_disabled_color",Color("ded2e4"))
  style.border_color = Color("fff7e9")
  style.set_border_width_all(3)
  style.set_corner_radius_all(int(minf(rect.size.x, rect.size.y) / 2))
  node.add_theme_color_override("font_color", Color("24162d"))
 node.add_theme_stylebox_override("normal", style)
 var disabled_style: StyleBoxFlat = style.duplicate()
 disabled_style.bg_color = Color("534454")
 disabled_style.border_color = Color("88747f")
 node.add_theme_stylebox_override("disabled", disabled_style)
 if image != null:
  node.icon = image
  node.expand_icon = true
  node.add_theme_constant_override("icon_max_width", int(rect.size.x * 0.55))
 add_child(node)
 if OS.has_feature("web") and id in ["play", "enter-fullscreen", "install-app"]: physical = false
 if physical: node.pressed.connect(func() -> void: action.emit(id))
 controls[id] = node
 control_bounds[id] = {"x": rect.position.x, "y": rect.position.y, "width": rect.size.x, "height": rect.size.y}
 descriptors.append({"id": id, "role": "button", "name": text, "disabled": disabled, "pressed": pressed, "focused": focused_id == id, "focusOrder": descriptors.size(), "bounds": control_bounds[id]})
func focus_control(id: String) -> void:
 focused_id = id
 for key in controls:
  var style: StyleBoxFlat = controls[key].get_theme_stylebox("normal").duplicate()
  style.border_color = Color("f8bb54") if key == id else Color("7c526c")
  controls[key].add_theme_stylebox_override("normal", style)
func render(session: RefCounted, content: RefCounted, environment: Dictionary, settings: Dictionary, active_ms: float, prompt: Variant, readiness: Dictionary = {}) -> bool:
 arcade.phase = session.phase
 arcade.extent = Vector2(environment.width,environment.height)
 arcade.inset = Vector2(environment.safeInsets.left,environment.safeInsets.top)
 arcade.run = session.run
 if arcade.portraits.is_empty():
  for fighter in content.roster: arcade.portraits[fighter] = load("res://"+content.resources.portraits[fighter])
 var width: float = environment.width
 var height: float = environment.height
 if session.phase == "selecting" and not modal: focused_id = "character-" + str(session.selection.focusedId)
 var key: String = str([session.phase, session.selection, width, height, environment.safeInsets, modal, credits_open, pwa])
 var changed: bool = key != render_key
 var pending_gestures: Dictionary = {}
 if changed:
  # Cache/readiness updates can redraw an identical screen between pointer down
  # and pointer up. Keep that gesture only when its logical UI and bounds match.
  if key == state_key:
   for id in controls:
    var control: Button = controls[id]
    if not control.disabled and control.is_visible_in_tree() and not control.sources.is_empty():
     pending_gestures[id] = {"bounds":control.get_global_rect(),"sources":control.sources.duplicate(true)}
  clear_ui()
  render_key = key
  state_key = key
  if session.phase == "home":
   var left: float = float(environment.safeInsets.left) + 20.0
   var top: float = float(environment.safeInsets.top) + 20.0
   var usable: float = width - left - float(environment.safeInsets.right) - 20.0
   label("brand", "STREETS OF ROCK", Rect2(left, top, usable, 58), 37, Color("f8bb54"))
   button("play", "Play", Rect2(width * 0.35, height * 0.32, width * 0.3, 54), environment.get("portrait", false))
   button("settings", "Settings", Rect2(left, top + 62, 150, 44))
   button("artwork-credits", "Artwork Credits", Rect2(left, top + 112, 150, 44))
   if pwa.get("launchMode", "editor") != "editor" and pwa.get("installAvailability", "manual-help") != "installed":
    button("install-help", "Installation help", Rect2(width * 0.35, height * 0.32 + 66, width * 0.3, 44))
    if pwa.get("installAvailability") == "offer-available": button("install-app", "Install app", Rect2(width * 0.35, height * 0.32 + 116, width * 0.3, 44))
  elif session.phase == "selecting":
   label("brand", "STREETS OF ROCK", Rect2(20, 12, width - 40, 32), 22, Color("f8bb54"))
   label("title", Selection.title(session.selection), Rect2(20, 48, width - 40, 42), 26)
   if session.selection.step == "partner": label("role", "AI-controlled companion · Your Chieftain: " + content.definitions[session.selection.fighterId].displayName, Rect2(20, 92, width - 40, 32), 15)
   for index in range(content.roster.size()):
    var id: String = content.roster[index]
    var portrait: Texture2D = arcade.portraits[id]
    button("character-" + id, content.definitions[id].displayName, Selection.tile_bounds(index, width, height), session.selection.step == "partner" and id == session.selection.fighterId, id == session.selection.previewedId, portrait)
   var preview: Variant = session.selection.previewedId
   if preview != null:
    var stats := Selection.stats(content.definitions[preview])
    var text: String = content.definitions[preview].displayName + " · " + content.definitions[preview].fightingStyle + "\n"
    for stat in stats: text += stat + " " + str(snappedf(stats[stat], 0.1)) + "   "
    label("stats", text + "\nTap again or press Enter again to choose", Rect2(width * 0.55, height * 0.64, width * 0.44, 100), 14)
   else: label("stats", "Tap to Preview", Rect2(width * 0.61, height * 0.64, width * 0.35, 50), 18)
   button("artwork-credits", "Artwork Credits", Rect2(width - 280, height - 54, 160, 44))
   button("settings", "Settings", Rect2(width - 110, height - 54, 100, 44))
   if readiness.get("waitingUpdate", false): label("update-ready", "Update ready · Close all game windows and reopen", Rect2(18, height - 92, width*0.55, 34), 13, Color("f8bb54"))
   button("back", "Back", Rect2(20, height - 54, 90, 44))
  else:
   var bounds := Hud.bounds(width, height, environment.safeInsets)
   label("time", "", Rect2(width - 120, 58, 100, 30), 16)
   label("prompt", "", Rect2(width * 0.5 - 121, 50 + environment.safeInsets.top, 242, 24), 14)
   labels.prompt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
   label("go", "", Hud.go_bounds(width, height, environment.safeInsets, bounds.values()), 23, Color("f8bb54"))
   if session.phase == "running":
    button("pause", "Pause", bounds.pause)
    for id in ["light", "heavy", "dodge", "special"]: button(id, id.capitalize(), bounds[id], false, false, null, false)
   elif session.phase == "countdown":
    label("countdown", "", Rect2(width/2-50, height*0.29, 100, 100), 76, arcade.GOLD)
    labels.countdown.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
   elif session.phase == "preparing": label("loading", "Preparing your duo…", Rect2(width * 0.3, height * 0.4, width * 0.6, 60), 24)
   elif session.phase in ["victory", "defeat", "error", "paused"]:
    label("result", session.error if session.phase == "error" else session.phase.to_upper(), Rect2(width * 0.22, height * 0.28, width * 0.59, 64), 18 if session.phase=="error" else 36, arcade.GOLD)
    labels.result.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    labels.result.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    if session.phase == "paused":
     button("resume", "Resume", Rect2(width * 0.515 - 143, height * 0.53, 130, 50), environment.portrait or not environment.visible or not environment.focused)
     button("settings", "Settings", Rect2(width * 0.515 + 13, height * 0.53, 130, 50))
    else:
     button("retry", "Retry", Rect2(width * 0.515 - 143, height * 0.53, 130, 50))
     button("home", "Home", Rect2(width * 0.515 + 13, height * 0.53, 130, 50))
 if labels.has("time") and not session.run.is_empty():
  labels.time.position = Vector2(width - environment.safeInsets.right - 130,10+environment.safeInsets.top)
  labels.time.text = "%d:%02d" % [int(active_ms / 60000), int(active_ms / 1000) % 60]
  labels.prompt.text = "" if prompt == null or session.phase != "running" else {"movement": "Move with the joystick or WASD", "attack": "Light: tap to attack", "heavy": "Heavy: slower, powerful strike", "dodge": "Dodge up or down to evade", "special": "Special ready! Tap Special"}[prompt]
  var obstacles: Array = [Rect2(arcade.inset,Vector2(230,92))]
  for control in controls.values():
   if control.visible: obstacles.append(control.get_rect())
  for id in labels:
   if id != "go" and labels[id].visible and not labels[id].text.is_empty(): obstacles.append(labels[id].get_rect())
  var go_rect := Hud.go_bounds(width, height, environment.safeInsets, obstacles)
  labels.go.position = go_rect.position
  labels.go.size = go_rect.size
  labels.go.text = "GO" if go_rect.has_area() and Hud.go(session.run, session.phase, content.level.areas.size()) else ""
  labels.go.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
 if labels.has("countdown"): labels.countdown.text = str(session.countdown.number)
 if modal and changed:
  # Settings remain active while the run and its clocks are paused.
  for child in get_children():
   child.hide()
   if child is Button: child.disabled = true
  controls.clear()
  descriptors.clear()
  control_bounds.clear()
  descriptors.append({"id":"settings-dialog", "role":"dialog", "name":"Settings", "bounds":{"x":0.0,"y":0.0,"width":width,"height":height}})
  label("settingsTitle", "Settings", Rect2(width * 0.35, 18, width * 0.5, 42), 28)
  descriptors.append({"id":"settings-heading", "role":"heading", "name":"Settings", "focusOrder":-1, "bounds":{"x":width * 0.35,"y":18.0,"width":width * 0.5,"height":42.0}})
  for index in range(2):
   var id: String = ["music", "effects"][index]
   label(id, id.capitalize() + " volume", Rect2(width * 0.27, 76 + index * 74, 200, 40), 19)
   descriptors.append({"id":id + "-volume", "role":"slider", "name":id.capitalize() + " volume", "value":settings["musicVolume" if id == "music" else "effectsVolume"], "min":0.0,"max":1.0,"focusOrder":descriptors.size(),"bounds":{"x":width * 0.26,"y":76.0 + index * 74.0,"width":width * 0.25,"height":36.0}})
   button(id + "-down", "Lower " + id, Rect2(width * 0.55, 70 + index * 74, 110, 48))
   button(id + "-up", "Raise " + id, Rect2(width * 0.72, 70 + index * 74, 110, 48))
  button("shake", "Screen shake", Rect2(width * 0.3, 224, width * 0.4, 48), false, settings.screenShake)
  if readiness.get("diagnostics", false): button("download-diagnostics", "Download diagnostics", Rect2(width * 0.27, 276, width * 0.46, 42))
  var offline: String = str(readiness.get("offline", "checking")).capitalize()
  if not str(readiness.get("offlineError", "")).is_empty(): offline += ": " + str(readiness.offlineError)
  label("offline-status", offline, Rect2(width * 0.25, height - 112, width * 0.5, 30), 15)
  if readiness.get("offline", "checking") != "ready": button("retry-cache", "Retry offline check", Rect2(width * 0.29, height - 78, width * 0.42, 42))
  button("artwork-credits", "Artwork Credits", Rect2(width * 0.03, height - 58, 160, 48))
  button("close-settings", "Close settings", Rect2(width * 0.39, height - 58, 180, 48))
 if modal:
  if labels.has("music"): labels.music.text = "Music " + str(round(settings.musicVolume * 100)) + "%"
  if labels.has("effects"): labels.effects.text = "Effects " + str(round(settings.effectsVolume * 100)) + "%"
 if changed and not credits_open:
  var platform_mode: bool = pwa.get("launchMode", "editor") == "browser"
  if platform_mode and pwa.get("fullscreenSupported", false) and not pwa.get("fullscreenActive", false) and (session.phase in ["home", "paused"] or modal):
   button("enter-fullscreen", "Enter fullscreen", Rect2(width - 200 - float(environment.safeInsets.right), 12 + float(environment.safeInsets.top), 180, 44))
  var guidance: String = pwa.get("guidance", "")
  if guidance == "install-help":
   clear_ui()
   var help_left: float = 20 + float(environment.safeInsets.left)
   var help_width: float = width - help_left - 20 - float(environment.safeInsets.right)
   label("install-title", "Install Streets of Rock", Rect2(help_left, 20, help_width, 38), 24)
   label("install-text", pwa.get("help", ""), Rect2(help_left, 70, help_width, height - 145), 18)
   labels["install-text"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
   descriptors.append({"id":"install-instructions", "role":"heading", "name":pwa.get("help", ""), "bounds":{"x":help_left,"y":70.0,"width":help_width,"height":height-145}})
   button("close-install-help", "Close installation help", Rect2(help_left, height - 64 - float(environment.safeInsets.bottom), 240, 44))
  elif not guidance.is_empty() and session.phase in ["home", "selecting", "paused"] and not modal:
   label("pwa-guidance", guidance, Rect2(20 + float(environment.safeInsets.left), height - 100 - float(environment.safeInsets.bottom), width * 0.32 - float(environment.safeInsets.left), 40), 13)
   labels["pwa-guidance"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
   button("dismiss-pwa", "Dismiss message", Rect2(width * 0.34, height - 100 - float(environment.safeInsets.bottom), width * 0.18, 44))
 if credits_open and changed:
  for child in get_children():
   child.hide()
   if child is Button: child.disabled = true
  controls.clear()
  descriptors.clear()
  control_bounds.clear()
  var left: float = 18 + environment.safeInsets.left
  var top: float = 12 + environment.safeInsets.top
  var usable: float = width - left - 18 - environment.safeInsets.right
  label("credits-title", "Artwork Credits", Rect2(left,top,usable,36),26)
  var scroll := Credits.new()
  add_child(scroll)
  var text := scroll.build(Rect2(left,top+42,usable,height-top-110-environment.safeInsets.bottom))
  descriptors.append({"id":"credits-dialog","role":"dialog","name":"Artwork Credits","bounds":{"x":left,"y":top,"width":usable,"height":height-top}})
  descriptors.append({"id":"credits-text","role":"heading","name":text,"focusOrder":-1,"bounds":{"x":left,"y":top+42,"width":usable,"height":height-top-110}})
  button("close-credits","Back",Rect2(left,height-58-environment.safeInsets.bottom,120,48))
 if environment.get("portrait", false) and changed:
  label("rotate-device", "Rotate your device to landscape", Rect2(20 + float(environment.safeInsets.left), height * 0.7, width - 40 - float(environment.safeInsets.left) - float(environment.safeInsets.right), 70), 22)
  labels["rotate-device"].autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
  descriptors.append({"id":"rotate-prompt", "role":"heading", "name":"Rotate your device to landscape", "bounds":{"x":20.0,"y":height*0.7,"width":width-40,"height":70.0}})
 for id in pending_gestures:
  if controls.has(id) and not controls[id].disabled and controls[id].get_global_rect() == pending_gestures[id].bounds:
   controls[id].sources = pending_gestures[id].sources
 return changed
var joystick_visible: bool = false
var joystick_center: Vector2 = Vector2.ZERO
var joystick_knob: Vector2 = Vector2.ZERO
func _draw() -> void:
 arcade.draw(self)
 if labels.has("go") and labels.go.visible and labels.go.text == "GO":
  var origin: Vector2 = labels.go.position + Vector2(56, 24)
  for index in range(1, GO_ARROW.size()): draw_line(origin + GO_ARROW[index - 1], origin + GO_ARROW[index], Color("f8bb54"), 3, true)
 if not joystick_visible: return
 draw_circle(joystick_center, 62, Color(0.1, 0.08, 0.15, 0.65))
 draw_arc(joystick_center, 60, 0, TAU, 48, Color("f4c85b"), 4, true)
 for i in 4:
  var arrow := Vector2.from_angle(i*PI/2)
  var tip := joystick_center+arrow*52
  draw_colored_polygon(PackedVector2Array([tip,tip-arrow*9+arrow.orthogonal()*6,tip-arrow*9-arrow.orthogonal()*6]),arcade.PAPER)
 draw_circle(joystick_knob, 26, Color("f4c85b"))
 draw_arc(joystick_knob, 26, 0, TAU, 32, Color("fff7e9"), 3, true)
