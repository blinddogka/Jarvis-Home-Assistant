"""Fixed office contract; no arbitrary targets or services."""
from math import hypot, isfinite

DOMAIN = "office_lighting"
ATOM_DEVICE = "564ea985ed3e46a3c36228492d08afa9"
OFFICE_AREA = "office"
LIGHTS = (
    "light.hue_color_spot_1", "light.hue_color_spot_2",
    "light.hue_color_spot_3", "light.tableled", "light.shellyrgbwbedroom",
)
SCENES = {
    "fokusz": "scene.iroda_fokusz",
    "pihenofeny": "scene.iroda_pihenofeny",
    "esti_hangulat": "scene.iroda_esti_hangulat",
}
MODES = (*SCENES, "off")
MESSAGES = {
    "fokusz": "Beállítottam az irodai Fókusz jelenetet.",
    "pihenofeny": "Beállítottam az irodai Pihenőfényt.",
    "esti_hangulat": "Beállítottam az irodai Esti hangulatot.",
    "off": "Lekapcsoltam az irodai világítást.",
}
WHITE = {"state": "on", "brightness": 230, "color_mode": "color_temp",
         "color_temp_kelvin": 4500, "effect": "off"}
BLUE_LED = {"state": "on", "brightness": 64, "hs_color": [225, 100], "effect": "stop_effect"}
MAGENTA_LED = {"state": "on", "brightness": 77, "color_mode": "hs",
               "hs_color": [310, 100], "effect": "Solid"}
TARGETS = {
    "fokusz": {**{x: dict(WHITE) for x in LIGHTS[:3]},
               **{x: {"state": "off"} for x in LIGHTS[3:]}},
    "pihenofeny": {**{x: {"state": "off"} for x in LIGHTS[:3]},
                    LIGHTS[3]: dict(BLUE_LED), LIGHTS[4]: dict(MAGENTA_LED)},
    "esti_hangulat": {
        **{x: {"state": "on", "brightness": 51, "hs_color": [h, 100], "effect": "off"}
           for x, h in zip(LIGHTS[:3], (225, 310, 270))},
        LIGHTS[3]: dict(BLUE_LED), LIGHTS[4]: dict(MAGENTA_LED)},
    "off": {x: {"state": "off"} for x in LIGHTS},
}
# Native HA Script sequences. These are private, fixed scripts, not LLM tools.
SEQUENCES = {
    "fokusz": [{"action": "scene.turn_on", "target": {"entity_id": "scene.iroda_fokusz"}}],
    "pihenofeny": [{"action": "scene.turn_on", "target": {"entity_id": "scene.iroda_pihenofeny"}}],
    "esti_hangulat": [{"action": "scene.turn_on", "target": {"entity_id": "scene.iroda_esti_hangulat"}}],
    "off": [{"action": "light.turn_off", "target": {"entity_id": list(LIGHTS)}}],
}

def valid_apply(args):
    return isinstance(args, dict) and set(args) == {"mode"} and isinstance(args["mode"], str) and args["mode"] in MODES

def number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and isfinite(value)

def pair(value):
    return isinstance(value, (list, tuple)) and len(value) == 2 and all(number(x) for x in value)

def light_matches(actual, desired, hs_to_xy):
    """Compare like representations; off ignores stale color attributes."""
    if actual is None or actual.state != desired["state"]:
        return False
    if desired["state"] == "off":
        return True
    attrs = actual.attributes
    b = attrs.get("brightness")
    if not number(b) or abs(b - desired["brightness"]) > 3:
        return False
    effect = desired.get("effect")
    actual_effect = attrs.get("effect")
    # Stop commands are not persistent effects. Local audit found null after stop.
    if effect in ("off", "stop_effect"):
        if actual_effect not in (None, "off", "stop_effect"):
            return False
    elif actual_effect != effect:
        return False
    if "color_temp_kelvin" in desired:
        k = attrs.get("color_temp_kelvin")
        return attrs.get("color_mode") == "color_temp" and number(k) and abs(k - desired["color_temp_kelvin"]) <= 150
    hs = desired["hs_color"]
    color_mode = attrs.get("color_mode")
    if color_mode == "hs":
        current = attrs.get("hs_color")
        return pair(current) and min(abs(current[0]-hs[0]) % 360, 360-abs(current[0]-hs[0]) % 360) <= 5 and abs(current[1]-hs[1]) <= 5
    if color_mode == "xy":
        current = attrs.get("xy_color")
        expected = hs_to_xy(*hs)
        return pair(current) and all(0 <= x <= 1 for x in current) and hypot(current[0]-expected[0], current[1]-expected[1]) <= 0.06
    return False

def matches(states, mode, hs_to_xy):
    return all(light_matches(states.get(x), target, hs_to_xy) for x, target in TARGETS[mode].items())

def unavailable(states):
    return [x for x in LIGHTS if states.get(x) is None or states[x].state in ("unknown", "unavailable")]

def scene_is_unchanged(scene_states, mode):
    if mode not in SCENES or set(scene_states) != set(LIGHTS):
        return False
    for entity, desired in TARGETS[mode].items():
        state = scene_states[entity]
        attributes = {k: v for k, v in desired.items() if k != "state"}
        if state.state != desired["state"] or dict(state.attributes) != attributes:
            return False
    return True

def result(status, mode=None, verified=False, message=None, **extra):
    return {"status": status, "mode": mode, "verified": verified,
            "message": message or "Nem sikerült igazoltan beállítani az irodai világítást.", **extra}
