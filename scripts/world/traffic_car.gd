extends CharacterBody3D
## [M12-TRAFFIC], [M13-CAR-ENTRY], [M14-VEHICLE-THEFT] Low-poly drivable/stealable traffic vehicle.
## Cruises closed Westhaven routes under AI control or switches cleanly to player driving input.

signal player_struck(car: CharacterBody3D)

@export var cruise_speed: float = 8.2
@export var max_drive_speed: float = 17.5
@export var max_reverse_speed: float = 6.8
@export var turn_speed: float = 6.5
@export var impact_speed_threshold: float = 4.2
@export var waypoint_reach_dist: float = 1.6
@export var body_material: Material

@onready var _body_mesh: MeshInstance3D = get_node_or_null("Visual/BodyMesh")
@onready var _cabin_mesh: MeshInstance3D = get_node_or_null("Visual/CabinMesh")
@onready var _hit_area: Area3D = get_node_or_null("HitArea")

var occupied: bool = false
var owned_by_player: bool = false
var ai_active: bool = true

var _is_parked: bool = false
var _home_pos: Vector3 = Vector3.ZERO
var _home_yaw: float = 0.0
var _waypoints: Array[Vector3] = []
var _wp_index: int = 0
var _start_index: int = 0
var _current_speed: float = 0.0
var _other_cars: Array[CharacterBody3D] = []
var _player_ref: Node3D = null

var _v_steer: float = 0.0
var _v_accel: bool = false
var _v_brake: bool = false


func _ready() -> void:
	_apply_body_material()
	if _hit_area:
		_hit_area.body_entered.connect(_on_hit_area_body_entered)


## [M12-TRAFFIC] Configures closed-loop AI route, starting offset, paint, peers, and player reference.
func setup_traffic(points: Array[Vector3], start_idx: int, paint_mat: Material, peers: Array[CharacterBody3D], player: Node3D) -> void:
	_is_parked = false
	ai_active = true
	occupied = false
	owned_by_player = false
	_waypoints = points
	_start_index = posmod(start_idx, maxi(points.size(), 1))
	_wp_index = (_start_index + 1) % maxi(points.size(), 1)
	_other_cars = peers
	_player_ref = player
	if not points.is_empty():
		global_position = points[_start_index]
		var next_pt := points[_wp_index]
		var dir := Vector3(next_pt.x - global_position.x, 0.0, next_pt.z - global_position.z)
		if dir.length_squared() > 0.01:
			rotation.y = atan2(dir.x, dir.z)
	if paint_mat:
		body_material = paint_mat
		if is_inside_tree():
			_apply_body_material()


## [M12-TRAFFIC] Configures a stationary curb-parked vehicle ready for player theft/driving.
func setup_parked_car(pos: Vector3, yaw: float, paint_mat: Material, peers: Array[CharacterBody3D], player: Node3D) -> void:
	_is_parked = true
	ai_active = false
	occupied = false
	owned_by_player = false
	_home_pos = pos
	_home_yaw = yaw
	_other_cars = peers
	_player_ref = player
	global_position = pos
	rotation.y = yaw
	_current_speed = 0.0
	if paint_mat:
		body_material = paint_mat
		if is_inside_tree():
			_apply_body_material()


## [M13-CAR-ENTRY] Transfers vehicle control to the player and halts autonomous route navigation.
func enter_vehicle(player: Node3D) -> void:
	occupied = true
	ai_active = false
	_player_ref = player
	if _current_speed > 4.0:
		_current_speed = 2.0


## [M13-CAR-ENTRY] Leaves vehicle safely parked and computes an unobstructed side exit position.
func exit_vehicle() -> Vector3:
	occupied = false
	ai_active = false
	_current_speed = 0.0
	_v_steer = 0.0
	_v_accel = false
	_v_brake = false
	var candidates := [
		Vector3(-2.2, 0.0, 0.0),
		Vector3(2.2, 0.0, 0.0),
		Vector3(0.0, 0.0, -3.4),
		Vector3(0.0, 0.0, 3.4),
	]
	var basis_y := Basis(Vector3.UP, rotation.y)
	for off in candidates:
		var cand: Vector3 = global_position + basis_y * off
		cand.y = 0.08
		if absf(cand.x) < 192.0 and absf(cand.z) < 192.0 and not _is_point_blocked(cand):
			return cand
	return global_position + basis_y * Vector3(-2.2, 0.08, 0.0)


## [M14-VEHICLE-THEFT] Receives adaptive on-screen steering/throttle/brake inputs while driven.
func set_virtual_drive_input(steer: float, accel: bool, brake: bool) -> void:
	_v_steer = clampf(steer, -1.0, 1.0)
	_v_accel = accel
	_v_brake = brake


