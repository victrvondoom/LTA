extends Node
## [M04-AUDIO] Lightweight audio manager supporting external .ogg resources (when supplied under assets/audio/)
## with safe procedural WebAudio fallback, browser-gesture unlock, and Master / Music / SFX mix controls.

const AUDIO_ASSET_MAP := {
	"lta_logo_sting": "res://assets/audio/lta_logo_sting.ogg",
	"loading_ambience": "res://assets/audio/loading_ambience.ogg",
	"ui_select": "res://assets/audio/ui_select.ogg",
	"ui_confirm": "res://assets/audio/ui_confirm.ogg",
	"engine_idle": "res://assets/audio/engine_idle.ogg",
	"engine_acceleration": "res://assets/audio/engine_acceleration.ogg",
	"vehicle_entry": "res://assets/audio/vehicle_entry.ogg",
	"vehicle_exit": "res://assets/audio/vehicle_exit.ogg",
	"police_siren": "res://assets/audio/police_siren.ogg",
	"helicopter_rotor": "res://assets/audio/helicopter_rotor.ogg",
	"wasted_sound": "res://assets/audio/wasted_sound.ogg",
}

var _audio_unlocked: bool = false
var _master_vol: float = 0.80
var _music_vol: float = 0.65
var _sfx_vol: float = 0.85

var _sfx_player: AudioStreamPlayer
var _music_player: AudioStreamPlayer
var _streams: Dictionary = {}
var _music_streams: Dictionary = {}
var _siren_timer: float = 0.0
var _siren_hi: bool = false
var _rotor_timer: float = 0.0
var _engine_timer: float = 0.0


## [M04-AUDIO] Builds internal SFX & Music players and loads supplied .ogg assets or procedural synth streams.
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_sfx_player = AudioStreamPlayer.new()
	_sfx_player.name = "SfxPlayer"
	add_child(_sfx_player)

	_music_player = AudioStreamPlayer.new()
	_music_player.name = "MusicPlayer"
	add_child(_music_player)

	_build_streams()


## [M04-AUDIO] Unlocks audio strictly after intentional user interaction (browser autoplay compliance).
func unlock_audio() -> void:
	_audio_unlocked = true


## [M04-AUDIO] Legacy single-volume setter preserved for backwards compatibility.
func set_volume(linear_vol: float) -> void:
	_master_vol = clampf(linear_vol, 0.0, 1.0)


## [M04-AUDIO] Updates Master, Music/Ambience, and SFX volume channels independently.
func set_audio_mix(master: float, music: float, sfx: float) -> void:
	_master_vol = clampf(master, 0.0, 1.0)
	_music_vol = clampf(music, 0.0, 1.0)
	_sfx_vol = clampf(sfx, 0.0, 1.0)


## [M04-AUDIO] Returns master normalized volume.
func get_volume() -> float:
	return _master_vol


## [M04-AUDIO] Plays named SFX or music sting cue if audio has been unlocked.
func play_cue(cue_name: String) -> void:
	if not _audio_unlocked or _master_vol <= 0.01:
		return
	if _music_streams.has(cue_name) and _music_player:
		var mix := _master_vol * _music_vol
		if mix <= 0.01:
			return
		_music_player.volume_db = linear_to_db(mix * 0.45)
		_music_player.stream = _music_streams[cue_name]
		_music_player.play()
		return
	if _streams.has(cue_name) and _sfx_player:
		var mix := _master_vol * _sfx_vol
		if mix <= 0.01:
			return
		_sfx_player.volume_db = linear_to_db(mix * 0.45)
		_sfx_player.stream = _streams[cue_name]
		_sfx_player.play()


## [M04-AUDIO] Steps continuous ambient/engine/siren/helicopter audio loops safely during gameplay.
func update_continuous_loops(delta: float, is_playing: bool, driving_speed: float, wanted_level: int, heli_active: bool) -> void:
	if not _audio_unlocked or not is_playing:
		return
	if absf(driving_speed) > 0.05:
		_engine_timer -= delta
		if _engine_timer <= 0.0:
			_engine_timer = 0.22
			play_cue("engine_acceleration" if absf(driving_speed) > 5.0 else "engine_idle")
	if wanted_level >= 1:
		_siren_timer -= delta
		if _siren_timer <= 0.0:
			_siren_timer = 0.48
			_siren_hi = not _siren_hi
			play_cue("police_siren")
	if wanted_level >= 2 and heli_active:
		_rotor_timer -= delta
		if _rotor_timer <= 0.0:
			_rotor_timer = 0.16
			play_cue("helicopter_rotor")


func _load_ogg_or_fallback(cue: String, freqs: Array, duration: float) -> AudioStream:
	if AUDIO_ASSET_MAP.has(cue):
		var path := String(AUDIO_ASSET_MAP[cue])
		if ResourceLoader.exists(path):
			var res := load(path) as AudioStream
			if res:
				return res
	return _make_tone(freqs, duration)


func _build_streams() -> void:
	_music_streams["lta_logo_sting"] = _load_ogg_or_fallback("lta_logo_sting", [261.63, 329.63, 392.0, 523.25], 0.55)
	_music_streams["loading_ambience"] = _load_ogg_or_fallback("loading_ambience", [196.0, 246.94, 293.66], 0.90)

	_streams["ui_click"] = _load_ogg_or_fallback("ui_select", [540.0], 0.06)
	_streams["ui_select"] = _load_ogg_or_fallback("ui_select", [540.0], 0.06)
	_streams["ui_confirm"] = _load_ogg_or_fallback("ui_confirm", [440.0, 660.0], 0.12)
	_streams["engine_idle"] = _load_ogg_or_fallback("engine_idle", [68.0], 0.18)
	_streams["engine_acceleration"] = _load_ogg_or_fallback("engine_acceleration", [110.0, 140.0], 0.18)
	_streams["vehicle_entry"] = _load_ogg_or_fallback("vehicle_entry", [180.0, 120.0, 280.0], 0.14)
	_streams["vehicle_exit"] = _load_ogg_or_fallback("vehicle_exit", [240.0, 140.0], 0.12)
	_streams["police_siren"] = _load_ogg_or_fallback("police_siren", [760.0, 590.0], 0.36)
	_streams["helicopter_rotor"] = _load_ogg_or_fallback("helicopter_rotor", [62.0, 48.0], 0.12)
	_streams["wasted"] = _load_ogg_or_fallback("wasted_sound", [311.13, 246.94, 185.0], 0.42)
	_streams["wasted_sound"] = _streams["wasted"]
	_streams["case_take"] = _make_tone([440.0, 660.0], 0.18)
	_streams["witness_alert"] = _make_tone([740.0, 587.0], 0.20)
	_streams["escape_success"] = _make_tone([523.25, 659.25, 783.99], 0.28)


func _make_tone(freqs: Array, duration: float) -> AudioStreamWAV:
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = 22050
	wav.stereo = false

	var total_samples := maxi(int(wav.mix_rate * duration), 1)
	var data := PackedByteArray()
	data.resize(total_samples * 2)

	var note_count := maxi(freqs.size(), 1)
	for i in range(total_samples):
		var progress := float(i) / float(total_samples)
		var note_idx := mini(int(progress * note_count), note_count - 1)
		var hz := float(freqs[note_idx])
		var env := sin(progress * PI) * (1.0 - progress * 0.35)
		var t := float(i) / float(wav.mix_rate)
		var sample_val := sin(t * hz * TAU) * env * 0.55
		var pcm := clampi(int(sample_val * 32767.0), -32768, 32767)
		data.encode_u16(i * 2, pcm & 0xFFFF)

	wav.data = data
	return wav
