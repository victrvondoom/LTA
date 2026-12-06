extends Node
## [M07-WANTED] Wanted System for LTA 1.
## Strictly supports 0..5 star wanted escalation.
## Debug hotkeys (F6/F7/F8) are isolated behind debug_controls_enabled and blocked during menu/intro.

signal wanted_level_changed(new_level: int)

const MAX_WANTED_LEVEL: int = 5

@export var debug_controls_enabled: bool = true

var wanted_level: int = 0
var _gameplay_active: bool = false


## [M07-WANTED] Enables or disables debug hotkey processing depending on active gameplay state.
func set_gameplay_active(active: bool) -> void:
	_gameplay_active = active


## [M07-WANTED] Clamps and updates the wanted level (0..2) and emits wanted_level_changed.
func set_wanted_level(level: int) -> void:
	var clamped := clampi(level, 0, MAX_WANTED_LEVEL)
	if clamped == wanted_level:
		return
	wanted_level = clamped
	wanted_level_changed.emit(wanted_level)


## [M07-WANTED] Resets the wanted level back to zero stars.
func clear_wanted_level() -> void:
	set_wanted_level(0)


func _unhandled_input(event: InputEvent) -> void:
	if not debug_controls_enabled or not _gameplay_active or get_tree().paused:
		return
	if event.is_action_pressed("debug_wanted_1"):
		set_wanted_level(1)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("debug_wanted_2"):
		var nxt := 2 if wanted_level < 2 else clampi(wanted_level + 1, 2, MAX_WANTED_LEVEL)
		set_wanted_level(nxt)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("debug_wanted_clear"):
		clear_wanted_level()
		get_viewport().set_input_as_handled()
