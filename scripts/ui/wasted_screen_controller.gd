extends CanvasLayer
## [M40-WASTED] Low-poly WASTED death overlay and safe Respawn countdown for LTA 1.

signal respawn_requested

@onready var _respawn_btn: Button = $Center/Card/Margin/VBox/RespawnButton
@onready var _reason_label: Label = $Center/Card/Margin/VBox/ReasonLabel
@onready var _countdown_label: Label = $Center/Card/Margin/VBox/CountdownLabel

var _active: bool = false
var _ready_delay: float = 0.0
var _auto_timer: float = 0.0


## [M40-WASTED] Connects the Respawn button and ensures input works cleanly while paused.
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	if _respawn_btn:
		_respawn_btn.pressed.connect(_on_respawn_pressed)


## [M40-WASTED] Displays the WASTED screen over the darkened world and starts auto-respawn countdown.
func show_wasted(reason: String = "YOU WERE HIT BY TRAFFIC.") -> void:
	_active = true
	_ready_delay = 0.75
	_auto_timer = 5.0
	visible = true
	if _reason_label:
		_reason_label.text = reason
	if _countdown_label:
		_countdown_label.text = "Auto-respawn in 5s"
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	if _respawn_btn:
		_respawn_btn.grab_focus()


## [M40-WASTED] Hides the WASTED overlay cleanly.
func hide_wasted() -> void:
	_active = false
	visible = false


func _process(delta: float) -> void:
	if not _active:
		return
	if _ready_delay > 0.0:
		_ready_delay = maxf(_ready_delay - delta, 0.0)
	if _auto_timer > 0.0:
		_auto_timer = maxf(_auto_timer - delta, 0.0)
		if _countdown_label:
			_countdown_label.text = "Auto-respawn in %ds" % maxi(1, int(ceil(_auto_timer)))
		if _auto_timer <= 0.0:
			_on_respawn_pressed()


func _unhandled_input(event: InputEvent) -> void:
	if not _active or _ready_delay > 0.0:
		return
	if event.is_action_pressed("jump") or event.is_action_pressed("ui_accept"):
		_on_respawn_pressed()
		get_viewport().set_input_as_handled()


func _on_respawn_pressed() -> void:
	if not _active:
		return
	hide_wasted()
	respawn_requested.emit()
