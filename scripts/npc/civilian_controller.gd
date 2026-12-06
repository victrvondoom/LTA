extends CharacterBody3D
## [M05-NPC] Silent living civilian controller for LTA 1.
## Implements an 8-state FSM with low-frequency player awareness, polite sidestepping, and non-verbal witness reactions.

signal witness_alert_triggered(civilian: CharacterBody3D)

enum State {
	IDLE,
	WALK_TO_WAYPOINT,
	WAIT_AT_LOCATION,
	NOTICE_PLAYER,
	LOOK_AT_PLAYER,
	STEP_ASIDE,
	ALERTED,
	RETURN_TO_ROUTINE,
}

const PERCEPTION_INTERVAL: float = 0.25

@export var walk_speed: float = 1.65
@export var turn_speed: float = 8.0
@export var waypoint_reach_dist: float = 0.85
@export var min_pause_time: float = 1.4
@export var max_pause_time: float = 3.2
@export var awareness_radius: float = 6.0
@export var personal_space_radius: float = 1.9
@export var witness_radius: float = 26.0
@export var shirt_material: Material

@onready var _visual: Node3D = get_node_or_null("Visual")
@onready var _torso: MeshInstance3D = get_node_or_null("Visual/Torso")
@onready var _left_arm_mesh: MeshInstance3D = get_node_or_null("Visual/LeftArmPivot/ArmMesh")
@onready var _right_arm_mesh: MeshInstance3D = get_node_or_null("Visual/RightArmPivot/ArmMesh")
@onready var _left_arm: Node3D = get_node_or_null("Visual/LeftArmPivot")
@onready var _right_arm: Node3D = get_node_or_null("Visual/RightArmPivot")
@onready var _left_leg: Node3D = get_node_or_null("Visual/LeftLegPivot")
@onready var _right_leg: Node3D = get_node_or_null("Visual/RightLegPivot")
@onready var _alert_marker: Node3D = get_node_or_null("AlertMarker")

var _profile_id: String = "civilian"
var _waypoints: Array[Vector3] = []
var _wp_index: int = 0
var _recovery_pos: Vector3 = Vector3.ZERO
var _state: State = State.IDLE
var _state_timer: float = 0.0
var _perception_timer: float = 0.1
var _reaction_cooldown: float = 0.0
var _witness_cooldown: float = 0.0
var _stuck_timer: float = 0.0
var _anim_time: float = 0.0
var _sidestep_dir: Vector3 = Vector3.ZERO
var _player_ref: Node3D = null
var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)


## [M05-NPC] Initializes physics slopes, shirt appearance, and starting routine state.
func _ready() -> void:
	floor_max_angle = deg_to_rad(46.0)
	floor_snap_length = 0.2
	_apply_shirt_material()
	if _alert_marker:
		_alert_marker.visible = false
	_state = State.IDLE if _waypoints.is_empty() else State.WALK_TO_WAYPOINT


## [M05-NPC] Applies a data-driven profile dictionary from CivilianProfiles.
func apply_profile(profile: Dictionary, player: Node3D) -> void:
	_player_ref = player
	if profile.is_empty():
		return
	_profile_id = String(profile.get("id", "civilian"))
	walk_speed = float(profile.get("walk_speed", 1.65))
	min_pause_time = float(profile.get("min_pause", 1.4))
	max_pause_time = float(profile.get("max_pause", 3.2))
	awareness_radius = float(profile.get("awareness_radius", 6.0))
	personal_space_radius = float(profile.get("personal_space", 1.9))
	witness_radius = float(profile.get("witness_radius", 26.0))
	_recovery_pos = profile.get("recovery_pos", global_position)
	var shirt_path := String(profile.get("shirt", ""))
	if shirt_path != "" and ResourceLoader.exists(shirt_path):
		set_shirt_material(load(shirt_path) as Material)


## [M05-NPC] Assigns the district waypoint route and enters walking state.
func set_waypoints(points: Array[Vector3]) -> void:
	_waypoints = points
	_wp_index = 0
	if _recovery_pos == Vector3.ZERO and not points.is_empty():
		_recovery_pos = points[0]
	_state = State.IDLE if _waypoints.is_empty() else State.WALK_TO_WAYPOINT


## [M05-NPC] Overrides shirt and sleeve material for civilian visual variety.
func set_shirt_material(mat: Material) -> void:
	shirt_material = mat
	if is_inside_tree():
		_apply_shirt_material()


