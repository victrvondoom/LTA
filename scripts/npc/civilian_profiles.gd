class_name CivilianProfiles
extends RefCounted
## [M05-NPC] Data-driven behavior profiles for Westhaven's five silent civilians.

const PROFILES: Array[Dictionary] = [
	{
		"id": "civ_downtown_shopper",
		"role": "Downtown Shopper",
		"district": "Downtown",
		"route_node": "Route_DowntownMain",
		"shirt": "res://assets/materials/civ_shirt_a.tres",
		"walk_speed": 1.65,
		"min_pause": 1.5,
		"max_pause": 2.8,
		"awareness_radius": 6.0,
		"personal_space": 1.9,
		"witness_radius": 24.0,
		"recovery_pos": Vector3(-32.0, 0.1, -8.0),
	},
	{
		"id": "civ_south_observer",
		"role": "South Ave Observer",
		"district": "Downtown / Industrial Edge",
		"route_node": "Route_DowntownEast",
		"shirt": "res://assets/materials/civ_shirt_b.tres",
		"walk_speed": 1.58,
		"min_pause": 1.8,
		"max_pause": 3.2,
		"awareness_radius": 6.5,
		"personal_space": 1.9,
		"witness_radius": 28.0,
		"recovery_pos": Vector3(42.0, 0.1, 73.0),
	},
	{
		"id": "civ_park_visitor",
		"role": "Park Visitor",
		"district": "Westhaven Park",
		"route_node": "Route_ParkLoop",
		"shirt": "res://assets/materials/civ_shirt_c.tres",
		"walk_speed": 1.45,
		"min_pause": 2.2,
		"max_pause": 3.8,
		"awareness_radius": 5.8,
		"personal_space": 2.0,
		"witness_radius": 24.0,
		"recovery_pos": Vector3(-41.0, 0.1, 92.0),
	},
	{
		"id": "civ_maplewood_resident",
		"role": "Maplewood Resident",
		"district": "Maplewood",
		"route_node": "Route_Maplewood",
		"shirt": "res://assets/materials/wall_blue.tres",
		"walk_speed": 1.60,
		"min_pause": 1.6,
		"max_pause": 3.0,
		"awareness_radius": 6.0,
		"personal_space": 1.9,
		"witness_radius": 24.0,
		"recovery_pos": Vector3(-112.0, 0.1, -8.0),
	},
	{
		"id": "civ_riverside_walker",
		"role": "Riverside Walker",
		"district": "Riverside",
		"route_node": "Route_Riverside",
		"shirt": "res://assets/materials/wall_sage.tres",
		"walk_speed": 1.75,
		"min_pause": 1.4,
		"max_pause": 2.6,
		"awareness_radius": 6.2,
		"personal_space": 1.9,
		"witness_radius": 24.0,
		"recovery_pos": Vector3(104.0, 0.1, 0.0),
	},
]


## [M05-NPC] Returns the profile dictionary for a civilian slot index (0..4).
static func get_profile(index: int) -> Dictionary:
	if PROFILES.is_empty():
		return {}
	return PROFILES[posmod(index, PROFILES.size())]
