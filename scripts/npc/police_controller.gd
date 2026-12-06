extends CharacterBody3D
## [M07-POLICE] Basic police NPC controller for LTA 1.
## Supports IDLE, PATROL, ALERT, APPROACH_PLAYER, PURSUE_PLAYER, and RETURN_TO_PATROL without combat or dialogue.

enum State { IDLE, PATROL, ALERT, APPROACH_PLAYER, PURSUE_PLAYER, RETURN_TO_PATROL }

@export var patrol_speed: float = 1.85
@export var approach_speed: float = 3.8
@export var pursue_speed: float = 4.35
@export var turn_speed: float = 10.0
@export var stop_distance: float = 2.4
@export var waypoint_reach_dist: float = 0.9

@onready var _visual: Node3D = get_node_or_null("Visual")
@onready var _left_arm: Node3D = get_node_or_null("Visual/LeftArmPivot")
@onready var _right_arm: Node3D = get_node_or_null("Visual/RightArmPivot")
@onready var _left_leg: Node3D = get_node_or_null("Visual/LeftLegPivot")
@onready var _right_leg: Node3D = get_node_or_null("Visual/RightLegPivot")

var _waypoints: Array[Vector3] = []
var _wp_index: int = 0
var _state: State = State.IDLE
var _state_timer: float = 0.0
var _target_player: Node3D = null
var _flank_offset: Vector3 = Vector3.ZERO
var _stuck_timer: float = 0.0
var _detour_sign: float = 1.0
var _detour_timer: float = 0.0
var _anim_time: float = 0.0
var _gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)


## [M07-POLICE] Initializes floor detection and starting patrol state.
func _ready() -> void:
	floor_max_angle = deg_to_rad(46.0)
	floor_snap_length = 0.2
	_state = State.IDLE if _waypoints.is_empty() else State.PATROL


## [M07-POLICE] Assigns patrol waypoints for this officer.
func set_waypoints(points: Array[Vector3]) -> void:
	_waypoints = points
	_wp_index = 0
	if _state == State.IDLE or _state == State.PATROL:
		_state = State.IDLE if _waypoints.is_empty() else State.PATROL


## [M07-POLICE] Sets a radial approach offset so multiple responding officers do not stack on one point.
func set_flank_offset(offset: Vector3) -> void:
	_flank_offset = offset


## [M07-POLICE] Dispatches this officer toward the player or returns them cleanly to patrol.
func set_responding(active: bool, player: Node3D) -> void:
	if active and player:
		_target_player = player
		if _state != State.APPROACH_PLAYER and _state != State.PURSUE_PLAYER and _state != State.ALERT:
			_state = State.ALERT
			_state_timer = 0.45
			_stuck_timer = 0.0
			_detour_timer = 0.0
	else:
		_target_player = null
		if _state == State.ALERT or _state == State.APPROACH_PLAYER or _state == State.PURSUE_PLAYER:
			if _waypoints.is_empty():
				_state = State.IDLE
			else:
				_wp_index = _find_nearest_waypoint_index()
				_state = State.RETURN_TO_PATROL
				_stuck_timer = 0.0
				_detour_timer = 0.0


## [M07-POLICE] Resets this officer back to WP_0 in PATROL state (used on Title Menu return).
func reset_to_patrol_start() -> void:
	_target_player = null
	_stuck_timer = 0.0
	_detour_timer = 0.0
	if not _waypoints.is_empty():
		_wp_index = 0
		global_position = _waypoints[0]
		_state = State.PATROL
	else:
		_state = State.IDLE


## [M07-POLICE] Performs a single World-layer raycast to check unobstructed sight to the player.
func has_line_of_sight_to_player(player: Node3D) -> bool:
	if not is_inside_tree() or not player:
		return false
	var space := get_world_3d().direct_space_state
	var origin := global_position + Vector3(0.0, 1.4, 0.0)
	var target := player.global_position + Vector3(0.0, 1.2, 0.0)
	var hit := space.intersect_ray(PhysicsRayQueryParameters3D.create(origin, target, 1))
	return hit.is_empty()


## [M07-POLICE] Returns the officer's current state enum.
func get_current_state() -> State:
	return _state


func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= _gravity * 1.8 * delta

	match _state:
		State.IDLE:
			_stop_horizontal(delta)
			if not _waypoints.is_empty():
				_state_timer -= delta
				if _state_timer <= 0.0:
					_state = State.PATROL
		State.PATROL:
			_process_waypoint_move(delta, patrol_speed, true)
		State.ALERT:
			_stop_horizontal(delta)
			if _target_player:
				_face_point(_target_player.global_position, delta)
			_state_timer -= delta
			if _state_timer <= 0.0:
				_state = State.APPROACH_PLAYER
		State.APPROACH_PLAYER:
			_process_pursuit(delta, approach_speed)
			if _target_player and global_position.distance_to(_target_player.global_position) < 28.0:
				_state = State.PURSUE_PLAYER
		State.PURSUE_PLAYER:
			_process_pursuit(delta, pursue_speed)
		State.RETURN_TO_PATROL:
			_process_waypoint_move(delta, patrol_speed * 1.2, false)

	move_and_slide()
	var horiz_speed := Vector2(velocity.x, velocity.z).length()
	_update_limbs(delta, horiz_speed)


