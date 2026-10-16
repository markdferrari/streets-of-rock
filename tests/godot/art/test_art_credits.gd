extends GutTest
const Screen = preload("res://game/ui/session_screen.gd")
const Catalogue = preload("res://game/content/catalogue.gd")
const Session = preload("res://game/app/run_session.gd")
func test_credits_are_bundled_scrollable_and_preserve_paused_selection() -> void:
 var content := Catalogue.new()
 assert_true(content.load_catalogue())
 var session := Session.new(content)
 var screen := Screen.new()
 add_child_autofree(screen)
 var environment := {"width":667.0,"height":375.0,"safeInsets":{"left":0,"right":0,"top":0,"bottom":0},"portrait":false,"visible":true,"focused":true}
 var settings := {"musicVolume":0.7,"effectsVolume":0.8,"screenShake":false}
 screen.render(session,content,environment,settings,0,null)
 assert_true(screen.controls.has("artwork-credits"),"home must expose bundled credits")
 var before := session.selection.duplicate(true)
 screen.set("credits_open",true)
 screen.render(session,content,environment,settings,0,null)
 assert_true(screen.controls.has("close-credits"))
 var scrolls := screen.find_children("*","ScrollContainer",true,false)
 assert_eq(scrolls.size(),1,"long notices must scroll within safe bounds")
 assert_eq(session.selection,before)
 assert_true(str(screen.descriptors).contains("Artwork Credits"))

func test_portrait_home_explains_disabled_play() -> void:
 var content := Catalogue.new()
 assert_true(content.load_catalogue())
 var session := Session.new(content)
 var screen := Screen.new()
 add_child_autofree(screen)
 screen.render(session, content, {"width":390.0,"height":844.0,"safeInsets":{"left":0,"right":0,"top":0,"bottom":0},"portrait":true,"visible":true,"focused":true}, {"musicVolume":0.7,"effectsVolume":0.8,"screenShake":false}, 0, null)
 assert_true(screen.controls.play.disabled)
 assert_true(screen.labels.has("rotate-device"), "portrait launch must explain how to proceed")

func test_installation_instructions_wrap_within_phone_width() -> void:
 var content := Catalogue.new()
 assert_true(content.load_catalogue())
 var screen := Screen.new()
 add_child_autofree(screen)
 screen.pwa = {"guidance":"install-help", "help":"Open this game in Safari on iPhone or Chrome on Android. Use the browser menu to add it to your Home Screen where supported."}
 screen.render(Session.new(content), content, {"width":667.0,"height":375.0,"safeInsets":{"left":0,"right":0,"top":0,"bottom":0},"portrait":false,"visible":true,"focused":true}, {"musicVolume":0.7,"effectsVolume":0.8,"screenShake":false}, 0, null)
 assert_lte(screen.labels["install-text"].size.x, 627.0, "help must wrap rather than clip")
