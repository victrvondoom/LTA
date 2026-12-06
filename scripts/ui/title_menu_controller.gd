extends CanvasLayer
## [M02-LOGO], [M03-LOADING], [M05-MENU] Centerpiece LTA Logo Loading Screen, Main Menu, Settings & Credits.

signal start_game_requested
signal settings_changed(sensitivity: float, master_vol: float, music_vol: float, sfx_vol: float, show_controls: bool)

@onready var _boot_panel: Control = $BootPanel
@onready var _boot_bar: ProgressBar = $BootPanel/Center/BootCard/Margin/VBox/ProgressBar
@onready var _boot_status: Label = $BootPanel/Center/BootCard/Margin/VBox/HeaderRow/StatusLabel
@onready var _boot_tip: Label = $BootPanel/Center/BootCard/Margin/VBox/TipLabel
@onready var _spinner: Polygon2D = $BootPanel/Center/BootCard/Margin/VBox/HeaderRow/SpinnerHolder/SpinnerPoly

@onready var _menu_root: Control = $MenuRoot
@onready var _main_card: Control = $MenuRoot/Center/MainCard
@onready var _settings_card: Control = $MenuRoot/Center/SettingsCard
@onready var _credits_card: Control = $MenuRoot/Center/CreditsCard

@onready var _start_btn: Button = $MenuRoot/Center/MainCard/Margin/VBox/StartButton
@onready var _settings_btn: Button = $MenuRoot/Center/MainCard/Margin/VBox/SettingsButton
@onready var _credits_btn: Button = $MenuRoot/Center/MainCard/Margin/VBox/CreditsButton

@onready var _sens_slider: HSlider = $MenuRoot/Center/SettingsCard/Margin/VBox/SensRow/SensSlider
@onready var _sens_val: Label = $MenuRoot/Center/SettingsCard/Margin/VBox/SensRow/SensValue
@onready var _vol_slider: HSlider = $MenuRoot/Center/SettingsCard/Margin/VBox/VolRow/VolSlider
@onready var _vol_val: Label = $MenuRoot/Center/SettingsCard/Margin/VBox/VolRow/VolValue
@onready var _music_slider: HSlider = $MenuRoot/Center/SettingsCard/Margin/VBox/MusicRow/MusicSlider
@onready var _music_val: Label = $MenuRoot/Center/SettingsCard/Margin/VBox/MusicRow/MusicValue
@onready var _sfx_slider: HSlider = $MenuRoot/Center/SettingsCard/Margin/VBox/SfxRow/SfxSlider
@onready var _sfx_val: Label = $MenuRoot/Center/SettingsCard/Margin/VBox/SfxRow/SfxValue
@onready var _controls_toggle: CheckButton = $MenuRoot/Center/SettingsCard/Margin/VBox/ControlsCheck
@onready var _fullscreen_btn: Button = $MenuRoot/Center/SettingsCard/Margin/VBox/FullscreenButton
@onready var _settings_back_btn: Button = $MenuRoot/Center/SettingsCard/Margin/VBox/BackButton
@onready var _credits_back_btn: Button = $MenuRoot/Center/CreditsCard/Margin/VBox/BackButton

var _sensitivity: float = 0.0028
var _master_vol: float = 0.80
var _music_vol: float = 0.65
var _sfx_vol: float = 0.85
var _show_controls: bool = true


## [M05-MENU] Connects Title Menu, Settings, and Credits UI controls.
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if _start_btn:
		_start_btn.pressed.connect(_on_start_pressed)
	if _settings_btn:
		_settings_btn.pressed.connect(_on_settings_pressed)
	if _credits_btn:
		_credits_btn.pressed.connect(_on_credits_pressed)
	if _settings_back_btn:
		_settings_back_btn.pressed.connect(_show_main_card)
	if _credits_back_btn:
		_credits_back_btn.pressed.connect(_show_main_card)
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


func _process(delta: float) -> void:
	if _boot_panel and _boot_panel.visible and _spinner:
		_spinner.rotation += delta * 3.2


## [M03-LOADING] Updates real loading stages below the centered LTA emblem.
func set_boot_progress(ratio: float, status_text: String, tip_text: String = "") -> void:
	visible = true
	if _boot_panel:
		_boot_panel.visible = true
	if _menu_root:
		_menu_root.visible = false
	if _boot_bar:
		_boot_bar.value = clampf(ratio * 100.0, 0.0, 100.0)
	if _boot_status:
		_boot_status.text = status_text
	if _boot_tip and tip_text != "":
		_boot_tip.text = tip_text


## [M05-MENU] Transitions cleanly from Loading Screen to the LTA Main Menu.
func show_title_menu() -> void:
	visible = true
	if _boot_panel:
		_boot_panel.visible = false
	if _menu_root:
		_menu_root.visible = true
	_show_main_card()
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)


## [M05-MENU] Hides Title Menu cleanly on Start Game.
func hide_menu() -> void:
	visible = false


## [M05-MENU] Synchronizes Settings sliders cleanly across Title & Pause menus.
func apply_external_settings(sensitivity: float, master_vol: float, music_vol: float, sfx_vol: float, show_controls: bool) -> void:
	_sensitivity = sensitivity
	_master_vol = master_vol
	_music_vol = music_vol
	_sfx_vol = sfx_vol
	_show_controls = show_controls
	_sync_settings_ui()


func _show_main_card() -> void:
	if _main_card:
		_main_card.visible = true
	if _settings_card:
		_settings_card.visible = false
	if _credits_card:
		_credits_card.visible = false
	if _start_btn:
		_start_btn.grab_focus()


func _on_start_pressed() -> void:
	hide_menu()
	start_game_requested.emit()


func _on_settings_pressed() -> void:
	if _main_card:
		_main_card.visible = false
	if _settings_card:
		_settings_card.visible = true
	if _credits_card:
		_credits_card.visible = false


func _on_credits_pressed() -> void:
	if _main_card:
		_main_card.visible = false
	if _settings_card:
		_settings_card.visible = false
	if _credits_card:
		_credits_card.visible = true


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