func _stop_horizontal(delta: float) -> void:
	velocity.x = move_toward(velocity.x, 0.0, 14.0 * delta)
	velocity.z = move_toward(velocity.z, 0.0, 14.0 * delta)


func _process_waypoint_move(delta: float, speed: float, pause_at_corners: bool) -> void:
	if _waypoints.is_empty():
		_state = State.IDLE
		_stop_horizontal(delta)
		return

	var target := _waypoints[_wp_index]
	var to_target := Vector3(target.x - global_position.x, 0.0, target.z - global_position.z)
	var dist := to_target.length()
	if dist <= waypoint_reach_dist:
		if _state == State.RETURN_TO_PATROL:
			_state = State.PATROL
		_wp_index = (_wp_index + 1) % _waypoints.size()
		_stuck_timer = 0.0
		if pause_at_corners and _wp_index % 2 == 0:
			_state = State.IDLE
			_state_timer = 1.2
		return

	var dir := to_target / dist
	if _state == State.RETURN_TO_PATROL and _detour_timer > 0.0:
		_detour_timer -= delta
		var tangent := Vector3(-dir.z, 0.0, dir.x) * _detour_sign
		dir = (dir * 0.4 + tangent * 0.85).normalized()

	velocity.x = move_toward(velocity.x, dir.x * speed, 12.0 * delta)
	velocity.z = move_toward(velocity.z, dir.z * speed, 12.0 * delta)
	_face_direction(dir, delta)

	if Vector2(velocity.x, velocity.z).length() < 0.25:
		_stuck_timer += delta
		if _stuck_timer > 1.0:
			if _state == State.RETURN_TO_PATROL:
				_detour_sign *= -1.0
				_detour_timer = 0.85
			else:
				_wp_index = (_wp_index + 1) % _waypoints.size()
			_stuck_timer = 0.0
	else:
		_stuck_timer = 0.0


func _process_pursuit(delta: float, move_speed: float) -> void:
	if not _target_player or not is_instance_valid(_target_player):
		set_responding(false, null)
		return

	var direct_dist := Vector2(
		_target_player.global_position.x - global_position.x,
		_target_player.global_position.z - global_position.z
	).length()
	if direct_dist <= stop_distance:
		_stop_horizontal(delta)
		_face_point(_target_player.global_position, delta)
		_stuck_timer = 0.0
		return

	var goal := _target_player.global_position + (_flank_offset if direct_dist > 3.6 else Vector3.ZERO)
	var to_goal := Vector3(goal.x - global_position.x, 0.0, goal.z - global_position.z)
	var dist := to_goal.length()
	if dist < 0.2:
		_stop_horizontal(delta)
		_face_point(_target_player.global_position, delta)
		return

	var dir := to_goal / dist
	if _detour_timer > 0.0:
		_detour_timer -= delta
		var tangent := Vector3(-dir.z, 0.0, dir.x) * _detour_sign
		dir = (dir * 0.35 + tangent * 0.9).normalized()

	velocity.x = move_toward(velocity.x, dir.x * move_speed, 14.0 * delta)
	velocity.z = move_toward(velocity.z, dir.z * move_speed, 14.0 * delta)
	_face_direction(dir, delta)

	if Vector2(velocity.x, velocity.z).length() < 0.45:
		_stuck_timer += delta
		if _stuck_timer > 0.55:
			_stuck_timer = 0.0
			_detour_sign *= -1.0
			_detour_timer = 0.85
	else:
		_stuck_timer = 0.0


func _find_nearest_waypoint_index() -> int:
	if _waypoints.is_empty():
		return 0
	var best_idx := 0
	var best_dist_sq := INF
	for i in range(_waypoints.size()):
		var d_sq := global_position.distance_squared_to(_waypoints[i])
		if d_sq < best_dist_sq:
			best_dist_sq = d_sq
			best_idx = i
	return best_idx


func _face_point(point: Vector3, delta: float) -> void:
	var dir := Vector3(point.x - global_position.x, 0.0, point.z - global_position.z)
	if dir.length_squared() > 0.001:
		_face_direction(dir.normalized(), delta)


func _face_direction(dir: Vector3, delta: float) -> void:
	if _visual:
		var target_yaw := atan2(dir.x, dir.z)
		_visual.rotation.y = lerp_angle(_visual.rotation.y, target_yaw, clampf(turn_speed * delta, 0.0, 1.0))


func _update_limbs(delta: float, horiz_speed: float) -> void:
	if not (_left_arm and _right_arm and _left_leg and _right_leg):
		return
	if horiz_speed > 0.2:
		var freq := clampf(horiz_speed * 2.4, 4.5, 10.5)
		var amp := clampf(horiz_speed / pursue_speed, 0.3, 0.65)
		_anim_time += delta * freq
		var swing := sin(_anim_time) * amp
		var blend := clampf(14.0 * delta, 0.0, 1.0)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, swing, blend)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, -swing, blend)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, -swing * 0.7, blend)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, swing * 0.7, blend)
	else:
		var settle := clampf(10.0 * delta, 0.0, 1.0)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, 0.0, settle)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, 0.0, settle)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, 0.0, settle)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, 0.0, settle)