## [M05-NPC] Checks if this civilian can witness an event at event_pos and enters ALERTED if valid.
func try_witness_event(event_pos: Vector3) -> bool:
	if _witness_cooldown > 0.0:
		return false
	var dist := global_position.distance_to(event_pos)
	if dist > witness_radius:
		return false
	if not _has_line_of_sight(event_pos + Vector3(0.0, 1.2, 0.0)):
		return false

	_witness_cooldown = 10.0
	_state = State.ALERTED
	_state_timer = 4.2
	_set_alert_marker(true)
	witness_alert_triggered.emit(self)
	return true


## [M05-NPC] Returns the current state enum for testing and inspection.
func get_current_state() -> State:
	return _state


## [M05-NPC] Returns this civilian's profile ID.
func get_profile_id() -> String:
	return _profile_id


func _apply_shirt_material() -> void:
	if not shirt_material:
		return
	if _torso:
		_torso.material_override = shirt_material
	if _left_arm_mesh:
		_left_arm_mesh.material_override = shirt_material
	if _right_arm_mesh:
		_right_arm_mesh.material_override = shirt_material


func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= _gravity * 1.8 * delta

	if _reaction_cooldown > 0.0:
		_reaction_cooldown = maxf(_reaction_cooldown - delta, 0.0)
	if _witness_cooldown > 0.0:
		_witness_cooldown = maxf(_witness_cooldown - delta, 0.0)

	_perception_timer -= delta
	if _perception_timer <= 0.0:
		_perception_timer = PERCEPTION_INTERVAL
		_evaluate_player_awareness()

	match _state:
		State.IDLE:
			_stop_horizontal(delta)
		State.WALK_TO_WAYPOINT, State.RETURN_TO_ROUTINE:
			_process_waypoint_walk(delta)
		State.WAIT_AT_LOCATION:
			_stop_horizontal(delta)
			_state_timer -= delta
			if _state_timer <= 0.0:
				_state = State.WALK_TO_WAYPOINT
				_stuck_timer = 0.0
		State.NOTICE_PLAYER:
			_stop_horizontal(delta)
			_face_player(delta)
			_state_timer -= delta
			if _state_timer <= 0.0:
				_state = State.LOOK_AT_PLAYER
				_state_timer = 1.1
		State.LOOK_AT_PLAYER:
			_stop_horizontal(delta)
			_face_player(delta)
			_state_timer -= delta
			if _state_timer <= 0.0:
				_state = State.RETURN_TO_ROUTINE
		State.STEP_ASIDE:
			velocity.x = move_toward(velocity.x, _sidestep_dir.x * (walk_speed * 0.9), 14.0 * delta)
			velocity.z = move_toward(velocity.z, _sidestep_dir.z * (walk_speed * 0.9), 14.0 * delta)
			_face_player(delta)
			_state_timer -= delta
			if _state_timer <= 0.0:
				_state = State.LOOK_AT_PLAYER
				_state_timer = 0.8
		State.ALERTED:
			_stop_horizontal(delta)
			_face_player(delta)
			_state_timer -= delta
			if _state_timer <= 0.0:
				_set_alert_marker(false)
				_state = State.RETURN_TO_ROUTINE

	move_and_slide()
	var horiz_speed := Vector2(velocity.x, velocity.z).length()
	_update_limbs(delta, horiz_speed)


func _evaluate_player_awareness() -> void:
	if not _player_ref or not is_instance_valid(_player_ref):
		return
	if _state == State.ALERTED or _state == State.STEP_ASIDE:
		return

	var to_player := Vector3(
		_player_ref.global_position.x - global_position.x,
		0.0,
		_player_ref.global_position.z - global_position.z
	)
	var dist := to_player.length()

	if dist <= personal_space_radius:
		if _reaction_cooldown <= 0.0:
			_reaction_cooldown = 4.5
			var away := -to_player.normalized() if dist > 0.05 else Vector3.RIGHT
			var perp := Vector3(-away.z, 0.0, away.x)
			_sidestep_dir = (away * 0.4 + perp * 0.9).normalized()
			_state = State.STEP_ASIDE
			_state_timer = 0.75
		return

	if dist <= awareness_radius and _reaction_cooldown <= 0.0 and _state == State.WALK_TO_WAYPOINT:
		if _is_in_forward_arc(to_player) and _has_line_of_sight(_player_ref.global_position + Vector3(0.0, 1.1, 0.0)):
			_reaction_cooldown = 9.0
			_state = State.NOTICE_PLAYER
			_state_timer = 0.45


