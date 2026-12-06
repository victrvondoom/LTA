extends Node3D
## [M01-FLOW]..[M18-WORLD] Master coordinator for LTA 1 (Westhaven).
## Coordinates Centerpiece LTA Loading Screen -> Main Menu -> Immediate Playable Westhaven,
## stealable/drivable vehicles, 1-star Police pursuit, 2-star Police Helicopter, and WASTED/Respawn.

enum GameState { LOADING, MENU, PLAYING, PAUSED, WASTED, RESPAWNING }

static var _quick_restart: bool = false

@export var civilian_scene: PackedScene = preload("res://scenes/npc/civilian.tscn")
@export var police_scene: PackedScene = preload("res://scenes/npc/police.tscn")
@export var traffic_car_scene: PackedScene = preload("res://scenes/world/traffic_car.tscn")

@onready var _world: Node3D = $Westhaven
@onready var _player: CharacterBody3D = $Player
@onready var _camera_pivot: Node3D = $Player/CameraPivot
@onready var _intro_cinematic: Node = $IntroCinematic
@onready var _wanted_system: Node = $WantedSystem
@onready var _witness_system: Node = $WitnessSystem
@onready var _audio_sfx: Node = $AudioSFX
@onready var _hud: CanvasLayer = $HUD
@onready var _pause_menu: CanvasLayer = $PauseMenu
@onready var _title_menu: CanvasLayer = $TitleMenu
@onready var _wasted_screen: CanvasLayer = $WastedScreen
@onready var _helicopter: Node3D = get_node_or_null("PoliceHelicopter")

var _game_state: GameState = GameState.LOADING
var _luxury_case: Node3D = null
var _driven_car: CharacterBody3D = null
var _civilians: Array[CharacterBody3D] = []
var _police: Array[CharacterBody3D] = []
var _traffic_cars: Array[CharacterBody3D] = []

var _sensitivity: float = 0.0028
var _master_vol: float = 0.80
var _music_vol: float = 0.65
var _sfx_vol: float = 0.85
var _show_controls: bool = true
var _diag_enabled: bool = false
var _respawn_grace_timer: float = 0.0
var _was_case_near: bool = false

const FLANK_OFFSETS: Array[Vector3] = [
	Vector3.ZERO,
	Vector3(-2.1, 0.0, -1.4),
	Vector3(2.1, 0.0, -1.4),
]

var _car_paints: Array[Material] = [
	preload("res://assets/materials/brick_red.tres"),
	preload("res://assets/materials/wall_blue.tres"),
	preload("res://assets/materials/wall_cream.tres"),
	preload("res://assets/materials/wall_sage.tres"),
	preload("res://assets/materials/sign_gold.tres"),
]


## [M00-PRESERVE] Initializes Westhaven actors, vehicles, audio hooks, and LTA Logo loading flow.
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_ensure_input_actions()
	_place_player_at_spawn()
	_spawn_civilians()
	_spawn_police()
	_spawn_traffic()
	_locate_luxury_case()
	_connect_systems()
	_apply_settings_everywhere()

	if _witness_system and _witness_system.has_method("setup"):
		_witness_system.setup(_wanted_system, _player, _civilians, _police)

	if _quick_restart:
		_quick_restart = false
		if _title_menu and _title_menu.has_method("hide_menu"):
			_title_menu.hide_menu()
		_enter_active_gameplay()
	else:
		_enter_boot_and_title()


