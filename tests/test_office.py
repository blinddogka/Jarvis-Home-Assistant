"""Offline behavioral checks. Uses HA 2026.10.1 color source, fake HA I/O."""
import ast
import asyncio
from copy import deepcopy
from dataclasses import dataclass
import importlib.util
import json
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace as NS
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
import probatio
import yaml

def module(name, **values):
    value = ModuleType(name)
    value.__path__ = []
    value.__dict__.update(values)
    sys.modules[name] = value
    return value

def load(name, path, package=False):
    spec = importlib.util.spec_from_file_location(name, path, submodule_search_locations=[str(path.parent)] if package else None)
    value = importlib.util.module_from_spec(spec)
    sys.modules[name] = value
    spec.loader.exec_module(value)
    return value

for name in ("homeassistant", "homeassistant.components", "homeassistant.components.homeassistant", "homeassistant.helpers", "homeassistant.util"):
    module(name)
module("homeassistant.util.scaling", scale_to_ranged_value=lambda *_: None)
color = load("homeassistant.util.color", ROOT / "tests/reference/util_color.py")
module("homeassistant.components.homeassistant.scene", DATA_PLATFORM="homeassistant_scene")
module("homeassistant.const", EVENT_HOMEASSISTANT_STOP="stop")
module("homeassistant.helpers.config_validation", SCRIPT_SCHEMA=lambda x: x)
module("homeassistant.helpers.device_registry", async_get=lambda hass: hass.registry)
module("homeassistant.helpers.entity_registry", async_get=lambda hass: hass.entity_registry)
module("homeassistant.components.recorder", get_instance=lambda hass: hass.recorder)
module("homeassistant.components.recorder.history", get_significant_states=lambda *_: {})
module("homeassistant.components.recorder.statistics", statistics_during_period=lambda *_: {})
from datetime import datetime, timezone
module("homeassistant.util.dt", utcnow=lambda: datetime.now(timezone.utc))

class FakeScript:
    def __init__(self, hass, sequence, *_, **__):
        self.hass, self.sequence = hass, sequence
    async def async_run(self, _, context=None):
        self.hass.calls.append(deepcopy(self.sequence))
        if self.hass.fail:
            raise RuntimeError("service failure")
        if self.hass.hold:
            await self.hass.hold.wait()
        if self.hass.update:
            for mode, sequence in policy.SEQUENCES.items():
                if sequence == self.sequence:
                    self.hass.states.values = observed(mode)
    async def async_stop(self):
        pass
module("homeassistant.helpers.script", Script=FakeScript)

@dataclass
class ToolResult:
    data: dict
    error: bool = False
@dataclass
class API:
    hass: object
    id: str
    name: str
@dataclass
class APIInstance:
    api: object
    llm_context: object
    api_prompt: str
    tools: list
module("homeassistant.helpers.llm", Tool=object, ToolResult=ToolResult, API=API,
       APIInstance=APIInstance, ToolAnnotations=lambda **kw: NS(**kw))
integration = load("office_lighting", ROOT / "custom_components" / "office_lighting" / "__init__.py", True)
guard_module = sys.modules["office_lighting.energy_guard"]
REAL_CURRENT_USER_TEXT = guard_module.current_user_text
guard_module.current_user_text = lambda: "Kapcsold fel az irodát."
policy = sys.modules["office_lighting.policy"]
executor_module = sys.modules["office_lighting.executor"]

def observed(mode):
    states = {}
    for entity, desired in policy.TARGETS[mode].items():
        attrs = {k: deepcopy(v) for k, v in desired.items() if k != "state"}
        if "hs_color" in attrs and entity != policy.LIGHTS[4]:
            attrs["xy_color"] = color.color_hs_to_xy(*attrs["hs_color"])
            attrs["color_mode"] = "xy"
        if attrs.get("effect") in ("off", "stop_effect"):
            attrs["effect"] = None
        states[entity] = NS(state=desired["state"], attributes=attrs)
    return states

