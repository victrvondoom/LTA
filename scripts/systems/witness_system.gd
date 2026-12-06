extends Node
## [M06-WITNESS] Coordinates the Westhaven Witness Loop and police evasion recovery.
## Runs low-frequency 0.25s checks only while carrying the prototype case or wanted.

signal witness_spotted_event(wanted_level: int)
signal escape_progress_changed(progress_ratio: float, seconds_left: float)
signal escape_succeeded

const POLL_INTERVAL: float = 0.25
const ESCAPE_DURATION: float = 10.0
const ESCAPE_SAFE_DISTANCE: float = 42.0
const CARRY_SPOT_RADIUS: float = 15.0

var _wanted_system: Node = null
var _player: CharacterBody3D = null
var _civilians: Array[CharacterBody3D] = []
var _police: Array[CharacterBody3D] = []
var _is_carrying: bool = false
var _escaped_once: bool = false
var _poll_timer: float = 0.0
var _spot_cooldown: float = 0.0
var _escape_timer: float = 0.0


## [M06-WITNESS] Registers references needed for low-frequency witness and escape evaluation.
func setup(wanted_sys: Node, player: CharacterBody3D, civilians: Array[CharacterBody3D], police: Array[CharacterBody3D]) -> void:
	_wanted_system = wanted_sys
	_player = player
	_civilians = civilians
	_police = police


## [M06-WITNESS] Handles initial prototype case pickup and checks immediate line-of-sight witnesses.
func on_case_taken(pickup_pos: Vector3) -> void:
	_is_carrying = true
	_escaped_once = false
	_escape_timer = 0.0
	_spot_cooldown = 3.5

	var witnessed := false
	for civ in _civilians:
		if is_instance_valid(civ) and civ.has_method("try_witness_event"):
			if civ.try_witness_event(pickup_pos):
				witnessed = true

	if witnessed and _wanted_system and _wanted_system.has_method("set_wanted_level"):
		var target_level := maxi(_wanted_system.wanted_level, 1)
		_wanted_system.set_wanted_level(target_level)
		witness_spotted_event.emit(target_level)


## [M06-WITNESS] Updates carrying state when the prototype case is dropped or reset.
func on_case_dropped(returned_to_pedestal: bool) -> void:
	_is_carrying = false
	if returned_to_pedestal:
		_escaped_once = false


## [M06-WITNESS] Returns whether the player has already completed an escape for the current pickup.
func has_escaped_current() -> bool:
	return _escaped_once


## [M06-WITNESS] Resets witness and escape timers cleanly on restart or title return.
func reset_state() -> void:
	_is_carrying = false
	_escaped_once = false
	_poll_timer = 0.0
	_spot_cooldown = 0.0
	_escape_timer = 0.0
	escape_progress_changed.emit(0.0, 0.0)


func _physics_process(delta: float) -> void:
	if not _player or not _wanted_system:
		return

	if _spot_cooldown > 0.0:
		_spot_cooldown = maxf(_spot_cooldown - delta, 0.0)

	var wanted: int = _wanted_system.wanted_level
	if not _is_carrying and wanted <= 0:
		if _escape_timer > 0.0:
			_escape_timer = 0.0
			escape_progress_changed.emit(0.0, 0.0)
		return

	_poll_timer -= delta
	if _poll_timer > 0.0:
		return
	_poll_timer = POLL_INTERVAL

	if _is_carrying and not _escaped_once and wanted < 2 and _spot_cooldown <= 0.0:
		_check_carry_witnesses(wanted)

	if wanted > 0:
		_evaluate_escape(POLL_INTERVAL)


func _check_carry_witnesses(current_wanted: int) -> void:
	for civ in _civilians:
		if not is_instance_valid(civ) or not civ.has_method("try_witness_event"):
			continue
		if civ.global_position.distance_to(_player.global_position) <= CARRY_SPOT_RADIUS:
			if civ.try_witness_event(_player.global_position):
				_spot_cooldown = 10.0
				var next_wanted := clampi(current_wanted + 1, 1, 2)
				_wanted_system.set_wanted_level(next_wanted)
				witness_spotted_event.emit(next_wanted)
				return


func _evaluate_escape(step_dt: float) -> void:
	var detected := false
	for cop in _police:
		if not is_instance_valid(cop):
			continue
		var d := cop.global_position.distance_to(_player.global_position)
		if d <= ESCAPE_SAFE_DISTANCE:
			if cop.has_method("has_line_of_sight_to_player") and cop.has_line_of_sight_to_player(_player):
				detected = true
				break
			if d <= 22.0:
				detected = true
				break

	if detected:
		if _escape_timer > 0.0:
			_escape_timer = maxf(_escape_timer - step_dt * 1.5, 0.0)
		escape_progress_changed.emit(0.0, 0.0)
		return

	_escape_timer += step_dt
	var ratio := clampf(_escape_timer / ESCAPE_DURATION, 0.0, 1.0)
	var secs_left := maxf(ESCAPE_DURATION - _escape_timer, 0.0)
	escape_progress_changed.emit(ratio, secs_left)

	if _escape_timer >= ESCAPE_DURATION:
		_escape_timer = 0.0
		_escaped_once = true
		_wanted_system.clear_wanted_level()
		escape_progress_changed.emit(0.0, 0.0)
		escape_succeeded.emit()