func _process(delta: float) -> void:
	if _game_state == GameState.PLAYING:
		if _respawn_grace_timer > 0.0:
			_respawn_grace_timer = maxf(_respawn_grace_timer - delta, 0.0)

		if _driven_car and is_instance_valid(_driven_car):
			_player.global_position = _driven_car.global_position
			var spd: float = _driven_car.get_current_speed() if _driven_car.has_method("get_current_speed") else 0.0
			if _camera_pivot and _camera_pivot.has_method("follow_vehicle_heading"):
				_camera_pivot.follow_vehicle_heading(_driven_car.rotation.y, spd, delta)
			if _hud and _hud.has_method("update_speed"):
				_hud.update_speed(spd)
		else:
			_update_foot_prompts()

		if _audio_sfx and _audio_sfx.has_method("update_continuous_loops"):
			var drv_spd: float = _driven_car.get_current_speed() if (_driven_car and _driven_car.has_method("get_current_speed")) else 0.0
			var w_lv: int = _wanted_system.wanted_level if _wanted_system else 0
			var h_on: bool = _helicopter.is_active() if (_helicopter and _helicopter.has_method("is_active")) else false
			_audio_sfx.update_continuous_loops(delta, true, drv_spd, w_lv, h_on)

		if _diag_enabled and _hud and _hud.has_method("set_traffic_diagnostics"):
			var heli_lbl := "ACTIVE 2★" if (_helicopter and _helicopter.has_method("is_active") and _helicopter.is_active()) else "OFF"
			var lines: PackedStringArray = ["TRAFFIC DIAG [F9] | Total: %d | Heli: %s" % [_traffic_cars.size(), heli_lbl]]
			for c in _traffic_cars:
				if is_instance_valid(c) and c.has_method("get_diag_line"):
					lines.append(c.get_diag_line())
			_hud.set_traffic_diagnostics(true, "\n".join(lines))


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton or event is InputEventKey:
		if _audio_sfx and _audio_sfx.has_method("unlock_audio"):
			_audio_sfx.unlock_audio()
	if _game_state == GameState.PLAYING and event.is_action_pressed("debug_traffic_diag"):
		_diag_enabled = not _diag_enabled
		if _hud and _hud.has_method("set_traffic_diagnostics"):
			_hud.set_traffic_diagnostics(_diag_enabled, "")
		get_viewport().set_input_as_handled()


func _set_game_state(next_state: GameState) -> void:
	_game_state = next_state
	var is_playing := (next_state == GameState.PLAYING)
	var hud_visible := (next_state == GameState.PLAYING or next_state == GameState.PAUSED)

	if _player and _player.has_method("set_controls_enabled"):
		_player.set_controls_enabled(is_playing)
	if _camera_pivot and _camera_pivot.has_method("set_camera_enabled"):
		_camera_pivot.set_camera_enabled(is_playing)
	if _wanted_system and _wanted_system.has_method("set_gameplay_active"):
		_wanted_system.set_gameplay_active(is_playing)
	if _pause_menu and _pause_menu.has_method("set_pause_enabled"):
		_pause_menu.set_pause_enabled(is_playing or next_state == GameState.PAUSED)
	if _hud:
		_hud.visible = hud_visible
		if _hud.has_method("set_paused_state"):
			_hud.set_paused_state(next_state == GameState.PAUSED)


## [M03-LOADING] Displays centered LTA Logo & real warmup steps over quiet Downtown backdrop (no tour).
func _enter_boot_and_title() -> void:
	_set_game_state(GameState.LOADING)
	if _player and _player.has_method("set_waving"):
		_player.set_waving(true)
	if _intro_cinematic and _intro_cinematic.has_method("activate_title_backdrop"):
		_intro_cinematic.activate_title_backdrop()
	await _run_warmup_boot()
	if _game_state == GameState.LOADING:
		_set_game_state(GameState.MENU)
		if _title_menu and _title_menu.has_method("show_title_menu"):
			_title_menu.show_title_menu()


func _run_warmup_boot() -> void:
	var warmup_rig := _spawn_shader_warmup_rig()
	var steps := [
		[0.18, "Initializing LTA 1...", "Tip: Press E near any car in Westhaven to steal and drive!"],
		[0.42, "Loading world resources & materials...", "Tip: Ground police pursue at 1★; Helicopter joins at 2★!"],
		[0.68, "Initializing player, civilians & police...", "Tip: Move with WASD, Arrow Keys, or on-screen buttons."],
		[0.88, "Preparing vehicles & audio...", "Tip: Watch both ways on Main Street when walking!"],
		[1.00, "Ready!", "Welcome to Westhaven!"],
	]
	for idx in range(steps.size()):
		if _game_state != GameState.LOADING:
			break
		var entry: Array = steps[idx]
		if _title_menu and _title_menu.has_method("set_boot_progress"):
			_title_menu.set_boot_progress(float(entry[0]), String(entry[1]), String(entry[2]))
		for _f in range(10):
			if _game_state != GameState.LOADING:
				break
			await get_tree().process_frame
		if idx == 2 and is_instance_valid(warmup_rig):
			warmup_rig.queue_free()
	if is_instance_valid(warmup_rig):
		warmup_rig.queue_free()


