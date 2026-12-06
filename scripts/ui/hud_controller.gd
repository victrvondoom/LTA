extends CanvasLayer
## [M09-CONTROLS] Adaptive Gameplay HUD supporting On-Foot Virtual Controls,
## Driving Controls, synchronized Pause/Resume button, Wanted 0..2 stars, and F9 diagnostics.

signal pause_button_pressed
signal virtual_move_changed(vec: Vector2)
signal virtual_run_changed(active: bool)
signal virtual_jump_pressed
signal virtual_interact_pressed
signal virtual_drive_changed(steer: float, accel: bool, brake: bool)
signal virtual_exit_car_pressed

const COLOR_INACTIVE := Color(0.28, 0.30, 0.35, 0.35)
const COLOR_ACTIVE := Color(1.0, 0.82, 0.18, 1.0)
const CONTROL_MODES := ["BOTH", "TOUCH", "KEYBOARD"]

@onready var _star_1: Polygon2D = $MarginContainer/RootVBox/TopBar/RightCol/WantedBox/StarSlot1/StarPoly
@onready var _star_2: Polygon2D = $MarginContainer/RootVBox/TopBar/RightCol/WantedBox/StarSlot2/StarPoly
@onready var _escape_label: Label = $MarginContainer/RootVBox/TopBar/RightCol/EscapeLabel
@onready var _pause_btn: Button = $MarginContainer/RootVBox/TopBar/LeftCol/PauseButton
@onready var _ctrl_mode_btn: Button = $MarginContainer/RootVBox/TopBar/LeftCol/CtrlModeButton
@onready var _diag_label: Label = $MarginContainer/RootVBox/TrafficDiagLabel
@onready var _toast_label: Label = $MarginContainer/RootVBox/ToastLabel
@onready var _touch_row: HBoxContainer = $MarginContainer/RootVBox/TouchRow
@onready var _pad_wrap: VBoxContainer = $MarginContainer/RootVBox/TouchRow/PadWrap
@onready var _layout_toggle: Button = $MarginContainer/RootVBox/TouchRow/PadWrap/LayoutToggle
@onready var _up_btn: Button = $MarginContainer/RootVBox/TouchRow/PadWrap/PadGrid/UpBtn
@onready var _left_btn: Button = $MarginContainer/RootVBox/TouchRow/PadWrap/PadGrid/LeftBtn
@onready var _down_btn: Button = $MarginContainer/RootVBox/TouchRow/PadWrap/PadGrid/DownBtn
@onready var _right_btn: Button = $MarginContainer/RootVBox/TouchRow/PadWrap/PadGrid/RightBtn
@onready var _action_wrap: VBoxContainer = $MarginContainer/RootVBox/TouchRow/ActionWrap
@onready var _interact_btn: Button = $MarginContainer/RootVBox/TouchRow/ActionWrap/InteractBtn
@onready var _run_btn: Button = $MarginContainer/RootVBox/TouchRow/ActionWrap/ActionRow/RunBtn
@onready var _jump_btn: Button = $MarginContainer/RootVBox/TouchRow/ActionWrap/ActionRow/JumpBtn
@onready var _drive_steer_pad: HBoxContainer = $MarginContainer/RootVBox/TouchRow/DriveSteerPad
@onready var _steer_left_btn: Button = $MarginContainer/RootVBox/TouchRow/DriveSteerPad/SteerLeftBtn
@onready var _steer_right_btn: Button = $MarginContainer/RootVBox/TouchRow/DriveSteerPad/SteerRightBtn
@onready var _drive_actions: VBoxContainer = $MarginContainer/RootVBox/TouchRow/DriveActions
@onready var _exit_car_btn: Button = $MarginContainer/RootVBox/TouchRow/DriveActions/ExitCarBtn
@onready var _brake_btn: Button = $MarginContainer/RootVBox/TouchRow/DriveActions/DriveBtnRow/BrakeBtn
@onready var _accel_btn: Button = $MarginContainer/RootVBox/TouchRow/DriveActions/DriveBtnRow/AccelBtn
@onready var _speed_label: Label = $MarginContainer/RootVBox/BottomCol/SpeedLabel
@onready var _prompt_label: Label = $MarginContainer/RootVBox/BottomCol/PromptLabel
@onready var _controls_label: Label = $MarginContainer/RootVBox/BottomCol/ControlsLabel