## [M17-WASTED] Restores vehicle to original road route or Downtown curb on Respawn/Reset.
func reset_to_start() -> void:
	occupied = false
	owned_by_player = false
	_current_speed = 0.0
	_v_steer = 0.0
	_v_accel = false
	_v_brake = false
	if _is_parked:
		ai_active = false
		global_position = _home_pos
		rotation.y = _home_yaw
		return
	ai_active = true
	if _waypoints.is_empty():
		return
	_wp_index = (_start_index + 1) % _waypoints.size()
	global_position = _waypoints[_start_index]
	var next_pt := _waypoints[_wp_index]
	var dir := Vector3(next_pt.x - global_position.x, 0.0, next_pt.z - global_position.z)
	if dir.length_squared() > 0.01:
		rotation.y = atan2(dir.x, dir.z)


func get_current_speed() -> float:
	return _current_speed


func get_diag_line() -> String:
	var mode_str := "DRIVEN" if occupied else ("CRUISE" if ai_active else "PARKED")
	return "%s | WP%d | (%.1f, %.1f) | %.1fm/s %s" % [name, _wp_index, global_position.x, global_position.z, _current_speed, mode_str]


func _is_point_blocked(pos: Vector3) -> bool:
	if not is_inside_tree():
		return false
	var space := get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(pos + Vector3(0.0, 1.5, 0.0), pos + Vector3(0.0, 0.4, 0.0), 1)
	return not space.intersect_ray(q).is_empty()


func _apply_body_material() -> void:
	if not body_material:
		return
	if _body_mesh:
		_body_mesh.material_override = body_material
	if _cabin_mesh:
		_cabin_mesh.material_override = body_material


func _physics_process(delta: float) -> void:
	if occupied:
		_process_player_driving(delta)
		return
	if not ai_active or _waypoints.is_empty():
		velocity = Vector3.ZERO
		return
	_process_ai_route(delta)


func _process_player_driving(delta: float) -> void:
	var accel_in := Input.is_action_pressed("move_forward") or _v_accel
	var brake_in := Input.is_action_pressed("move_backward") or _v_brake
	var steer_in := clampf(
		(Input.get_action_strength("move_right") - Input.get_action_strength("move_left")) + _v_steer,
		-1.0,
		1.0
	)
	var handbrake := Input.is_action_pressed("jump")

	if handbrake:
		_current_speed = move_toward(_current_speed, 0.0, 30.0 * delta)
	elif accel_in:
		_current_speed = move_toward(_current_speed, max_drive_speed, (30.0 if _current_speed < 0.0 else 20.0) * delta)
	elif brake_in:
		_current_speed = move_toward(_current_speed, -max_reverse_speed, (28.0 if _current_speed > 0.0 else 12.0) * delta)
	else:
		_current_speed = move_toward(_current_speed, 0.0, 6.5 * delta)

	if absf(_current_speed) > 0.35 and absf(steer_in) > 0.05:
		var steer_factor := minf(1.0, absf(_current_speed) / 4.2)
		var rev_sign := -1.0 if _current_speed >= 0.0 else 1.0
		var drift_boost := 1.35 if handbrake else 1.0
		rotation.y = wrapf(rotation.y + steer_in * rev_sign * 2.35 * steer_factor * drift_boost * delta, -PI, PI)

	var forward := Vector3(sin(rotation.y), 0.0, cos(rotation.y))
	velocity = forward * _current_speed
	move_and_slide()
	if get_slide_collision_count() > 0:
		_current_speed *= 0.85
	global_position.y = 0.02


func _process_ai_route(delta: float) -> void:
	var target := _waypoints[_wp_index]
	var to_target := Vector3(target.x - global_position.x, 0.0, target.z - global_position.z)
	var dist := to_target.length()
	if dist <= waypoint_reach_dist:
		_wp_index = (_wp_index + 1) % _waypoints.size()
		target = _waypoints[_wp_index]
		to_target = Vector3(target.x - global_position.x, 0.0, target.z - global_position.z)
		dist = to_target.length()

	var dir := to_target / maxf(dist, 0.001)
	var target_speed := cruise_speed

	for peer in _other_cars:
		if peer == self or not is_instance_valid(peer):
			continue
		var to_peer := peer.global_position - global_position
		var fwd := dir.x * to_peer.x + dir.z * to_peer.z
		var lat := absf(-dir.z * to_peer.x + dir.x * to_peer.z)
		if fwd > 0.2 and fwd < 10.5 and lat < 1.80:
			target_speed = 0.0 if fwd < 6.2 else cruise_speed * 0.35
			break

	_current_speed = move_toward(_current_speed, target_speed, (14.0 if target_speed < _current_speed else 7.5) * delta)
	velocity.x = dir.x * _current_speed
	velocity.z = dir.z * _current_speed
	velocity.y = 0.0

	var target_yaw := atan2(dir.x, dir.z)
	rotation.y = lerp_angle(rotation.y, target_yaw, clampf(turn_speed * delta, 0.0, 1.0))

	move_and_slide()
	global_position.y = 0.02


func _on_hit_area_body_entered(body: Node3D) -> void:
	if occupied:
		return
	if body.is_in_group("player") and absf(_current_speed) >= impact_speed_threshold:
		player_struck.emit(self)