func _process_waypoint_walk(delta: float) -> void:
	if _waypoints.is_empty():
		_state = State.IDLE
		_stop_horizontal(delta)
		return

	var target := _waypoints[_wp_index]
	var to_target := Vector3(target.x - global_position.x, 0.0, target.z - global_position.z)
	var dist := to_target.length()

	if dist <= waypoint_reach_dist:
		_wp_index = (_wp_index + 1) % _waypoints.size()
		_stuck_timer = 0.0
		if _state == State.RETURN_TO_ROUTINE:
			_state = State.WALK_TO_WAYPOINT
		elif _wp_index % 2 == 0:
			_state = State.WAIT_AT_LOCATION
			_state_timer = randf_range(min_pause_time, max_pause_time)
		return

	var dir := to_target / dist
	velocity.x = move_toward(velocity.x, dir.x * walk_speed, 12.0 * delta)
	velocity.z = move_toward(velocity.z, dir.z * walk_speed, 12.0 * delta)

	var horiz_speed := Vector2(velocity.x, velocity.z).length()
	if horiz_speed < 0.25:
		_stuck_timer += delta
		if _stuck_timer > 1.4:
			_wp_index = (_wp_index + 1) % _waypoints.size()
			_stuck_timer = 0.0
			_state = State.WAIT_AT_LOCATION
			_state_timer = 0.8
	else:
		_stuck_timer = 0.0
		if _visual:
			var target_yaw := atan2(dir.x, dir.z)
			_visual.rotation.y = lerp_angle(_visual.rotation.y, target_yaw, clampf(turn_speed * delta, 0.0, 1.0))


func _stop_horizontal(delta: float) -> void:
	velocity.x = move_toward(velocity.x, 0.0, 14.0 * delta)
	velocity.z = move_toward(velocity.z, 0.0, 14.0 * delta)


func _face_player(delta: float) -> void:
	if not _player_ref or not _visual:
		return
	var to_p := Vector3(_player_ref.global_position.x - global_position.x, 0.0, _player_ref.global_position.z - global_position.z)
	if to_p.length_squared() > 0.001:
		var yaw := atan2(to_p.x, to_p.z)
		_visual.rotation.y = lerp_angle(_visual.rotation.y, yaw, clampf(turn_speed * delta, 0.0, 1.0))


func _is_in_forward_arc(flat_to_target: Vector3) -> bool:
	if not _visual or flat_to_target.length_squared() < 0.001:
		return true
	var fwd := Vector3(sin(_visual.rotation.y), 0.0, cos(_visual.rotation.y))
	return fwd.dot(flat_to_target.normalized()) > -0.25


func _has_line_of_sight(target_world: Vector3) -> bool:
	if not is_inside_tree():
		return false
	var space := get_world_3d().direct_space_state
	var origin := global_position + Vector3(0.0, 1.35, 0.0)
	var query := PhysicsRayQueryParameters3D.create(origin, target_world, 1)
	var hit := space.intersect_ray(query)
	return hit.is_empty()


func _set_alert_marker(show_marker: bool) -> void:
	if _alert_marker:
		_alert_marker.visible = show_marker


func _update_limbs(delta: float, horiz_speed: float) -> void:
	if not (_left_arm and _right_arm and _left_leg and _right_leg):
		return
	if _state == State.ALERTED:
		var blend_alert := clampf(10.0 * delta, 0.0, 1.0)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, -1.05, blend_alert)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, -1.05, blend_alert)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, 0.0, blend_alert)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, 0.0, blend_alert)
		return

	if horiz_speed > 0.2:
		_anim_time += delta * 5.2
		var swing := sin(_anim_time) * 0.42
		var blend := clampf(14.0 * delta, 0.0, 1.0)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, swing, blend)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, -swing, blend)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, -swing * 0.65, blend)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, swing * 0.65, blend)
	else:
		var settle := clampf(10.0 * delta, 0.0, 1.0)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, 0.0, settle)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, 0.0, settle)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, 0.0, settle)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, 0.0, settle)