func _spawn_shader_warmup_rig() -> Node3D:
	var cam := get_node_or_null("IntroCamera") as Camera3D
	if not cam:
		return null
	var rig := Node3D.new()
	rig.name = "MaterialWarmupRig"
	cam.add_child(rig)
	rig.position = Vector3(0.0, 0.0, -3.0)
	var quad := BoxMesh.new()
	quad.size = Vector3(0.04, 0.04, 0.04)
	var mat_paths := [
		"res://assets/materials/case_navy.tres",
		"res://assets/materials/case_gold.tres",
		"res://assets/materials/alert_amber.tres",
		"res://assets/materials/police_uniform.tres",
		"res://assets/materials/police_badge.tres",
		"res://assets/materials/player_jacket.tres",
	]
	for i in range(mat_paths.size()):
		var mi := MeshInstance3D.new()
		mi.mesh = quad
		mi.material_override = load(mat_paths[i]) as Material
		mi.position = Vector3((float(i) - 2.5) * 0.07, -1.8, 0.0)
		rig.add_child(mi)
	return rig


func _connect_systems() -> void:
	if _title_menu:
		if _title_menu.has_signal("start_game_requested"):
			_title_menu.start_game_requested.connect(_on_start_game_requested)
		if _title_menu.has_signal("settings_changed"):
			_title_menu.settings_changed.connect(_on_settings_changed)

	if _player and _player.has_signal("interact_pressed"):
		_player.interact_pressed.connect(_on_player_interact)

	if _camera_pivot and _camera_pivot.has_signal("focus_lost_pause_requested"):
		_camera_pivot.focus_lost_pause_requested.connect(_on_focus_lost_pause)

	if _luxury_case:
		if _luxury_case.has_signal("player_in_range_changed"):
			_luxury_case.player_in_range_changed.connect(_on_case_range_changed)
		if _luxury_case.has_signal("case_taken"):
			_luxury_case.case_taken.connect(_on_case_taken)
		if _luxury_case.has_signal("case_dropped"):
			_luxury_case.case_dropped.connect(_on_case_dropped)

	if _witness_system:
		if _witness_system.has_signal("witness_spotted_event"):
			_witness_system.witness_spotted_event.connect(_on_witness_spotted)
		if _witness_system.has_signal("escape_progress_changed") and _hud:
			_witness_system.escape_progress_changed.connect(_hud.update_escape_progress)
		if _witness_system.has_signal("escape_succeeded"):
			_witness_system.escape_succeeded.connect(_on_escape_succeeded)

	if _wanted_system and _wanted_system.has_signal("wanted_level_changed"):
		_wanted_system.wanted_level_changed.connect(_on_wanted_level_changed)

	if _hud:
		if _hud.has_signal("pause_button_pressed"):
			_hud.pause_button_pressed.connect(_on_hud_pause_pressed)
		if _hud.has_signal("virtual_move_changed") and _player and _player.has_method("set_virtual_move"):
			_hud.virtual_move_changed.connect(_player.set_virtual_move)
		if _hud.has_signal("virtual_run_changed") and _player and _player.has_method("set_virtual_run"):
			_hud.virtual_run_changed.connect(_player.set_virtual_run)
		if _hud.has_signal("virtual_jump_pressed") and _player and _player.has_method("trigger_virtual_jump"):
			_hud.virtual_jump_pressed.connect(_player.trigger_virtual_jump)
		if _hud.has_signal("virtual_interact_pressed"):
			_hud.virtual_interact_pressed.connect(_on_player_interact)
		if _hud.has_signal("virtual_drive_changed"):
			_hud.virtual_drive_changed.connect(_on_virtual_drive_changed)
		if _hud.has_signal("virtual_exit_car_pressed"):
			_hud.virtual_exit_car_pressed.connect(_exit_vehicle)

	if _pause_menu:
		if _pause_menu.has_signal("pause_state_changed"):
			_pause_menu.pause_state_changed.connect(_on_pause_state_changed)
		if _pause_menu.has_signal("return_to_title_requested"):
			_pause_menu.return_to_title_requested.connect(_on_return_to_title)
		if _pause_menu.has_signal("restart_requested"):
			_pause_menu.restart_requested.connect(_on_restart_requested)
		if _pause_menu.has_signal("settings_changed"):
			_pause_menu.settings_changed.connect(_on_settings_changed)

	if _wasted_screen and _wasted_screen.has_signal("respawn_requested"):
		_wasted_screen.respawn_requested.connect(_on_respawn_requested)


