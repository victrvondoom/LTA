@tool
extends StaticBody3D
## Applies lightweight material and sign customization to reusable building scenes.

@export var wall_material: Material:
	set(value):
		wall_material = value
		_apply_config()

@export var roof_material: Material:
	set(value):
		roof_material = value
		_apply_config()

@export var accent_material: Material:
	set(value):
		accent_material = value
		_apply_config()

@export var sign_text: String = "":
	set(value):
		sign_text = value
		_apply_config()

@export var show_chimney: bool = true:
	set(value):
		show_chimney = value
		_apply_config()

@export var show_bay_doors: bool = false:
	set(value):
		show_bay_doors = value
		_apply_config()

@export var show_columns: bool = false:
	set(value):
		show_columns = value
		_apply_config()

@export var show_side_wing: bool = false:
	set(value):
		show_side_wing = value
		_apply_config()


func _ready() -> void:
	_apply_config()


func _apply_config() -> void:
	if not is_inside_tree():
		return

	var wall_node := get_node_or_null("WallMesh") as MeshInstance3D
	if wall_node and wall_material:
		wall_node.material_override = wall_material

	var roof_node := get_node_or_null("RoofMesh") as MeshInstance3D
	if roof_node and roof_material:
		roof_node.material_override = roof_material

	var accent_node := get_node_or_null("AccentMesh") as MeshInstance3D
	if accent_node and accent_material:
		accent_node.material_override = accent_material

	var sign_plate := get_node_or_null("SignPlate") as MeshInstance3D
	if sign_plate and accent_material:
		sign_plate.material_override = accent_material

	var label := get_node_or_null("SignLabel") as Label3D
	if label:
		label.text = sign_text
		label.visible = sign_text != ""

	var chimney := get_node_or_null("Chimney") as Node3D
	if chimney:
		chimney.visible = show_chimney

	var bay_doors := get_node_or_null("BayDoors") as Node3D
	if bay_doors:
		bay_doors.visible = show_bay_doors

	for win_name in ["WinRow1L", "WinRow1L2", "WinRow1R", "WinRow1R2"]:
		var w := get_node_or_null(win_name) as Node3D
		if w:
			w.visible = not show_bay_doors

	var columns := get_node_or_null("Columns") as Node3D
	if columns:
		columns.visible = show_columns

	var side_wing := get_node_or_null("SideWing") as Node3D
	if side_wing:
		side_wing.visible = show_side_wing
		var wing_wall := side_wing.get_node_or_null("WingWall") as MeshInstance3D
		if wing_wall and wall_material:
			wing_wall.material_override = wall_material
		var wing_roof := side_wing.get_node_or_null("WingRoof") as MeshInstance3D
		if wing_roof and roof_material:
			wing_roof.material_override = roof_material

	var wing_col := get_node_or_null("CollisionWing") as CollisionShape3D
	if wing_col:
		wing_col.disabled = not show_side_wing

	var side_win_l := get_node_or_null("WinSideL") as Node3D
	if side_win_l:
		side_win_l.visible = not show_side_wing
