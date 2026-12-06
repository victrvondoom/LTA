extends Node
## [M03-INTRO] & [M39-LOADING] Handles the 8-stop Westhaven loading camera tour,
## Title backdrop framing, and 5-shot opening cinematic with instant skip.

signal intro_finished

const SHOT_DURATION: float = 3.6
const TOTAL_SHOTS: int = 5
const TOUR_TOTAL_SEC: float = 10.4

@export var intro_camera_path: NodePath
@export var overlay_path: NodePath

@onready var _camera: Camera3D = get_node_or_null(intro_camera_path)
@onready var _overlay: CanvasLayer = get_node_or_null(overlay_path)
@onready var _title_label: Label = _overlay.get_node_or_null("LetterboxBottom/ContentRow/TextBox/MainTitle") if _overlay else null
@onready var _sub_label: Label = _overlay.get_node_or_null("LetterboxBottom/ContentRow/TextBox/SubTitle") if _overlay else null
@onready var _skip_btn: Button = _overlay.get_node_or_null("LetterboxBottom/ContentRow/SkipButton") if _overlay else null
@onready var _fade_rect: ColorRect = _overlay.get_node_or_null("FadeOverlay") if _overlay else null

var _playing: bool = false
var _tour_active: bool = false
var _tour_time: float = 0.0
var _backdrop_active: bool = false
var _backdrop_time: float = 0.0
var _elapsed: float = 0.0
var _last_shot: int = -1
var _target_player_cam: Camera3D = null

var _tour_stops: Array[Dictionary] = [
	{"eye": Vector3(52.0, 46.0, 118.0), "look": Vector3(-8.0, 4.0, -8.0), "label": "WESTHAVEN TOUR · 1 / 8 · Westhaven Town Overview"},
	{"eye": Vector3(-64.0, 10.0, 5.0), "look": Vector3(28.0, 3.2, -2.0), "label": "WESTHAVEN TOUR · 2 / 8 · Downtown Main Street"},
	{"eye": Vector3(-128.0, 12.0, 34.0), "look": Vector3(-114.0, 3.0, -32.0), "label": "WESTHAVEN TOUR · 3 / 8 · Maplewood Neighborhood"},
	{"eye": Vector3(-68.0, 11.0, 134.0), "look": Vector3(-36.0, 2.2, 108.0), "label": "WESTHAVEN TOUR · 4 / 8 · Westhaven Park"},
	{"eye": Vector3(-14.0, 12.0, -64.0), "look": Vector3(-34.0, 4.0, -112.0), "label": "WESTHAVEN TOUR · 5 / 8 · Civic Center & Police Station"},
	{"eye": Vector3(102.0, 11.0, -32.0), "look": Vector3(126.0, 2.0, 14.0), "label": "WESTHAVEN TOUR · 6 / 8 · Riverside & Pedestrian Bridge"},
	{"eye": Vector3(16.0, 12.0, 74.0), "look": Vector3(46.0, 3.0, 104.0), "label": "WESTHAVEN TOUR · 7 / 8 · Industrial Corner"},
	{"eye": Vector3(-15.5, 4.6, 31.0), "look": Vector3(-22.2, 1.4, 20.6), "label": "WESTHAVEN TOUR · 8 / 8 · Downtown Plaza & Town Sign"},
]

var _shots: Array[Dictionary] = [
	{
		"from": Vector3(26.0, 44.0, 92.0),
		"to": Vector3(-10.0, 30.0, 56.0),
		"look_from": Vector3(0.0, 2.0, -18.0),
		"look_to": Vector3(0.0, 3.0, -10.0),
		"title": "LUXURY THEFT AUTO",
		"sub": "WESTHAVEN — THE TOWN THAT NOTICES YOU",
	},
	{
		"from": Vector3(-56.0, 8.0, 4.0),
		"to": Vector3(26.0, 7.5, -2.0),
		"look_from": Vector3(-16.0, 3.5, -14.0),
		"look_to": Vector3(36.0, 3.5, -14.0),
		"title": "DOWNTOWN WESTHAVEN",
		"sub": "Main Street storefronts, traffic and active sidewalks",
	},
	{
		"from": Vector3(-116.0, 14.0, 26.0),
		"to": Vector3(-48.0, 11.0, 96.0),
		"look_from": Vector3(-108.0, 2.5, -12.0),
		"look_to": Vector3(-41.0, 2.0, 113.0),
		"title": "MAPLEWOOD & WESTHAVEN PARK",
		"sub": "Quiet neighborhoods connected to public green spaces",
	},
	{
		"from": Vector3(96.0, 10.5, -26.0),
		"to": Vector3(114.0, 7.0, 18.0),
		"look_from": Vector3(126.0, 1.5, 0.0),
		"look_to": Vector3(126.0, 1.5, 24.0),
		"title": "RIVERSIDE CROSSING",
		"sub": "Walking trails and pedestrian bridges across the river",
	},
	{
		"from": Vector3(-17.0, 4.2, 29.0),
		"to": Vector3(-24.0, 2.75, 25.9),
		"look_from": Vector3(-24.0, 1.4, 21.0),
		"look_to": Vector3(-24.0, 1.45, 14.0),
		"title": "LTA 1 — WESTHAVEN",
		"sub": "Downtown Public Plaza",
	},
]


## [M03-INTRO] Connects Skip button and hides intro overlay cleanly.
func _ready() -> void:
	if _skip_btn:
		_skip_btn.pressed.connect(skip_intro)
	if _overlay:
		_overlay.visible = false
	set_process(false)


