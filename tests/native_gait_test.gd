extends SceneTree
## Run with: godot --headless --path . --script tests/native_gait_test.gd

var failures: int = 0


func _initialize() -> void:
	run.call_deferred()


func check(condition: bool, label: String) -> void:
	print(("PASS " if condition else "FAIL ") + label)
	if not condition:
		failures += 1


func step(frames: int) -> void:
	for i in frames:
		await physics_frame


func make_box(center: Vector3, size: Vector3) -> StaticBody3D:
	var body := StaticBody3D.new()
	var collision := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	collision.shape = box
	body.add_child(collision)
	root.add_child(body)
	body.position = center
	return body


func run() -> void:
	make_box(Vector3(0, -0.5, 0), Vector3(70, 1, 70))
	var player = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position.y = 0.08
	player.set_controls_enabled(true)
	await step(20)
	var hip := player.get_node("Visual/LeftLegPivot") as Node3D
	var knee := hip.get_node("Knee") as Node3D
	var ankle := knee.get_node("Ankle") as Node3D
	var right_hip := player.get_node("Visual/RightLegPivot") as Node3D
	var left_arm := player.get_node("Visual/LeftArmPivot") as Node3D
	Input.action_press("walk_slow")
	player.set_virtual_move(Vector2(0, -1))
	var start := Vector3(player.position)
	var flex := 0.0
	var max_ankle := 0.0
	var opposite := false
	for i in 60:
		await step(1)
		flex = minf(flex, knee.rotation.x)
		max_ankle = maxf(max_ankle, absf(ankle.rotation.x))
		if absf(hip.rotation.x) > 0.10:
			opposite = opposite or (hip.rotation.x * right_hip.rotation.x < 0.0
					and hip.rotation.x * left_arm.rotation.x < 0.0)
	var walked := Vector3(player.position).distance_to(start)
	check(walked > 2.1 and walked < 2.6, "slow walk preserves configured movement speed")
	check(flex < -0.30 and max_ankle > 0.05 and opposite, "walk articulates knees and ankles with opposite arm swing")
	Input.action_release("walk_slow")

	player.set_virtual_run(true)
	await step(20)
	start = player.position
	var run_flex := 0.0
	for i in 60:
		await step(1)
		run_flex = minf(run_flex, knee.rotation.x)
	var ran := Vector3(player.position).distance_to(start)
	check(ran > 8.3 and ran < 8.9 and run_flex < flex - 0.15, "sprint preserves speed and has deeper heel lift")

	player.trigger_virtual_jump()
	await step(8)
	check(not player.is_on_floor() and knee.rotation.x < -0.19, "jump holds a bent-knee airborne pose")
	await step(55)
	var wall := make_box(Vector3(0, 1.05, player.position.z - 0.9), Vector3(70, 2.1, 1.0))
	await step(80)
	check(absf(player.position.z - wall.position.z) < 1.02, "player reached the collision wall")
	check(absf(hip.rotation.x) < 0.02 and absf(knee.rotation.x) < 0.02
			and absf(ankle.rotation.x) < 0.02, "legs settle while holding run against a wall")

	player.set_virtual_move(Vector2.ZERO)
	player.set_virtual_run(false)
	await step(30)
	check(absf(hip.rotation.x) < 0.01 and absf(knee.rotation.x) < 0.01, "release returns to idle")
	quit(1 if failures else 0)
