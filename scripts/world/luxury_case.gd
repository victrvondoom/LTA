extends Node3D
## [M06-WITNESS] Original stylized Luxury Prototype Case interactive sandbox target.
## Placed at Industrial Corner Workshop yard entrance; supports E pickup, carry, drop, and clean reset.

signal player_in_range_changed(in_range: bool, is_carried: bool)
signal case_taken(world_pos: Vector3)
signal case_dropped(world_pos: Vector3, returned_to_pedestal: bool)

enum CaseState { AT_PEDESTAL, CARRIED, DROPPED }

@onready var _case_visual: Node3D = $CaseVisual
@onready var _interact_area: Area3D = $InteractionArea
@onready var _beacon: MeshInstance3D = $Pedestal/BeaconRing

var _state: CaseState = CaseState.AT_PEDESTAL
var _player_in_range: bool = false
var _carry_socket: Node3D = null
var _pedestal_offset: Vector3 = Vector3(0.0, 0.86, 0.0)
var _bob_time: float = 0.0


## [M06-WITNESS] Initializes trigger signals and pedestal rest pose.
func _ready() -> void:
	if _interact_area:
		_interact_area.body_entered.connect(_on_body_entered)
		_interact_area.body_exited.connect(_on_body_exited)
	reset_to_pedestal()


## [M06-WITNESS] Returns whether the protagonist is currently carrying the prototype case.
func is_carried() -> bool:
	return _state == CaseState.CARRIED


## [M06-WITNESS] Returns true if the player can currently pick up the uncarried case.
func can_take() -> bool:
	return _state != CaseState.CARRIED and _player_in_range


## [M06-WITNESS] Handles E interaction: takes the case if nearby, or drops/returns it if carried.
func handle_interact(player: CharacterBody3D, socket: Node3D, should_return_to_pedestal: bool) -> bool:
	if _state == CaseState.CARRIED:
		_drop_case(player, should_return_to_pedestal)
		return true

	if _player_in_range and socket:
		_take_case(socket)
		return true

	return false


## [M06-WITNESS] Resets the Luxury Prototype Case onto its Industrial Corner pedestal.
func reset_to_pedestal() -> void:
	_state = CaseState.AT_PEDESTAL
	_carry_socket = null
	if _case_visual:
		_case_visual.position = _pedestal_offset
		_case_visual.rotation = Vector3.ZERO
	if _interact_area:
		_interact_area.position = _pedestal_offset
		_interact_area.monitoring = true
	if _beacon:
		_beacon.visible = true
	set_process(true)
	player_in_range_changed.emit(_player_in_range, false)


func _take_case(socket: Node3D) -> void:
	_state = CaseState.CARRIED
	_carry_socket = socket
	_player_in_range = false
	if _interact_area:
		_interact_area.monitoring = false
	if _beacon:
		_beacon.visible = false
	set_process(true)
	player_in_range_changed.emit(false, true)
	case_taken.emit(global_position)


func _drop_case(player: CharacterBody3D, return_to_pedestal: bool) -> void:
	if return_to_pedestal or (player and player.global_position.distance_to(global_position) <= 4.5):
		reset_to_pedestal()
		case_dropped.emit(global_position, true)
		return

	_state = CaseState.DROPPED
	_carry_socket = null
	var drop_pos := player.global_position + Vector3(0.0, 0.22, 0.0) if player else global_position
	if _case_visual:
		_case_visual.global_position = drop_pos
		_case_visual.rotation = Vector3(0.0, 0.0, 0.0)
	if _interact_area:
		_interact_area.global_position = drop_pos
		_interact_area.monitoring = true
	set_process(false)
	_player_in_range = true
	player_in_range_changed.emit(true, false)
	case_dropped.emit(drop_pos, false)


func _process(delta: float) -> void:
	if _state == CaseState.CARRIED and _carry_socket and is_instance_valid(_carry_socket):
		if _case_visual:
			_case_visual.global_transform = _carry_socket.global_transform
	elif _state == CaseState.AT_PEDESTAL and _case_visual:
		_bob_time += delta * 2.2
		_case_visual.position.y = _pedestal_offset.y + sin(_bob_time) * 0.05
		_case_visual.rotation.y += delta * 0.85


func _on_body_entered(body: Node3D) -> void:
	if body.is_in_group("player") and _state != CaseState.CARRIED:
		_player_in_range = true
		player_in_range_changed.emit(true, false)


func _on_body_exited(body: Node3D) -> void:
	if body.is_in_group("player"):
		_player_in_range = false
		player_in_range_changed.emit(false, _state == CaseState.CARRIED)
