extends CanvasLayer
## [M04-AUDIO] & [M05-MENU] Browser-safe Pause Menu with synchronized Master/Music/SFX audio controls.

signal pause_state_changed(is_paused: bool)
signal return_to_title_requested
signal restart_requested
signal settings_changed(sensitivity: float, master_vol: float, music_vol: float, sfx_vol: float, show_controls: bool)

@onready var _main_vbox: Control = $CenterContainer/PanelContainer/MarginContainer/MainVBox
@onready var _settings_vbox: Control = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox
@onready var _resume_btn: Button = $CenterContainer/PanelContainer/MarginContainer/MainVBox/ResumeButton
@onready var _restart_btn: Button = $CenterContainer/PanelContainer/MarginContainer/MainVBox/RestartButton
@onready var _settings_btn: Button = $CenterContainer/PanelContainer/MarginContainer/MainVBox/SettingsButton
@onready var _title_btn: Button = $CenterContainer/PanelContainer/MarginContainer/MainVBox/TitleButton
@onready var _quit_btn: Button = $CenterContainer/PanelContainer/MarginContainer/MainVBox/QuitButton

@onready var _sens_slider: HSlider = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/SensRow/SensSlider
@onready var _sens_val: Label = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/SensRow/SensValue
@onready var _vol_slider: HSlider = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/VolRow/VolSlider
@onready var _vol_val: Label = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/VolRow/VolValue
@onready var _music_slider: HSlider = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/MusicRow/MusicSlider
@onready var _music_val: Label = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/MusicRow/MusicValue
@onready var _sfx_slider: HSlider = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/SfxRow/SfxSlider
@onready var _sfx_val: Label = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/SfxRow/SfxValue
@onready var _controls_toggle: CheckButton = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/ControlsCheck
@onready var _fullscreen_btn: Button = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/FullscreenButton
@onready var _settings_back_btn: Button = $CenterContainer/PanelContainer/MarginContainer/SettingsVBox/BackButton

var _pause_enabled: bool = false
var _sensitivity: float = 0.0028
var _master_vol: float = 0.80
var _music_vol: float = 0.65
var _sfx_vol: float = 0.85
var _show_controls: bool = true


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	if _quit_btn:
		_quit_btn.visible = not OS.has_feature("web")
		_quit_btn.pressed.connect(_on_quit_pressed)
	if _resume_btn:
		_resume_btn.pressed.connect(resume_game)
	if _restart_btn:
		_restart_btn.pressed.connect(_on_restart_pressed)
	if _settings_btn:
		_settings_btn.pressed.connect(_on_settings_pressed)
	if _title_btn:
		_title_btn.pressed.connect(_on_title_pressed)
	if _settings_back_btn:
		_settings_back_btn.pressed.connect(_show_main_panel)
	if _sens_slider:
		_sens_slider.value_changed.connect(func(v: float): _sensitivity = v; _emit_settings())
	if _vol_slider:
		_vol_slider.value_changed.connect(func(v: float): _master_vol = v; _emit_settings())
	if _music_slider:
		_music_slider.value_changed.connect(func(v: float): _music_vol = v; _emit_settings())
	if _sfx_slider:
		_sfx_slider.value_changed.connect(func(v: float): _sfx_vol = v; _emit_settings())
	if _controls_toggle:
		_controls_toggle.toggled.connect(func(p: bool): _show_controls = p; _emit_settings())
	if _fullscreen_btn:
		_fullscreen_btn.pressed.connect(_on_fullscreen_pressed)
	_sync_settings_ui()


func set_pause_enabled(enabled: bool) -> void:
	_pause_enabled = enabled


func apply_external_settings(sensitivity: float, master_vol: float, music_vol: float, sfx_vol: float, show_controls: bool) -> void:
	_sensitivity = sensitivity
	_master_vol = master_vol
	_music_vol = music_vol
	_sfx_vol = sfx_vol
	_show_controls = show_controls
	_sync_settings_ui()


func _unhandled_input(event: InputEvent) -> void:
	if not _pause_enabled:
		return
	if event.is_action_pressed("pause"):
		if get_tree().paused:
			resume_game()
		else:
			pause_game()
		get_viewport().set_input_as_handled()


func pause_game() -> void:
	if not _pause_enabled or get_tree().paused:
		return
	get_tree().paused = true
	visible = true
	_show_main_panel()
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	pause_state_changed.emit(true)
	if _resume_btn:
		_resume_btn.grab_focus()


func resume_game() -> void:
	if not get_tree().paused and not visible:
		return
	visible = false
	get_tree().paused = false
	Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
	pause_state_changed.emit(false)


func _show_main_panel() -> void:
	if _main_vbox:
		_main_vbox.visible = true
	if _settings_vbox:
		_settings_vbox.visible = false


func _on_settings_pressed() -> void:
	if _main_vbox:
		_main_vbox.visible = false
	if _settings_vbox:
		_settings_vbox.visible = true


func _on_restart_pressed() -> void:
	visible = false
	get_tree().paused = false
	_pause_enabled = false
	pause_state_changed.emit(false)
	restart_requested.emit()


func _on_title_pressed() -> void:
	visible = false
	get_tree().paused = false
	_pause_enabled = false
	pause_state_changed.emit(false)
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	return_to_title_requested.emit()


func _on_quit_pressed() -> void:
	get_tree().paused = false
	get_tree().quit()


func _emit_settings() -> void:
	_sync_settings_ui()
	settings_changed.emit(_sensitivity, _master_vol, _music_vol, _sfx_vol, _show_controls)


func _on_fullscreen_pressed() -> void:
	var mode := DisplayServer.window_get_mode()
	if mode == DisplayServer.WINDOW_MODE_FULLSCREEN:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED)
	else:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)


func _sync_settings_ui() -> void:
	if _sens_slider:
		_sens_slider.set_value_no_signal(_sensitivity)
	if _sens_val:
		_sens_val.text = "%.1fx" % (_sensitivity / 0.0028)
	if _vol_slider:
		_vol_slider.set_value_no_signal(_master_vol)
	if _vol_val:
		_vol_val.text = "%d%%" % int(round(_master_vol * 100.0))
	if _music_slider:
		_music_slider.set_value_no_signal(_music_vol)
	if _music_val:
		_music_val.text = "%d%%" % int(round(_music_vol * 100.0))
	if _sfx_slider:
		_sfx_slider.set_value_no_signal(_sfx_vol)
	if _sfx_val:
		_sfx_val.text = "%d%%" % int(round(_sfx_vol * 100.0))
	if _controls_toggle:
		_controls_toggle.set_pressed_no_signal(_show_controls)