func _on_virtual_drive_changed(steer: float, accel: bool, brake: bool) -> void:
	if _driven_car and is_instance_valid(_driven_car) and _driven_car.has_method("set_virtual_drive_input"):
		_driven_car.set_virtual_drive_input(steer, accel, brake)


func _on_hud_pause_pressed() -> void:
	if not _pause_menu:
		return
	if _game_state == GameState.PAUSED and _pause_menu.has_method("resume_game"):
		_pause_menu.resume_game()
	elif _game_state == GameState.PLAYING and _pause_menu.has_method("pause_game"):
		_pause_menu.pause_game()


func _on_pause_state_changed(is_paused: bool) -> void:
	if _game_state == GameState.WASTED or _game_state == GameState.MENU or _game_state == GameState.LOADING:
		return
	_set_game_state(GameState.PAUSED if is_paused else GameState.PLAYING)


## [M05-MENU] Immediately begins playable Westhaven from Main Menu (no mandatory town-tour blocking).
func _on_start_game_requested() -> void:
	if _audio_sfx and _audio_sfx.has_method("unlock_audio"):
		_audio_sfx.unlock_audio()
		_audio_sfx.play_cue("ui_confirm")
	_reset_world_actors()
	if _intro_cinematic and _intro_cinematic.has_method("skip_intro"):
		_intro_cinematic.skip_intro()
	var intro_cam := get_node_or_null("IntroCamera") as Camera3D
	if intro_cam:
		intro_cam.current = false
	_enter_active_gameplay()


func _enter_active_gameplay(toast_msg: String = "Explore Westhaven — Approach a car and press [E] to drive!") -> void:
	if _player and _player.has_method("set_waving"):
		_player.set_waving(false)
	_set_game_state(GameState.PLAYING)
	if _hud:
		if _hud.has_method("set_driving_mode"):
			_hud.set_driving_mode(false)
		_hud.update_wanted_level(_wanted_system.wanted_level if _wanted_system else 0)
		_hud.show_toast(toast_msg, 4.0)


func _on_return_to_title() -> void:
	get_tree().paused = false
	if _wasted_screen and _wasted_screen.has_method("hide_wasted"):
		_wasted_screen.hide_wasted()
	_reset_world_actors()
	_set_game_state(GameState.MENU)
	if _player and _player.has_method("set_waving"):
		_player.set_waving(true)
	if _intro_cinematic and _intro_cinematic.has_method("activate_title_backdrop"):
		_intro_cinematic.activate_title_backdrop()
	if _title_menu and _title_menu.has_method("show_title_menu"):
		_title_menu.show_title_menu()


func _on_restart_requested() -> void:
	_quick_restart = true
	get_tree().reload_current_scene()


func _on_focus_lost_pause() -> void:
	if _game_state == GameState.PLAYING and _pause_menu and _pause_menu.has_method("pause_game"):
		_pause_menu.pause_game()


func _reset_world_actors() -> void:
	_driven_car = null
	_place_player_at_spawn()
	if _camera_pivot and _camera_pivot.has_method("reset_angles"):
		_camera_pivot.reset_angles()
	if _wanted_system and _wanted_system.has_method("clear_wanted_level"):
		_wanted_system.clear_wanted_level()
	if _helicopter and _helicopter.has_method("reset_inactive"):
		_helicopter.reset_inactive()
	if _witness_system and _witness_system.has_method("reset_state"):
		_witness_system.reset_state()
	if _luxury_case and _luxury_case.has_method("reset_to_pedestal"):
		_luxury_case.reset_to_pedestal()
	for cop in _police:
		if is_instance_valid(cop) and cop.has_method("reset_to_patrol_start"):
			cop.reset_to_patrol_start()
	for car in _traffic_cars:
		if is_instance_valid(car) and car.has_method("reset_to_start"):
			car.reset_to_start()
	if _hud and _hud.has_method("set_driving_mode"):
		_hud.set_driving_mode(false)


