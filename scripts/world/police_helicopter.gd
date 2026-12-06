extends Node3D
## [M16-HELICOPTER] Lightweight low-poly 3D Police Helicopter activated at Wanted 2 Stars.
## Approaches from Westhaven perimeter, circles above protagonist, illuminates target, and exits on clear.

@export var flight_altitude: float = 7.5
@export var orbit_radius: float = 24.0
@export var orbit_speed: float = 0.42
@export var cruise_speed: float = 28.0

@onready var _main_rotor: Node3D = get_node_or_null("MainRotorPivot")
@onready var _tail_rotor: Node3D = get_node_or_null("TailRotorPivot")
@onready var _search_beam: MeshInstance3D = get_node_or_null("SearchBeam")

var _active: bool = false
var _leaving: bool = false
var _target: Node3D = null
var _orbit_angle: float = 0.0
var _hover_time: float = 0.0


## [M16-HELICOPTER] Initializes inactive state cleanly (hidden at 0/1 star).
func _ready() -> void:
	reset_inactive()


## [M16-HELICOPTER] Spawns/activates pursuit from distant rim toward player location.
func activate_pursuit(target: Node3D) -> void:
	_target = target
	if not _active or _leaving:
		if not _active:
			if _target and is_instance_valid(_target):
				global_position = _target.global_position + Vector3(28.0, flight_altitude + 2.8, -28.0)
			else:
				global_position = Vector3(165.0, flight_altitude + 2.8, -165.0)
		_active = true
		_leaving = false
		visible = true
		if _search_beam:
			_search_beam.visible = true


## [M16-HELICOPTER] Commands helicopter to ascend and fly away smoothly when wanted drops below 2 stars.
func deactivate_pursuit() -> void:
	if _active:
		_leaving = true
		_target = null


## [M16-HELICOPTER] Immediately resets and hides helicopter on Title Return or Respawn.
func reset_inactive() -> void:
	_active = false
	_leaving = false
	_target = null
	_orbit_angle = 0.0
	visible = false
	global_position = Vector3(165.0, flight_altitude + 3.5, -165.0)


## [M16-HELICOPTER] Returns true when visible and flying.
func is_active() -> bool:
	return _active and not _leaving


func _process(delta: float) -> void:
	if not _active:
		return

	_hover_time += delta
	if _main_rotor:
		_main_rotor.rotation.y = wrapf(_main_rotor.rotation.y + delta * 18.0, -PI, PI)
	if _tail_rotor:
		_tail_rotor.rotation.x = wrapf(_tail_rotor.rotation.x + delta * 24.0, -PI, PI)

	if _leaving:
		var exit_pt := Vector3(180.0, 34.0, -180.0)
		var to_exit := exit_pt - global_position
		var dist_xz := Vector2(to_exit.x, to_exit.z).length()
		if dist_xz < 10.0:
			reset_inactive()
			return
		var dir_xz := Vector2(to_exit.x, to_exit.z) / maxf(dist_xz, 0.001)
		global_position.x += dir_xz.x * 18.0 * delta
		global_position.z += dir_xz.y * 18.0 * delta
		global_position.y = move_toward(global_position.y, exit_pt.y, 4.0 * delta)
		rotation.y = lerp_angle(rotation.y, atan2(dir_xz.x, dir_xz.y), clampf(delta * 4.0, 0.0, 1.0))
		return

	if not _target or not is_instance_valid(_target):
		return

	_orbit_angle += delta * orbit_speed
	var goal_x := _target.global_position.x + cos(_orbit_angle) * orbit_radius
	var goal_z := _target.global_position.z + sin(_orbit_angle) * orbit_radius
	var goal_y := flight_altitude + sin(_hover_time * 2.0) * 0.6

	var dx := goal_x - global_position.x
	var dz := goal_z - global_position.z
	var dist := sqrt(dx * dx + dz * dz)
	var fly_spd := clampf(dist * 1.15, 8.5, cruise_speed)
	if dist > 0.4:
		var step_d := minf(dist, fly_spd * delta)
		global_position.x += (dx / dist) * step_d
		global_position.z += (dz / dist) * step_d
		rotation.y = lerp_angle(rotation.y, atan2(dx, dz), clampf(delta * 3.5, 0.0, 1.0))

	global_position.y = lerpf(global_position.y, goal_y, clampf(delta * 2.5, 0.0, 1.0))
	if _search_beam:
		_search_beam.visible = true
