extends Node3D
## [M04-CAMERA] & [M34-CAMERA] Third-person follow + mouse-orbit camera using SpringArm3D.
## Supports smooth turning follow, pitch clamp, browser focus safety, and pause isolation.

signal focus_lost_pause_requested

@export_group("Camera Control")
@export var mouse_sensitivity: float = 0.0028
@export var min_pitch_deg: float = -55.0
@export var max_pitch_deg: float = 30.0
@export var default_pitch_deg: float = -18.0
@export var default_yaw_deg: float = 0.0
@export var turn_follow_speed: float = 2.0

@onready var _spring_arm: SpringArm3D = $SpringArm3D
@onready var _camera: Camera3D = $SpringArm3D/Camera3D

var _yaw: float = 0.0
var _pitch: float = 0.0
var _camera_enabled: bool = false
var _driving_mode: bool = false
var _manual_orbit_timer: float = 0.0


## [M34-CAMERA] Initializes yaw and pitch without capturing mouse prematurely during Loading/Title.
func _ready() -> void:
	reset_angles()


## [M07-CAMERA] Resets camera orbit angles to default behind-player framing.
func reset_angles() -> void:
	_yaw = deg_to_rad(default_yaw_deg)
	_pitch = deg_to_rad(default_pitch_deg)
	_driving_mode = false
	_manual_orbit_timer = 0.0
	if _spring_arm:
		_spring_arm.spring_length = 4.2
		_spring_arm.position.y = 1.45
	_apply_rotation()


## [M07-CAMERA] Switches smoothly between walking framing and wider driving framing.
func set_driving_mode(driving: bool) -> void:
	_driving_mode = driving


## [M07-CAMERA] Smoothly follows behind active vehicle yaw during driving.
func follow_vehicle_heading(car_yaw: float, speed: float, delta: float) -> void:
	if not _camera_enabled or get_tree().paused or _manual_orbit_timer > 0.0:
		return
	if absf(speed) > 0.8:
		var behind := wrapf(car_yaw - PI if speed >= 0.0 else car_yaw, -PI, PI)
		_yaw = lerp_angle(_yaw, behind, clampf(3.0 * delta, 0.0, 1.0))
		_apply_rotation()


## [M34-CAMERA] Activates or deactivates third-person camera control and mouse capture.
func set_camera_enabled(enabled: bool) -> void:
	_camera_enabled = enabled
	_manual_orbit_timer = 0.0
	if _camera:
		_camera.current = enabled
	if enabled and not get_tree().paused:
		Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)


## [M34-CAMERA] Updates mouse sensitivity from the Settings menu.
func set_sensitivity(sens: float) -> void:
	mouse_sensitivity = clampf(sens, 0.0005, 0.01)


## [M34-CAMERA] Returns the underlying Camera3D node for smooth intro handoff.
func get_camera() -> Camera3D:
	return _camera


## [M34-CAMERA] Gently follows behind protagonist's turning direction when not actively mouse-orbiting.
func follow_character_heading(move_dir: Vector3, target_yaw: float, delta: float) -> void:
	if not _camera_enabled or get_tree().paused or _manual_orbit_timer > 0.0:
		return
	if move_dir.length_squared() <= 0.01:
		return
	var behind_cam_yaw := wrapf(target_yaw - PI, -PI, PI)
	var diff := wrapf(behind_cam_yaw - _yaw, -PI, PI)
	if cos(diff) > -0.45:
		_yaw = lerp_angle(_yaw, behind_cam_yaw, clampf(turn_follow_speed * delta, 0.0, 1.0))
		_apply_rotation()


func _process(delta: float) -> void:
	if _manual_orbit_timer > 0.0:
		_manual_orbit_timer = maxf(_manual_orbit_timer - delta, 0.0)
	if _spring_arm:
		var target_len := 6.2 if _driving_mode else 4.2
		var target_h := 2.15 if _driving_mode else 1.45
		_spring_arm.spring_length = lerpf(_spring_arm.spring_length, target_len, clampf(delta * 8.0, 0.0, 1.0))
		_spring_arm.position.y = lerpf(_spring_arm.position.y, target_h, clampf(delta * 8.0, 0.0, 1.0))


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT:
		if _camera_enabled and not get_tree().paused:
			Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
			focus_lost_pause_requested.emit()


func _unhandled_input(event: InputEvent) -> void:
	if not _camera_enabled or get_tree().paused:
		return

	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if Input.get_mouse_mode() != Input.MOUSE_MODE_CAPTURED:
			Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
			get_viewport().set_input_as_handled()
			return

	if event is InputEventMouseMotion and Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED:
		_yaw = wrapf(_yaw - event.relative.x * mouse_sensitivity, -PI, PI)
		_pitch -= event.relative.y * mouse_sensitivity
		_pitch = clampf(_pitch, deg_to_rad(min_pitch_deg), deg_to_rad(max_pitch_deg))
		_manual_orbit_timer = 1.5
		_apply_rotation()


func _apply_rotation() -> void:
	rotation.y = _yaw
	if _spring_arm:
		_spring_arm.rotation.x = _pitch