func _place_player_at_spawn() -> void:
	if not (_world and _player):
		return
	var spawn := _world.get_node_or_null("PlayerSpawn") as Marker3D
	var spawn_pos := spawn.global_position if spawn else Vector3(-24.0, 0.08, 22.0)
	if _player.has_method("reset_protagonist_state"):
		_player.reset_protagonist_state(spawn_pos)
	else:
		_player.global_position = spawn_pos


func _locate_luxury_case() -> void:
	if _world:
		_luxury_case = _world.get_node_or_null("Districts/IndustrialCorner/LuxuryCase") as Node3D


func _spawn_civilians() -> void:
	if not (_world and civilian_scene):
		return
	var routes_root := _world.get_node_or_null("Waypoints/CivilianRoutes")
	if not routes_root:
		return
	var npc_container := Node3D.new()
	npc_container.name = "CivilianNPCs"
	add_child(npc_container)

	for i in range(5):
		var profile := CivilianProfiles.get_profile(i)
		var route_name := String(profile.get("route_node", ""))
		var route_node := routes_root.get_node_or_null(route_name)
		if not route_node:
			continue
		var pts := _collect_waypoints(route_node)
		if pts.is_empty():
			continue
		var civ := civilian_scene.instantiate() as CharacterBody3D
		civ.name = "Civilian_%d" % (i + 1)
		npc_container.add_child(civ)
		civ.global_position = pts[0]
		if civ.has_method("apply_profile"):
			civ.apply_profile(profile, _player)
		if civ.has_method("set_waypoints"):
			civ.set_waypoints(pts)
		_civilians.append(civ)


func _spawn_police() -> void:
	if not (_world and police_scene):
		return
	var patrols_root := _world.get_node_or_null("Waypoints/PolicePatrols")
	if not patrols_root:
		return
	var police_container := Node3D.new()
	police_container.name = "PoliceNPCs"
	add_child(police_container)

	var idx := 0
	for route_node in patrols_root.get_children():
		var pts := _collect_waypoints(route_node)
		if pts.is_empty():
			continue
		var cop := police_scene.instantiate() as CharacterBody3D
		cop.name = "Police_%d" % (idx + 1)
		police_container.add_child(cop)
		cop.global_position = pts[0]
		if cop.has_method("set_waypoints"):
			cop.set_waypoints(pts)
		if cop.has_method("set_flank_offset"):
			cop.set_flank_offset(FLANK_OFFSETS[idx % FLANK_OFFSETS.size()])
		_police.append(cop)
		idx += 1


func _spawn_traffic() -> void:
	if not (_world and traffic_car_scene):
		return
	var loops_root := _world.get_node_or_null("Waypoints/TrafficLoops")
	if not loops_root:
		return
	var traffic_container := Node3D.new()
	traffic_container.name = "TrafficCars"
	add_child(traffic_container)

	var loop_names := ["Loop_Outer", "Loop_MainCenter"]
	var car_idx := 0
	for ln in loop_names:
		var loop_node := loops_root.get_node_or_null(ln)
		if not loop_node:
			continue
		var pts := _collect_waypoints(loop_node)
		if pts.size() < 2:
			continue
		for offset_idx in [0, 2]:
			var car := traffic_car_scene.instantiate() as CharacterBody3D
			car.name = "TrafficCar_%d" % (car_idx + 1)
			traffic_container.add_child(car)
			if car.has_method("setup_traffic"):
				car.setup_traffic(pts, offset_idx, _car_paints[car_idx % _car_paints.size()], _traffic_cars, _player)
			if car.has_signal("player_struck"):
				car.player_struck.connect(_on_player_hit_by_car)
			_traffic_cars.append(car)
			car_idx += 1

	# Curb-parked Downtown car beside Plaza
	var parked_car := traffic_car_scene.instantiate() as CharacterBody3D
	parked_car.name = "TrafficCar_%d" % (car_idx + 1)
	traffic_container.add_child(parked_car)
	if parked_car.has_method("setup_parked_car"):
		parked_car.setup_parked_car(Vector3(-14.0, 0.02, 5.0), PI * 0.5, _car_paints[car_idx % _car_paints.size()], _traffic_cars, _player)
	if parked_car.has_signal("player_struck"):
		parked_car.player_struck.connect(_on_player_hit_by_car)
	_traffic_cars.append(parked_car)