var _toast_timer: float = 0.0
var _show_controls_hint: bool = true
var _control_mode_idx: int = 0
var _wasd_layout: bool = false
var _is_paused: bool = false
var _is_driving: bool = false
var _held_dirs := {"up": false, "down": false, "left": false, "right": false}
var _drive_held := {"s_left": false, "s_right": false, "accel": false, "brake": false}


func _ready() -> void:
	if _pause_btn:
		_pause_btn.pressed.connect(func(): pause_button_pressed.emit())
	if _ctrl_mode_btn:
		_ctrl_mode_btn.pressed.connect(_cycle_control_mode)
	if _layout_toggle:
		_layout_toggle.pressed.connect(_toggle_pad_layout)
	if _up_btn:
		_up_btn.button_down.connect(func(): _set_dir("up", true))
		_up_btn.button_up.connect(func(): _set_dir("up", false))
	if _left_btn:
		_left_btn.button_down.connect(func(): _set_dir("left", true))
		_left_btn.button_up.connect(func(): _set_dir("left", false))
	if _down_btn:
		_down_btn.button_down.connect(func(): _set_dir("down", true))
		_down_btn.button_up.connect(func(): _set_dir("down", false))
	if _right_btn:
		_right_btn.button_down.connect(func(): _set_dir("right", true))
		_right_btn.button_up.connect(func(): _set_dir("right", false))
	if _run_btn:
		_run_btn.button_down.connect(func(): if not _is_paused: virtual_run_changed.emit(true))
		_run_btn.button_up.connect(func(): virtual_run_changed.emit(false))
	if _jump_btn:
		_jump_btn.button_down.connect(func(): if not _is_paused: virtual_jump_pressed.emit())
	if _interact_btn:
		_interact_btn.pressed.connect(func(): if not _is_paused: virtual_interact_pressed.emit())

	if _steer_left_btn:
		_steer_left_btn.button_down.connect(func(): _set_drive("s_left", true))
		_steer_left_btn.button_up.connect(func(): _set_drive("s_left", false))
	if _steer_right_btn:
		_steer_right_btn.button_down.connect(func(): _set_drive("s_right", true))
		_steer_right_btn.button_up.connect(func(): _set_drive("s_right", false))
	if _accel_btn:
		_accel_btn.button_down.connect(func(): _set_drive("accel", true))
		_accel_btn.button_up.connect(func(): _set_drive("accel", false))
	if _brake_btn:
		_brake_btn.button_down.connect(func(): _set_drive("brake", true))
		_brake_btn.button_up.connect(func(): _set_drive("brake", false))
	if _exit_car_btn:
		_exit_car_btn.pressed.connect(func(): if not _is_paused: virtual_exit_car_pressed.emit())

	update_wanted_level(0)
	set_interaction_prompt("")
	update_escape_progress(0.0, 0.0)
	set_paused_state(false)
	set_driving_mode(false)
	if _toast_label:
		_toast_label.visible = false
	set_process(false)


func set_paused_state(paused: bool) -> void:
	_is_paused = paused
	if _pause_btn:
		_pause_btn.text = "▶ RESUME" if paused else "II PAUSE"
		_pause_btn.modulate = Color(1.0, 0.88, 0.45, 1.0) if paused else Color(1.0, 1.0, 1.0, 1.0)
	if paused:
		clear_virtual_inputs()
	_sync_control_visibility()


## [M09-CONTROLS] Switches adaptive HUD between On-Foot controls and Vehicle Driving controls.
func set_driving_mode(driving: bool) -> void:
	_is_driving = driving
	clear_virtual_inputs()
	if _speed_label:
		_speed_label.visible = driving
	if _controls_label:
		_controls_label.text = (
			"W/Up Accel | S/Down Brake/Rev | A/D or Left/Right Steer | Space Handbrake | E Exit Vehicle"
			if driving
			else "WASD / Arrows Move | Ctrl Walk | Shift/RUN | Space/JUMP | E Enter Car/Interact | F6-F9 | Esc Pause"
		)
	_sync_control_visibility()


func update_speed(speed_mps: float) -> void:
	if _speed_label and _is_driving:
		_speed_label.text = "%d KM/H" % int(round(absf(speed_mps) * 3.6))