## [M39-LOADING] Starts the real 8-stop Westhaven loading camera tour across all districts.
func start_loading_tour() -> void:
	_playing = false
	_backdrop_active = false
	_tour_active = true
	_tour_time = 0.0
	if _overlay:
		_overlay.visible = false
	if _camera:
		_camera.current = true
		_camera.global_position = _tour_stops[0]["eye"]
		_camera.look_at(_tour_stops[0]["look"], Vector3.UP)
	set_process(true)


## [M39-LOADING] Returns the current tour landmark label for the Loading panel.
func get_tour_label() -> String:
	var seg_dur := TOUR_TOTAL_SEC / float(_tour_stops.size())
	var idx := mini(int(_tour_time / seg_dur), _tour_stops.size() - 1)
	return String(_tour_stops[idx]["label"])


## [M39-LOADING] Flashes a short fade transition (used for Respawn instead of replaying tour).
func play_respawn_fade() -> void:
	if not _fade_rect or not _overlay:
		return
	_overlay.visible = true
	_fade_rect.modulate.a = 0.9
	var tw := create_tween()
	tw.tween_property(_fade_rect, "modulate:a", 0.0, 0.45)
	tw.finished.connect(func():
		if not _playing:
			_overlay.visible = false
	)


## [M03-INTRO] Frames IntroCamera over Downtown Westhaven & Town Sign for the Title screen.
func activate_title_backdrop() -> void:
	_playing = false
	_tour_active = false
	_backdrop_active = true
	_backdrop_time = 0.0
	if _overlay:
		_overlay.visible = false
	if _camera:
		_camera.current = true
		_camera.global_position = Vector3(-14.0, 5.4, 32.0)
		_camera.look_at(Vector3(-22.5, 1.8, 0.0), Vector3.UP)
	set_process(true)


## [M03-INTRO] Begins the 5-shot opening introduction and blends into player_cam.
func start_intro(player_cam: Camera3D, player_pos: Vector3) -> void:
	_backdrop_active = false
	_tour_active = false
	_target_player_cam = player_cam
	if _target_player_cam:
		_shots[4]["to"] = _target_player_cam.global_position
		_shots[4]["look_from"] = player_pos + Vector3(0.0, 1.35, 0.0)
		_shots[4]["look_to"] = player_pos + Vector3(0.0, 1.35, -8.0)

	_elapsed = 0.0
	_last_shot = -1
	_playing = true

	if _camera:
		_camera.current = true
	if _overlay:
		_overlay.visible = true
	if _fade_rect:
		_fade_rect.modulate.a = 1.0
		var tw := create_tween()
		tw.tween_property(_fade_rect, "modulate:a", 0.0, 0.55)

	_apply_shot(0, 0.0)
	set_process(true)


## [M03-INTRO] Immediately skips or finishes the intro and restores gameplay camera control.
func skip_intro() -> void:
	if not _playing:
		return
	_finish_intro()


func _unhandled_input(event: InputEvent) -> void:
	if not _playing:
		return
	if event.is_action_pressed("jump") or event.is_action_pressed("pause") or event.is_action_pressed("ui_accept"):
		skip_intro()
		get_viewport().set_input_as_handled()


func _process(delta: float) -> void:
	if _tour_active and not _playing:
		_tour_time = minf(_tour_time + delta, TOUR_TOTAL_SEC)
		var seg_dur := TOUR_TOTAL_SEC / float(_tour_stops.size())
		var f_idx := clampf(_tour_time / seg_dur, 0.0, float(_tour_stops.size() - 1))
		var i0 := int(floor(f_idx))
		var i1 := mini(i0 + 1, _tour_stops.size() - 1)
		var e := smoothstep(0.0, 1.0, f_idx - float(i0))
		if _camera:
			var a := _tour_stops[i0]
			var b := _tour_stops[i1]
			_camera.global_position = (a["eye"] as Vector3).lerp(b["eye"] as Vector3, e)
			_camera.look_at((a["look"] as Vector3).lerp(b["look"] as Vector3, e), Vector3.UP)
		return

	if _backdrop_active and not _playing:
		_backdrop_time += delta
		if _camera:
			var sway := sin(_backdrop_time * 0.35) * 3.2
			_camera.global_position = Vector3(-14.0 + sway, 5.4 + sin(_backdrop_time * 0.25) * 0.35, 32.0)
			_camera.look_at(Vector3(-22.5, 1.8, 0.0), Vector3.UP)
		return

	if not _playing:
		return
	_elapsed += delta
	var total_duration := SHOT_DURATION * TOTAL_SHOTS
	if _elapsed >= total_duration:
		_finish_intro()
		return

	var shot_idx := mini(int(_elapsed / SHOT_DURATION), TOTAL_SHOTS - 1)
	var shot_t := clampf((_elapsed - float(shot_idx) * SHOT_DURATION) / SHOT_DURATION, 0.0, 1.0)
	_apply_shot(shot_idx, shot_t)


func _apply_shot(idx: int, t: float) -> void:
	var shot := _shots[idx]
	var eased := smoothstep(0.0, 1.0, t)
	if _camera:
		_camera.global_position = (shot["from"] as Vector3).lerp(shot["to"] as Vector3, eased)
		var look_target := (shot["look_from"] as Vector3).lerp(shot["look_to"] as Vector3, eased)
		_camera.look_at(look_target, Vector3.UP)

	if idx != _last_shot:
		_last_shot = idx
		if _title_label:
			_title_label.text = String(shot["title"])
		if _sub_label:
			_sub_label.text = String(shot["sub"])


func _finish_intro() -> void:
	_playing = false
	_tour_active = false
	_backdrop_active = false
	set_process(false)
	if _overlay:
		_overlay.visible = false
	if _camera:
		_camera.current = false
	if _target_player_cam:
		_target_player_cam.current = true
	intro_finished.emit()