func _collect_waypoints(route_node: Node) -> Array[Vector3]:
	var pts: Array[Vector3] = []
	for child in route_node.get_children():
		if child is Node3D:
			pts.append((child as Node3D).global_position)
	return pts


func _find_nearest_enterable_car() -> CharacterBody3D:
	if not _player:
		return null
	var best: CharacterBody3D = null
	var best_d := 3.75
	for c in _traffic_cars:
		if not is_instance_valid(c) or c.get("occupied"):
			continue
		var d := Vector2(_player.global_position.x - c.global_position.x, _player.global_position.z - c.global_position.z).length()
		if d < best_d:
			best_d = d
			best = c
	return best


func _update_foot_prompts() -> void:
	if not _hud or not _hud.has_method("set_interaction_prompt"):
		return
	var near_car := _find_nearest_enterable_car()
	if near_car:
		_hud.set_interaction_prompt("PRESS E TO ENTER VEHICLE")
	elif _luxury_case and _luxury_case.get("_is_carried"):
		_hud.set_interaction_prompt("CARRYING PROTOTYPE CASE — [E] DROP")
	elif _was_case_near:
		_hud.set_interaction_prompt("PRESS [E] TO TAKE PROTOTYPE CASE")
	else:
		_hud.set_interaction_prompt("")


## [M13-CAR-ENTRY] & [M14-VEHICLE-THEFT] Seats protagonist in vehicle and escalates wanted status on theft.
func _enter_vehicle(car: CharacterBody3D) -> void:
	if not car or _driven_car:
		return
	_driven_car = car
	if car.has_method("enter_vehicle"):
		car.enter_vehicle(_player)
	if _player and _player.has_method("set_in_vehicle"):
		_player.set_in_vehicle(true)
	if _camera_pivot and _camera_pivot.has_method("set_driving_mode"):
		_camera_pivot.set_driving_mode(true)
	if _hud:
		if _hud.has_method("set_driving_mode"):
			_hud.set_driving_mode(true)
		_hud.set_interaction_prompt("DRIVING %s — [E] EXIT VEHICLE" % car.name)
	if _audio_sfx and _audio_sfx.has_method("play_cue"):
		_audio_sfx.play_cue("vehicle_entry")

	if not car.get("owned_by_player"):
		car.set("owned_by_player", true)
		var spotted := false
		for civ in _civilians:
			if is_instance_valid(civ) and civ.global_position.distance_to(car.global_position) <= 38.0:
				spotted = true
				if civ.has_method("try_witness_event"):
					civ.try_witness_event(car.global_position)
		for cop in _police:
			if is_instance_valid(cop) and cop.global_position.distance_to(car.global_position) <= 45.0:
				spotted = true
		if spotted and _wanted_system:
			if _wanted_system.wanted_level == 0:
				_wanted_system.set_wanted_level(1)
				if _hud:
					_hud.show_toast("Vehicle stolen! Police alerted (1★)", 3.5)
			elif _wanted_system.wanted_level == 1:
				_wanted_system.set_wanted_level(2)
				if _hud:
					_hud.show_toast("Police escalated pursuit! 2★ Helicopter inbound!", 4.0)


## [M13-CAR-ENTRY] Safely ejects protagonist next to vehicle and restores walking & third-person camera.
func _exit_vehicle() -> void:
	if not _driven_car or not is_instance_valid(_driven_car):
		return
	var exit_pos: Vector3 = _driven_car.exit_vehicle() if _driven_car.has_method("exit_vehicle") else _player.global_position
	var exit_yaw: float = _driven_car.rotation.y + PI * 0.5
	_driven_car = null
	if _player and _player.has_method("set_in_vehicle"):
		_player.set_in_vehicle(false, exit_pos, exit_yaw)
	if _camera_pivot and _camera_pivot.has_method("set_driving_mode"):
		_camera_pivot.set_driving_mode(false)
	if _hud and _hud.has_method("set_driving_mode"):
		_hud.set_driving_mode(false)
	if _audio_sfx and _audio_sfx.has_method("play_cue"):
		_audio_sfx.play_cue("vehicle_exit")


