extends CharacterBody3D
## [M04-PLAYER], [M35-KEYBOARD], [M36-ARROW-BUTTONS], [M37-JUMP-RUN] Third-person protagonist controller.
## Combines physical WASD/Arrows, virtual on-screen controls, camera-relative turn, jump/run/walk, and carry pose.

signal interact_pressed

@export_group("Movement")
@export var walk_speed: float = 2.4
@export var jog_speed: float = 5.2
@export var run_speed: float = 8.6
@export var jump_velocity: float = 6.2
@export var ground_acceleration: float = 28.0
@export var ground_deceleration: float = 34.0
@export var air_acceleration: float = 10.0
@export var turn_speed: float = 12.0
@export var gravity_multiplier: float = 1.85

@export_group("References")
@export var camera_pivot_path: NodePath = NodePath("CameraPivot")
@export var visual_path: NodePath = NodePath("Visual")

@onready var _camera_pivot: Node3D = get_node_or_null(camera_pivot_path)
@onready var _visual: Node3D = get_node_or_null(visual_path)
@onready var _left_arm: Node3D = get_node_or_null("Visual/LeftArmPivot")
@onready var _right_arm: Node3D = get_node_or_null("Visual/RightArmPivot")
@onready var _left_leg: Node3D = get_node_or_null("Visual/LeftLegPivot")
@onready var _right_leg: Node3D = get_node_or_null("Visual/RightLegPivot")
@onready var _carry_socket: Marker3D = get_node_or_null("Visual/RightArmPivot/HandMesh/RightHandSocket")
@onready var _col_shape: CollisionShape3D = get_node_or_null("CollisionShape3D")

var _base_gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity", 9.8)
var _anim_time: float = 0.0
var _idle_time: float = 0.0
var _target_yaw: float = 0.0
var _controls_enabled: bool = false
var _carrying_case: bool = false
var _waving: bool = false
var _in_vehicle: bool = false

var _virtual_move: Vector2 = Vector2.ZERO
var _virtual_run: bool = false
var _virtual_jump_queued: bool = false


## [M04-PLAYER] Initializes floor-snap settings and initial facing yaw.
func _ready() -> void:
	floor_max_angle = deg_to_rad(46.0)
	floor_snap_length = 0.2
	if _visual:
		_target_yaw = _visual.rotation.y


## [M41-GAME-STATE] Enables or disables player movement and interact inputs cleanly.
func set_controls_enabled(enabled: bool) -> void:
	_controls_enabled = enabled
	if not enabled:
		clear_virtual_inputs()
		velocity.x = 0.0
		velocity.z = 0.0


## [M36-ARROW-BUTTONS] Updates combined virtual directional pad input vector.
func set_virtual_move(vec: Vector2) -> void:
	_virtual_move = vec


## [M37-JUMP-RUN] Sets virtual Run hold state matching Shift key.
func set_virtual_run(active: bool) -> void:
	_virtual_run = active


## [M37-JUMP-RUN] Queues a one-shot virtual Jump trigger matching Spacebar press.
func trigger_virtual_jump() -> void:
	if _controls_enabled:
		_virtual_jump_queued = true


## [M41-GAME-STATE] Clears held virtual inputs so directions/run never stick across pause or death.
func clear_virtual_inputs() -> void:
	_virtual_move = Vector2.ZERO
	_virtual_run = false
	_virtual_jump_queued = false


## [M04-PLAYER] Returns the hand attach Marker3D used for carrying the Luxury Prototype Case.
func get_carry_socket() -> Node3D:
	return _carry_socket


## [M04-PLAYER] Updates right-arm carry pose when holding the prototype case.
func set_carrying_case(carrying: bool) -> void:
	_carrying_case = carrying


## [M39-LOADING] Enables friendly idle wave pose while standing near the town sign on Loading/Menu.
func set_waving(waving: bool) -> void:
	_waving = waving
	if _visual:
		_target_yaw = 0.25 if waving else PI
		if waving:
			_visual.rotation.y = 0.25


## [M13-CAR-ENTRY] Hides pedestrian body & collider while seated in vehicle, restoring cleanly on exit.
func set_in_vehicle(in_vehicle: bool, target_pos: Vector3 = Vector3.ZERO, exit_yaw: float = PI) -> void:
	_in_vehicle = in_vehicle
	clear_virtual_inputs()
	velocity = Vector3.ZERO
	if _visual:
		_visual.visible = not in_vehicle
	if _col_shape:
		_col_shape.disabled = in_vehicle
	if not in_vehicle and target_pos != Vector3.ZERO:
		global_position = target_pos
		_target_yaw = exit_yaw
		if _visual:
			_visual.rotation.y = exit_yaw


## [M40-WASTED] Resets protagonist position, orientation, inputs, and velocity safely.
func reset_protagonist_state(spawn_pos: Vector3) -> void:
	_in_vehicle = false
	if _visual:
		_visual.visible = true
	if _col_shape:
		_col_shape.disabled = false
	global_position = spawn_pos
	velocity = Vector3.ZERO
	_carrying_case = false
	clear_virtual_inputs()
	_target_yaw = PI
	if _visual:
		_visual.rotation.y = PI