def fake_hass(mode="off"):
    scenes = {entity: NS(scene_config=NS(states={x: NS(state=d["state"], attributes={k:deepcopy(v) for k,v in d.items() if k!="state"})
              for x,d in policy.TARGETS[mode].items()})) for mode,entity in policy.SCENES.items()}
    state_map = observed(mode)
    state_map.update({x: NS(state="2026-10-12T00:00:00Z", attributes={}) for x in policy.SCENES.values()})
    # Keep scene state lookup while FakeScript replaces lamp values.
    class States:
        values = state_map
        def get(self, entity):
            if entity in policy.SCENES.values():
                return NS(state="2026-10-12T00:00:00Z", attributes={})
            return self.values.get(entity)
    return NS(data={"homeassistant_scene": NS(entities=scenes)}, states=States(), calls=[], fail=False, hold=None, update=True,
              registry=NS(async_get=lambda _: NS(area_id="office")))

def context(**kw):
    return NS(**({"platform":"openai_conversation", "assistant":"conversation", "device_id":policy.ATOM_DEVICE, "context":NS(id="request")} | kw))

class OfficeTests(unittest.IsolatedAsyncioTestCase):
    def test_sources_and_fixed_scene_contract(self):
        for path in (ROOT / "custom_components").rglob("*.py"):
            ast.parse(path.read_text(encoding="utf8"))
        self.assertEqual(json.loads((ROOT / "custom_components/office_lighting/manifest.json").read_text())["domain"],policy.DOMAIN)
        self.assertEqual(yaml.safe_load((ROOT/"config/office_lighting.yaml").read_text()), {policy.DOMAIN:{}})
        from scene_contract import EXPECTED_SCENES
        for mode in policy.SCENES:
            self.assertEqual(EXPECTED_SCENES[mode],policy.TARGETS[mode])
        self.assertEqual(len(policy.LIGHTS),5)

    async def test_bad_input_no_dispatch(self):
        for args in ({}, {"mode":None}, {"mode":[]}, {"mode":"toggle"}, {"mode":"no_action"}, {"mode":"fokusz","entity_id":"light.kitchen"}, {"mode":"fokusz","brightness":60}):
            hass=fake_hass(); executor=executor_module.OfficeExecutor(hass)
            r=await executor.apply(args,context())
            self.assertEqual(r["status"],"invalid_request"); self.assertFalse(hass.calls)
            with self.assertRaises(probatio.Invalid): integration.ApplyTool.parameters(args)

    async def test_each_mode_one_static_action(self):
        for mode in policy.MODES:
            hass=fake_hass("fokusz" if mode=="off" else "off")
            executor=executor_module.OfficeExecutor(hass)
            r=await executor.apply({"mode":mode},context())
            self.assertTrue(r["verified"]); self.assertEqual(r["status"],"applied")
            self.assertEqual(hass.calls,[policy.SEQUENCES[mode]])

    async def test_no_queue_when_busy(self):
        hass=fake_hass(); hass.hold=asyncio.Event(); executor=executor_module.OfficeExecutor(hass)
        first=asyncio.create_task(executor.apply({"mode":"fokusz"},context()))
        await asyncio.sleep(0)
        r=await executor.apply({"mode":"off"},context())
        self.assertEqual(r["status"],"busy"); self.assertEqual(len(hass.calls),1)
        hass.hold.set(); self.assertTrue((await first)["verified"])
        self.assertEqual(len(hass.calls),1)

    async def test_already_matches_then_drift(self):
        hass=fake_hass("fokusz"); executor=executor_module.OfficeExecutor(hass)
        self.assertEqual((await executor.apply({"mode":"fokusz"},context()))["status"],"already_matches")
        self.assertFalse(hass.calls)
        hass.states.values[policy.LIGHTS[0]].attributes["brightness"]=60
        self.assertEqual((await executor.apply({"mode":"fokusz"},context()))["status"],"applied")

    async def test_missing_and_scene_drift_no_dispatch(self):
        for bad in (None, "unavailable", "unknown"):
            hass=fake_hass(); hass.states.values[policy.LIGHTS[0]]=None if bad is None else NS(state=bad,attributes={})
            r=await executor_module.OfficeExecutor(hass).apply({"mode":"fokusz"},context())
            self.assertEqual(r["status"],"unavailable"); self.assertFalse(hass.calls)
        for change in ("extra_target", "changed_brightness"):
            hass=fake_hass(); states=hass.data["homeassistant_scene"].entities[policy.SCENES["fokusz"]].scene_config.states
            if change=="extra_target":states["light.kitchen"]=NS(state="on",attributes={})
            else:states[policy.LIGHTS[0]].attributes["brightness"]=60
            r=await executor_module.OfficeExecutor(hass).apply({"mode":"off"},context())
            self.assertEqual(r["status"],"unavailable"); self.assertFalse(hass.calls)

    async def test_failure_and_timeout_never_retry(self):
        hass=fake_hass(); hass.fail=True
        r=await executor_module.OfficeExecutor(hass).apply({"mode":"fokusz"},context())
        self.assertFalse(r["verified"]); self.assertEqual(len(hass.calls),1)
        hass=fake_hass(); hass.update=False
        r=await executor_module.OfficeExecutor(hass).apply({"mode":"fokusz"},context())
        self.assertEqual(r["status"],"verification_failed"); self.assertFalse(r["verified"]); self.assertEqual(len(hass.calls),1)

    async def test_source_recheck_and_once_per_request(self):
        hass=fake_hass(); executor=executor_module.OfficeExecutor(hass); hass.data[policy.DOMAIN]=executor
        api=integration.OfficeAPI(hass=hass,id=policy.DOMAIN,name="Office")
        for c in (context(device_id=None),context(device_id="other"),context(platform="other"),context(context=None)):
            self.assertFalse((await api.async_get_api_instance(c)).tools)
        instance=await api.async_get_api_instance(context())
        self.assertEqual([x.name for x in instance.tools],["office_lighting_apply","office_lighting_status"])
        tool=instance.tools[0]; args=NS(tool_args={"mode":"fokusz"})
        self.assertTrue((await tool.async_call(hass,args,context(device_id="spoof"))).error); self.assertFalse(hass.calls)
        self.assertFalse((await tool.async_call(hass,args,context())).error)
        self.assertTrue((await tool.async_call(hass,args,context())).error); self.assertEqual(len(hass.calls),1)
        hass.registry.async_get=lambda _: NS(area_id="kitchen")
        self.assertFalse((await api.async_get_api_instance(context())).tools)

    async def test_status_read_only_and_extra_rejected(self):
        hass=fake_hass("pihenofeny"); tool=integration.StatusTool(executor_module.OfficeExecutor(hass))
        r=await tool.async_call(hass,NS(tool_args={}),context())
        self.assertEqual(r.data["matching_modes"],["pihenofeny"]); self.assertFalse(hass.calls)
        self.assertTrue((await tool.async_call(hass,NS(tool_args={"entity_id":"light.kitchen"}),context())).error)
        with self.assertRaises(probatio.Invalid):tool.parameters({"entity_id":"light.kitchen"})

    def test_observed_color_effect_and_tolerances(self):
        # Synthetic blue LED observation: independent hue/saturation tolerances.
        table=NS(state="on",attributes={"brightness":65,"color_mode":"hs","hs_color":[226,99],"effect":None})
        self.assertTrue(policy.light_matches(table,policy.BLUE_LED,color.color_hs_to_xy))
        states=observed("esti_hangulat")
        self.assertTrue(policy.matches(states,"esti_hangulat",color.color_hs_to_xy))
        for key, value in (("brightness",55),("effect","colorloop"),("color_mode","color_temp"),("xy_color",[.7,.2]),("brightness",float("nan"))):
            changed=deepcopy(states); changed[policy.LIGHTS[0]].attributes[key]=value
            self.assertFalse(policy.matches(changed,"esti_hangulat",color.color_hs_to_xy))
        white=observed("fokusz"); white[policy.LIGHTS[0]].attributes["color_temp_kelvin"]=4651
        self.assertFalse(policy.matches(white,"fokusz",color.color_hs_to_xy))

if __name__ == "__main__": unittest.main(verbosity=2)