func _on_player_hit_by_car(_car: CharacterBody3D) -> void:
	if _game_state != GameState.PLAYING or _driven_car != null or _respawn_grace_timer > 0.0 or get_tree().paused:
		return
	_trigger_wasted("YOU WERE HIT BY TRAFFIC.")


## [M17-WASTED] Triggers WASTED overlay cleanly once per death event.
func _trigger_wasted(reason: String) -> void:
	if _driven_car and is_instance_valid(_driven_car):
		_driven_car.set("occupied", false)
		_driven_car = null
	_set_game_state(GameState.WASTED)
	if _audio_sfx and _audio_sfx.has_method("play_cue"):
		_audio_sfx.play_cue("wasted_sound")
	get_tree().paused = true
	if _wasted_screen and _wasted_screen.has_method("show_wasted"):
		_wasted_screen.show_wasted(reason)


## [M17-WASTED] Restores protagonist safely in Downtown Plaza without reloading assets.
func _on_respawn_requested() -> void:
	_set_game_state(GameState.RESPAWNING)
	get_tree().paused = false
	_respawn_grace_timer = 2.0
	_reset_world_actors()
	if _intro_cinematic and _intro_cinematic.has_method("play_respawn_fade"):
		_intro_cinematic.play_respawn_fade()
	_enter_active_gameplay("Respawned safely in Downtown Plaza. Watch for traffic!")


func _on_player_interact() -> void:
	if _game_state != GameState.PLAYING:
		return
	if _audio_sfx and _audio_sfx.has_method("unlock_audio"):
		_audio_sfx.unlock_audio()
	if _driven_car:
		_exit_vehicle()
		return
	var near_car := _find_nearest_enterable_car()
	if near_car:
		_enter_vehicle(near_car)
		return
	if not _luxury_case or not _player:
		return
	var socket: Node3D = _player.get_carry_socket() if _player.has_method("get_carry_socket") else null
	var return_pedestal := false
	if _witness_system and _witness_system.has_method("has_escaped_current") and _wanted_system:
		return_pedestal = _witness_system.has_escaped_current() and _wanted_system.wanted_level == 0
	if _luxury_case.has_method("handle_interact"):
		_luxury_case.handle_interact(_player, socket, return_pedestal)


func _on_case_range_changed(in_range: bool, _is_carried: bool) -> void:
	_was_case_near = in_range


func _on_case_taken(world_pos: Vector3) -> void:
	if _player and _player.has_method("set_carrying_case"):
		_player.set_carrying_case(true)
	if _audio_sfx and _audio_sfx.has_method("play_cue"):
		_audio_sfx.play_cue("case_take")
	if _hud:
		_hud.show_toast("Prototype Case taken! Avoid witnesses or steal a getaway car.", 3.5)
	if _witness_system and _witness_system.has_method("on_case_taken"):
		_witness_system.on_case_taken(world_pos)


func _on_case_dropped(_world_pos: Vector3, returned_to_pedestal: bool) -> void:
	if _player and _player.has_method("set_carrying_case"):
		_player.set_carrying_case(false)
	if _witness_system and _witness_system.has_method("on_case_dropped"):
		_witness_system.on_case_dropped(returned_to_pedestal)
	if _hud and returned_to_pedestal:
		_hud.show_toast("Prototype Case reset to Workshop yard.", 3.0)


func _on_witness_spotted(new_wanted: int) -> void:
	if _audio_sfx and _audio_sfx.has_method("play_cue"):
		_audio_sfx.play_cue("witness_alert")
	if _hud:
		_hud.show_toast("Witness alerted police! Wanted Level: %d Star%s" % [new_wanted, "s" if new_wanted > 1 else ""], 3.5)


func _on_escape_succeeded() -> void:
	if _audio_sfx and _audio_sfx.has_method("play_cue"):
		_audio_sfx.play_cue("escape_success")
	if _hud:
		_hud.show_toast("ESCAPED! Police & helicopter lost your trail.", 4.0)


