"""Guard, native HA scripts, and bounded live-state verification."""
import asyncio
from copy import deepcopy
from homeassistant.components.homeassistant.scene import DATA_PLATFORM
from homeassistant.helpers.script import Script
from homeassistant.helpers import config_validation as cv
from homeassistant.util.color import color_hs_to_xy
from .policy import LIGHTS, MESSAGES, MODES, SCENES, SEQUENCES, matches, result, scene_is_unchanged, unavailable, valid_apply

class OfficeExecutor:
    def __init__(self, hass):
        self.hass = hass
        self.lock = asyncio.Lock()
        self.scripts = {mode: Script(hass, cv.SCRIPT_SCHEMA(deepcopy(sequence)), f"Iroda {mode}", "office_lighting", script_mode="single")
                        for mode, sequence in SEQUENCES.items()}

    def states(self):
        return {x: self.hass.states.get(x) for x in LIGHTS}

    def scenes_ok(self):
        platform = self.hass.data.get(DATA_PLATFORM)
        if platform is None:
            return False
        for mode, entity_id in SCENES.items():
            entity = platform.entities.get(entity_id)
            state = self.hass.states.get(entity_id)
            if entity is None or state is None or state.state in ("unknown", "unavailable"):
                return False
            config = getattr(entity, "scene_config", None)
            if config is None or not scene_is_unchanged(config.states, mode):
                return False
        return True

    def status(self):
        states = self.states()
        missing = unavailable(states)
        return {"status": "unavailable" if missing else "observed", "verified": not missing,
                "unavailable": missing, "scene_configs_valid": self.scenes_ok(),
                "lights": {x: None if state is None else {"state": state.state,
                           "brightness": state.attributes.get("brightness"),
                           "color_mode": state.attributes.get("color_mode"),
                           "color_temp_kelvin": state.attributes.get("color_temp_kelvin"),
                           "hs_color": state.attributes.get("hs_color"),
                           "xy_color": state.attributes.get("xy_color"),
                           "effect": state.attributes.get("effect")} for x, state in states.items()},
                "matching_modes": [] if missing else [mode for mode in MODES if matches(states, mode, color_hs_to_xy)],
                "busy": self.lock.locked()}

    async def apply(self, args, context):
        if not valid_apply(args):
            return result("invalid_request", message="Érvénytelen irodai művelet.")
        mode = args["mode"]
        if self.lock.locked():
            return result("busy", mode, message="Egy irodai világítási kérés még folyamatban van.")
        # No intervening await between checking and acquiring an unlocked lock.
        async with self.lock:
            states = self.states()
            missing = unavailable(states)
            if missing or not self.scenes_ok():
                return result("unavailable", mode, message="Egy lámpa vagy a rögzített jelenetkonfiguráció nem elérhető.", unavailable=missing)
            if matches(states, mode, color_hs_to_xy):
                return result("already_matches", mode, True, "Az irodai világítás már megfelel a kért jelenetnek." if mode != "off" else "Az irodai világítás már le van kapcsolva.", lights=self.status()["lights"])
            try:
                # Await completion. Never use background script.turn_on.
                async with asyncio.timeout(15):
                    await self.scripts[mode].async_run({}, context=context)
            except Exception:
                # A dispatched call may have had an effect. Never retry or roll back.
                return result("verification_failed", mode, message="A végrehajtás hibát jelzett; nem ismétlem meg automatikusan.")
            deadline = asyncio.get_running_loop().time() + 5
            while True:
                current = self.states()
                if matches(current, mode, color_hs_to_xy):
                    return result("applied", mode, True, MESSAGES[mode], lights=self.status()["lights"])
                if asyncio.get_running_loop().time() >= deadline:
                    return result("verification_failed", mode, message="Az öt lámpa kívánt állapotát nem sikerült öt másodpercen belül igazolni.", unavailable=unavailable(current), lights=self.status()["lights"])
                await asyncio.sleep(0.1)

    async def stop(self, _event):
        for script in self.scripts.values():
            await script.async_stop()