func clear_virtual_inputs() -> void:
	for k in _held_dirs.keys():
		_held_dirs[k] = false
	for k in _drive_held.keys():
		_drive_held[k] = false
	virtual_move_changed.emit(Vector2.ZERO)
	virtual_run_changed.emit(false)
	virtual_drive_changed.emit(0.0, false, false)


func set_traffic_diagnostics(enabled: bool, text_val: String = "") -> void:
	if not _diag_label:
		return
	_diag_label.visible = enabled
	if enabled:
		_diag_label.text = text_val


func update_wanted_level(level: int) -> void:
	var clamped := clampi(level, 0, 5)
	if _star_1:
		_star_1.color = COLOR_ACTIVE if clamped >= 1 else COLOR_INACTIVE
	if _star_2:
		_star_2.color = COLOR_ACTIVE if clamped >= 2 else COLOR_INACTIVE


func set_interaction_prompt(text: String) -> void:
	if _prompt_label:
		_prompt_label.text = text
		_prompt_label.visible = text != ""
	if _interact_btn:
		_interact_btn.visible = (not _is_driving) and (text != "")


func show_toast(message: String, duration: float = 3.5) -> void:
	if not _toast_label:
		return
	_toast_label.text = message
	_toast_label.visible = message != ""
	_toast_timer = duration
	set_process(message != "")


func update_escape_progress(ratio: float, seconds_left: float) -> void:
	if not _escape_label:
		return
	if ratio > 0.01:
		_escape_label.visible = true
		_escape_label.text = "EVADING: %ds" % int(ceil(seconds_left))
	else:
		_escape_label.visible = false


func set_controls_hint_visible(show_hint: bool) -> void:
	_show_controls_hint = show_hint
	if _controls_label:
		_controls_label.visible = _show_controls_hint


func _set_dir(key: String, pressed: bool) -> void:
	if (_is_paused or _is_driving) and pressed:
		return
	_held_dirs[key] = pressed
	var v := Vector2(
		(1.0 if _held_dirs["right"] else 0.0) - (1.0 if _held_dirs["left"] else 0.0),
		(1.0 if _held_dirs["down"] else 0.0) - (1.0 if _held_dirs["up"] else 0.0)
	)
	if v.length() > 1.0:
		v = v.normalized()
	virtual_move_changed.emit(v)


func _set_drive(key: String, pressed: bool) -> void:
	if (_is_paused or not _is_driving) and pressed:
		return
	_drive_held[key] = pressed
	var steer := (1.0 if _drive_held["s_right"] else 0.0) - (1.0 if _drive_held["s_left"] else 0.0)
	virtual_drive_changed.emit(steer, _drive_held["accel"], _drive_held["brake"])


func _cycle_control_mode() -> void:
	_control_mode_idx = (_control_mode_idx + 1) % CONTROL_MODES.size()
	_sync_control_visibility()


func _sync_control_visibility() -> void:
	var mode_name: String = CONTROL_MODES[_control_mode_idx]
	if _ctrl_mode_btn:
		_ctrl_mode_btn.text = "Controls: %s" % mode_name
	var show_virtual := (not _is_paused) and (mode_name == "BOTH" or mode_name == "TOUCH")
	if _touch_row:
		_touch_row.visible = show_virtual
	if _pad_wrap:
		_pad_wrap.visible = show_virtual and (not _is_driving)
	if _action_wrap:
		_action_wrap.visible = show_virtual and (not _is_driving)
	if _drive_steer_pad:
		_drive_steer_pad.visible = show_virtual and _is_driving
	if _drive_actions:
		_drive_actions.visible = show_virtual and _is_driving


func _toggle_pad_layout() -> void:
	_wasd_layout = not _wasd_layout
	if _layout_toggle:
		_layout_toggle.text = "WASD PAD" if _wasd_layout else "ARROW PAD"
	if _up_btn:
		_up_btn.text = "W" if _wasd_layout else "↑"
	if _left_btn:
		_left_btn.text = "A" if _wasd_layout else "←"
	if _down_btn:
		_down_btn.text = "S" if _wasd_layout else "↓"
	if _right_btn:
		_right_btn.text = "D" if _wasd_layout else "→"


func _process(delta: float) -> void:
	if _toast_timer > 0.0:
		_toast_timer -= delta
		if _toast_timer <= 0.0:
			if _toast_label:
				_toast_label.visible = false
			set_process(false)