## [M15-M16] Coordinates 0..5 star police & helicopter pursuit.
func _on_wanted_level_changed(new_level: int) -> void:
	if _hud and _hud.has_method("update_wanted_level"):
		_hud.update_wanted_level(new_level)

	if new_level <= 0:
		for cop in _police:
			if is_instance_valid(cop) and cop.has_method("set_responding"):
				cop.set_responding(false, null)
		if _helicopter and _helicopter.has_method("deactivate_pursuit"):
			_helicopter.deactivate_pursuit()
		return

	if new_level == 1:
		var closest := _find_closest_police()
		for cop in _police:
			if is_instance_valid(cop) and cop.has_method("set_responding"):
				cop.set_responding(cop == closest, _player if cop == closest else null)
		if _helicopter and _helicopter.has_method("deactivate_pursuit"):
			_helicopter.deactivate_pursuit()
		return

	for cop in _police:
		if is_instance_valid(cop) and cop.has_method("set_responding"):
			cop.set_responding(true, _player)
	if new_level >= 3 and _helicopter and _helicopter.has_method("activate_pursuit"):
		_helicopter.activate_pursuit(_player)
	elif new_level < 3 and _helicopter and _helicopter.has_method("deactivate_pursuit"):
		_helicopter.deactivate_pursuit()


func _find_closest_police() -> CharacterBody3D:
	if _police.is_empty() or not _player:
		return null
	var best_cop: CharacterBody3D = null
	var best_dist := INF
	for cop in _police:
		if not is_instance_valid(cop):
			continue
		var d := cop.global_position.distance_squared_to(_player.global_position)
		if d < best_dist:
			best_dist = d
			best_cop = cop
	return best_cop


func _on_settings_changed(sensitivity: float, master_vol: float, music_vol: float, sfx_vol: float, show_controls: bool) -> void:
	_sensitivity = sensitivity
	_master_vol = master_vol
	_music_vol = music_vol
	_sfx_vol = sfx_vol
	_show_controls = show_controls
	_apply_settings_everywhere()


func _apply_settings_everywhere() -> void:
	if _camera_pivot and _camera_pivot.has_method("set_sensitivity"):
		_camera_pivot.set_sensitivity(_sensitivity)
	if _audio_sfx and _audio_sfx.has_method("set_audio_mix"):
		_audio_sfx.set_audio_mix(_master_vol, _music_vol, _sfx_vol)
	if _hud and _hud.has_method("set_controls_hint_visible"):
		_hud.set_controls_hint_visible(_show_controls)
	if _title_menu and _title_menu.has_method("apply_external_settings"):
		_title_menu.apply_external_settings(_sensitivity, _master_vol, _music_vol, _sfx_vol, _show_controls)
	if _pause_menu and _pause_menu.has_method("apply_external_settings"):
		_pause_menu.apply_external_settings(_sensitivity, _master_vol, _music_vol, _sfx_vol, _show_controls)


func _ensure_input_actions() -> void:
	var bindings: Dictionary = {
		"move_forward": [KEY_W, KEY_UP],
		"move_backward": [KEY_S, KEY_DOWN],
		"move_left": [KEY_A, KEY_LEFT],
		"move_right": [KEY_D, KEY_RIGHT],
		"walk_slow": [KEY_CTRL],
		"run": [KEY_SHIFT],
		"jump": [KEY_SPACE],
		"interact": [KEY_E],
		"pause": [KEY_ESCAPE],
		"debug_wanted_1": [KEY_F6],
		"debug_wanted_2": [KEY_F7],
		"debug_wanted_clear": [KEY_F8],
		"debug_traffic_diag": [KEY_F9],
	}
	for action_name in bindings.keys():
		if not InputMap.has_action(action_name):
			InputMap.add_action(action_name)
		var keys_list: Array = bindings[action_name]
		for k in keys_list:
			var expected_key: Key = k
			var has_key := false
			for existing in InputMap.action_get_events(action_name):
				if existing is InputEventKey and ((existing as InputEventKey).physical_keycode == expected_key or (existing as InputEventKey).keycode == expected_key):
					has_key = true
					break
			if not has_key:
				var ev := InputEventKey.new()
				ev.physical_keycode = expected_key
				InputMap.action_add_event(action_name, ev)