func _unhandled_input(event: InputEvent) -> void:
	if not _controls_enabled or get_tree().paused:
		return
	if event.is_action_pressed("interact"):
		interact_pressed.emit()
		get_viewport().set_input_as_handled()


func _physics_process(delta: float) -> void:
	if _in_vehicle:
		return
	var wants_jump := _controls_enabled and (Input.is_action_just_pressed("jump") or _virtual_jump_queued)
	_virtual_jump_queued = false

	if not is_on_floor():
		velocity.y -= _base_gravity * gravity_multiplier * delta
	elif wants_jump:
		velocity.y = jump_velocity

	var move_dir := Vector3.ZERO
	var target_speed := jog_speed

	if _controls_enabled:
		var kbd_vec := Vector2(
			Input.get_action_strength("move_right") - Input.get_action_strength("move_left"),
			Input.get_action_strength("move_backward") - Input.get_action_strength("move_forward")
		)
		var input_vec := kbd_vec + _virtual_move
		if input_vec.length() > 1.0:
			input_vec = input_vec.normalized()

		if Input.is_action_pressed("walk_slow"):
			target_speed = walk_speed
		elif Input.is_action_pressed("run") or _virtual_run:
			target_speed = run_speed

		if input_vec.length_squared() > 0.001:
			var cam_yaw := _camera_pivot.rotation.y if _camera_pivot else 0.0
			var cam_basis := Basis(Vector3.UP, cam_yaw)
			move_dir = (cam_basis * Vector3(input_vec.x, 0.0, input_vec.y)).normalized()

	var target_vel := move_dir * target_speed
	var accel := ground_acceleration if is_on_floor() else air_acceleration
	if move_dir == Vector3.ZERO and is_on_floor():
		accel = ground_deceleration

	velocity.x = move_toward(velocity.x, target_vel.x, accel * delta)
	velocity.z = move_toward(velocity.z, target_vel.z, accel * delta)

	move_and_slide()

	if _visual and move_dir.length_squared() > 0.01:
		_target_yaw = atan2(move_dir.x, move_dir.z)
	if _visual:
		_visual.rotation.y = lerp_angle(_visual.rotation.y, _target_yaw, clampf(turn_speed * delta, 0.0, 1.0))

	if _controls_enabled and _camera_pivot and _camera_pivot.has_method("follow_character_heading"):
		_camera_pivot.follow_character_heading(move_dir, _target_yaw, delta)

	_update_procedural_animation(delta)


func _update_procedural_animation(delta: float) -> void:
	if not (_left_arm and _right_arm and _left_leg and _right_leg):
		return

	var horiz_speed := Vector2(velocity.x, velocity.z).length()
	var carry_right_offset := -0.35 if _carrying_case else 0.0
	if not is_on_floor():
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, -0.45, 10.0 * delta)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, 0.35 + carry_right_offset, 10.0 * delta)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, 0.3, 10.0 * delta)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, -0.25, 10.0 * delta)
		return

	if horiz_speed > 0.25:
		_idle_time = 0.0
		var stride_freq := clampf(horiz_speed * 1.45, 4.0, 13.0)
		var stride_amp := clampf(horiz_speed / run_speed, 0.25, 0.85)
		_anim_time += delta * stride_freq
		var swing := sin(_anim_time) * stride_amp
		var blend := clampf(16.0 * delta, 0.0, 1.0)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, swing, blend)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, -swing, blend)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, -swing * 0.75, blend)
		var right_target := (-0.28 + swing * 0.25) if _carrying_case else (swing * 0.75)
		_right_arm.rotation.x = lerp(_right_arm.rotation.x, right_target, blend)
		_right_arm.rotation.z = lerp(_right_arm.rotation.z, 0.0, blend)
	else:
		_anim_time = 0.0
		_idle_time += delta
		var idle_sway := sin(_idle_time * 2.0) * 0.03
		var settle := clampf(10.0 * delta, 0.0, 1.0)
		_left_leg.rotation.x = lerp(_left_leg.rotation.x, 0.0, settle)
		_right_leg.rotation.x = lerp(_right_leg.rotation.x, 0.0, settle)
		_left_arm.rotation.x = lerp(_left_arm.rotation.x, idle_sway, settle)
		if _waving and not _carrying_case:
			_right_arm.rotation.x = lerp(_right_arm.rotation.x, -2.55, settle)
			_right_arm.rotation.z = lerp(_right_arm.rotation.z, 0.25 + sin(_idle_time * 5.2) * 0.28, settle)
		else:
			_right_arm.rotation.x = lerp(_right_arm.rotation.x, -idle_sway + carry_right_offset, settle)
			_right_arm.rotation.z = lerp(_right_arm.rotation.z, 0.0, settle)
