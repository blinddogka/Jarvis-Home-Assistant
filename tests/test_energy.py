"""Independent fixtures for time, quantity, quality, routing and Recorder adapter."""
import asyncio
from contextvars import ContextVar
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from types import SimpleNamespace as NS
import unittest
from unittest.mock import patch, AsyncMock

import test_office as lighting
from office_lighting import EnergyQueryTool, EnergyCompareTool, EnergyStatusTool, OfficeAPI, ApplyTool
from office_lighting import periods as p, energy_math as m, energy as e, energy_guard as g

UTC = timezone.utc
NOW = datetime(2026, 10, 12, 10, 30, tzinfo=UTC)

def period(key):
    return {"key": key}

def fixture_day(day, watts=100, delta=.1, reset_at=None):
    start = p.midnight(day).timestamp()
    end = p.midnight(day+timedelta(days=1)).timestamp()
    power, energy = [], [{"start": start-3600, "end": start, "state": 5, "sum": 10}]
    accumulated, physical = 10, 5
    cursor = start
    while cursor < end:
        accumulated += delta
        physical = delta if cursor == reset_at else physical+delta
        power.append({"start": cursor, "end": cursor+3600, "mean": watts})
        energy.append({"start": cursor, "end": cursor+3600, "sum": accumulated, "state": physical})
        cursor += 3600
    return start, end, power, energy

class PeriodTests(unittest.TestCase):
    def test_every_preset(self):
        expected_hours = {"yesterday":24, "day_before_yesterday":24, "last_week":168,
                          "last_month":720, "last_year":8760, "last_7_days":168, "last_30_days":720}
        for key in p.KEYS:
            result = p.resolve(period(key), NOW)
            self.assertLess(result.start, result.end)
            if key in expected_hours:
                self.assertEqual((result.end-result.start).total_seconds()/3600, expected_hours[key])
        self.assertEqual(p.resolve(period("this_week"), NOW).start, datetime(2026,10,11,22,tzinfo=UTC))

    def test_dst_calendar_and_rolling_differ(self):
        spring = p.resolve({"date":{"year":2026,"month":3,"day":29}}, NOW)
        autumn = p.resolve({"date":{"year":2025,"month":10,"day":26}}, NOW)
        self.assertEqual((spring.end-spring.start).total_seconds(), 23*3600)
        self.assertEqual((autumn.end-autumn.start).total_seconds(), 25*3600)
        after_shift = datetime(2026,3,30,8,tzinfo=UTC)
        self.assertEqual((p.resolve(period("last_7_days"), after_shift).end-p.resolve(period("last_7_days"), after_shift).start).total_seconds(), 168*3600)

    def test_yearless_and_leap_date(self):
        self.assertEqual(p.resolve({"date":{"month":10,"day":13}}, NOW).start.astimezone(p.TZ).date().isoformat(), "2025-10-13")
        self.assertEqual(p.resolve({"date":{"month":2,"day":29}}, NOW).start.astimezone(p.TZ).year, 2024)
        with self.assertRaises(p.InvalidRequest): p.resolve({"date":{"year":2025,"month":2,"day":29}}, NOW)

    def test_inclusive_range_and_current_date(self):
        value=p.resolve({"from":{"month":10,"day":1},"to":{"month":10,"day":5}},NOW)
        self.assertEqual(value.start, datetime(2026,9,30,22,tzinfo=UTC))
        self.assertEqual(value.end, datetime(2026,10,5,22,tzinfo=UTC))
        value=p.resolve({"date":{"year":2026,"month":10,"day":12}},NOW)
        self.assertTrue(value.ongoing); self.assertEqual(value.end,NOW)

    def test_bad_specs_reject_extra_bool_future_and_reverse(self):
        bad = [None, "today", {"key":"today","entity_id":e.POWER}, {"key":"today","date":{}},
               {"date":{"month":True,"day":2}}, {"date":{"month":2,"day":30}},
               {"key":"unknown"}, {"date":{"month":1,"day":2,"year":float('nan')}},
               {"date":{"year":2027,"month":1,"day":1}},
               {"from":{"month":10,"day":6},"to":{"month":10,"day":5}}]
        for value in bad:
            with self.subTest(value=value), self.assertRaises(p.InvalidRequest): p.resolve(value,NOW)

    def test_same_elapsed_and_short_month(self):
        a,b=p.comparison_periods(period("today"),period("yesterday"),"same_elapsed",NOW)
        self.assertEqual(b.end, datetime(2026,10,11,10,30,tzinfo=UTC))
        a,b=p.comparison_periods(period("this_month"),period("last_month"),"same_elapsed",datetime(2026,5,31,12,tzinfo=UTC))
        self.assertEqual(b.end,datetime(2026,4,30,22,tzinfo=UTC))
        with self.assertRaises(p.Clarification):
            p.comparison_periods(period("today"),period("yesterday"),"same_elapsed",datetime(2026,3,30,0,30,tzinfo=UTC))
        with self.assertRaises(p.Clarification): p.checked_local(datetime(2026,10,25,2,30))

class ArithmeticTests(unittest.TestCase):
    def test_constant_power_and_fractional_bucket(self):
        rows=[{"start":0,"end":3600,"mean":1000}]
        self.assertEqual(m.estimate(0,3600,rows)["value"],1)
        value=m.estimate(900,2700,rows)
        self.assertEqual(value["value"],.5)
        self.assertTrue(value["fractional_bucket_estimate"])

    def test_raw_left_integral_not_trapezoidal(self):
        value=m.estimate(0,3600,[],[(0,1000),(1800,0)],[(0,3600)])
        self.assertEqual(value["value"],.5)
        self.assertEqual(value["status"],"complete")

    def test_raw_replaces_statistics_no_double_count(self):
        value=m.estimate(0,5400,[{"start":0,"end":3600,"mean":1000},{"start":3600,"end":7200,"mean":9999}],
                         [(3600,1000)],[(3600,5400)])
        self.assertEqual(value["value"],1.5)

    def test_holes_outside_bucket_do_not_extend_energy(self):
        self.assertEqual(m.holes(0,3600,[(7200,9000),(-100,0)]),[[0,3600]])
        value=m.estimate(0,10800,[{"start":0,"end":3600,"mean":1000},
                                {"start":3600,"end":7200,"mean":1000}],[(7200,1000)],[(7200,10800)])
        self.assertEqual(value["value"],3)

    def test_unknown_is_gap_not_zero_or_statistical_fill(self):
        result=m.estimate(0,3600,[{"start":0,"end":3600,"mean":1000}],
                          [(0,1000),(900,None),(1800,1000)],[(0,3600)],[(900,1800)])
        self.assertEqual(result["value"],.75)
        self.assertEqual(result["missing"],[[900,1800]])
        self.assertEqual(result["status"],"partial")

    def test_zero_no_data_and_nonfinite(self):
        self.assertEqual(m.estimate(0,3600,[{"start":0,"end":3600,"mean":0}])["value"],0)
        self.assertEqual(m.estimate(0,3600,[])["status"],"no_data")
        for value in (None,float('nan'),float('inf'),True,-1):
            self.assertIsNone(m.estimate(0,3600,[{"start":0,"end":3600,"mean":value}])["value"])

    def test_measured_reset_uses_sum(self):
        start,end,power,energy=fixture_day(datetime(2026,10,11).date(),reset_at=p.midnight(datetime(2026,10,11).date()).timestamp()+6*3600)
        result=m.measured(start,end,energy,power)
        self.assertAlmostEqual(result["value"],2.4)
        self.assertEqual(result["method"],"device_energy")

    def test_frozen_energy_missing_predecessor_and_bad_old_data(self):
        start,end,power,energy=fixture_day(datetime(2026,7,21).date(),watts=20,delta=0)
        self.assertIsNone(m.measured(start,end,energy,power))
        start,end,power,energy=fixture_day(datetime(2026,10,11).date())
        self.assertIsNone(m.measured(start,end,energy[1:],power))
        self.assertIsNone(m.measured(start,end,energy,power[:-1]))
        energy[3]["sum"] = -1
        self.assertIsNone(m.measured(start,end,energy,power))
        start,end,power,energy=fixture_day(datetime(2026,1,1).date())
        self.assertIsNone(m.measured(start,end,energy,power))

    def test_measured_25_hour_day_and_non_hour_cutoff(self):
        start,end,power,energy=fixture_day(datetime(2026,10,25).date())
        self.assertAlmostEqual(m.measured(start,end,energy,power)["value"],2.5)
        self.assertIsNone(m.measured(start+1800,end,energy,power))

class RoutingTests(unittest.IsolatedAsyncioTestCase):
    def test_real_chatlog_getter_uses_latest_user_and_missing_log_is_safe(self):
        var=ContextVar("test_chatlog",default=None)
        lighting.module("homeassistant.components.conversation")
        lighting.module("homeassistant.components.conversation.chat_log",current_chat_log=var)
        self.assertIsNone(lighting.REAL_CURRENT_USER_TEXT())
        marker=var.set(NS(content=[NS(role="user",content="Kapcsold fel az irodát"),
                                  NS(role="assistant",content="Rendben"),NS(role="user",content="És tegnap?"),
                                  NS(role="tool",content="Result")]))
        try: self.assertEqual(lighting.REAL_CURRENT_USER_TEXT(),"És tegnap?")
        finally: var.reset(marker)

    async def test_energy_phrases_and_mixed_requests_have_no_apply(self):
        phrases=["Mennyit fogyasztott ma az iroda?", "És tegnap?", "Ebben a hónapban?", "Ma több, mint tegnap?",
                 "Mennyit fogyaszt most az asztal?", "Mennyi adatunk van?", "Október ötödikén?",
                 "Az elmúlt hét napban", "Elmúlt 30 nap", "Mennyit fogyasztott, és kapcsold le az irodát."]
        hass=lighting.fake_hass(); executor=lighting.executor_module.OfficeExecutor(hass)
        hass.data[lighting.policy.DOMAIN]=executor
        hass.data[lighting.policy.DOMAIN+"_energy"]=NS(execute=AsyncMock(return_value={"status":"complete"}))
        api=OfficeAPI(hass=hass,id="office_lighting",name="Office")
        for phrase in phrases:
            with self.subTest(phrase=phrase), patch.object(g,"current_user_text",return_value=phrase):
                instance=await api.async_get_api_instance(lighting.context())
                self.assertNotIn("office_lighting_apply",[tool.name for tool in instance.tools])
                forced=ApplyTool(executor)
                self.assertTrue((await forced.async_call(hass,NS(tool_args={"mode":"off"}),lighting.context())).error)
        self.assertFalse(hass.calls)

    def test_normal_lighting_language_is_preserved(self):
        for phrase in ("Kapcsold fel az irodát.", "Erős fényt szeretnék", "Pihenni szeretnék",
                       "Csak egy kis háttérfény kell", "Hangulatvilágítás", "Túl sötét",
                       "És kapcsold le az irodát", "Ma este munkafényt szeretnék", "Kapcsold le az irodát?"):
            with self.subTest(phrase=phrase): self.assertFalse(g.read_only_text(phrase))

    def test_openapi_schema_supported_by_real_probatio(self):
        for cls in (EnergyStatusTool,EnergyQueryTool,EnergyCompareTool):
            schema=lighting.probatio.to_openapi(cls.parameters)
            json.dumps(schema,allow_nan=False)
            self.assertEqual(schema["type"],"object")
        schema=lighting.probatio.to_openapi(EnergyQueryTool.parameters)
        self.assertEqual(len(schema["properties"]["period"]["anyOf"]),3)

    async def test_missing_chatlog_source_spoof_and_energy_latches_guard(self):
        hass=lighting.fake_hass(); executor=lighting.executor_module.OfficeExecutor(hass)
        hass.data[lighting.policy.DOMAIN]=executor
        with patch.object(g,"current_user_text",return_value=None):
            tools=(await OfficeAPI(hass=hass,id="office_lighting",name="Office").async_get_api_instance(lighting.context())).tools
            self.assertNotIn("office_lighting_apply",[x.name for x in tools])
        with patch.object(g,"current_user_text",return_value="Kapcsold fel az irodát."):
            guard=g.RequestGuard(); tool=ApplyTool(executor,guard)
            backend=NS(execute=AsyncMock(return_value={"status":"complete"}))
            energy=EnergyQueryTool(backend,guard)
            await energy.async_call(hass,NS(tool_args={"period":period("today")}),lighting.context())
            self.assertTrue((await tool.async_call(hass,NS(tool_args={"mode":"fokusz"}),lighting.context())).error)
            self.assertTrue((await energy.async_call(hass,NS(tool_args={"period":period("today")}),lighting.context(device_id="spoof"))).error)
        self.assertFalse(hass.calls)

    async def test_schema_and_runtime_reject_injection(self):
        backend=NS(execute=AsyncMock(return_value={"status":"complete"}))
        tool=EnergyQueryTool(backend,g.RequestGuard())
        for args in ({"period":period("today"),"service":"switch.turn_off"},
                     {"period":{"key":"today","entity_id":"sensor.other"}},
                     {"period":{"date":{"month":True,"day":2}}},
                     {"period":{"date":{"month":2,"day":30}}}):
            self.assertTrue((await tool.async_call(lighting.fake_hass(),NS(tool_args=args),lighting.context())).error)
        backend.execute.assert_not_called()
        for cls in (EnergyQueryTool,EnergyCompareTool,EnergyStatusTool):
            self.assertTrue(cls.annotations.read_only)

class BackendTests(unittest.IsolatedAsyncioTestCase):
    def test_registry_binding_and_last_reported_freshness(self):
        # Artificial registry entries, no exported installation snapshot.
        entries={entity:NS(device_id=e.DEVICE, config_entry_id=e.ENTRY,
                           platform="tuya", unique_id=f"tuya.{e.TUYA_ID}{code}")
                 for entity,code in ((e.POWER,"cur_power"),(e.ENERGY,"add_ele"))}
        state=NS(state="20.0",attributes={"unit_of_measurement":"W"},last_reported=NOW-timedelta(minutes=10))
        manager=NS(device_map={e.TUYA_ID:NS(online=True)},mq=NS(client=NS(is_connected=lambda:True)))
        entry=NS(domain="tuya",state=NS(value="loaded"),runtime_data=NS(manager=manager))
        hass=NS(entity_registry=NS(async_get=entries.get),states=NS(get=lambda _:state),
                config_entries=NS(async_get_entry=lambda _:entry))
        backend=e.EnergyBackend(hass)
        self.assertTrue(backend.source_identity())
        self.assertEqual(backend.power_status(NOW)["value"],20)
        state.last_reported=NOW-timedelta(hours=5)
        state.last_changed=NOW
        self.assertEqual(backend.power_status(NOW)["status"],"unavailable")
        entries[e.ENERGY].device_id="other"
        self.assertFalse(backend.source_identity())

    def fake_backend(self):
        backend=e.EnergyBackend(NS())
        backend.source_identity=lambda: True
        return backend

    async def test_comparison_zero_partial_and_shared_estimation(self):
        backend=self.fake_backend()
        async def calc(period,now,force_estimate=False):
            value=0 if period.key=="yesterday" else 1
            return {"status":"complete","value":value,"method":"historical_estimate"}
        backend.calculate=calc
        with patch.object(e.dt_util,"utcnow",return_value=NOW):
            result=await backend.execute("compare",{"a":period("today"),"b":period("yesterday")})
        self.assertEqual(result["difference_kwh"],1)
        self.assertIsNone(result["percent"])
        self.assertTrue(result["different_durations"])
        backend.calculate=AsyncMock(side_effect=[{"status":"partial","value":1,"method":"historical_estimate"},
                                                {"status":"complete","value":2,"method":"historical_estimate"}])
        result=await backend.execute("compare",{"a":period("today"),"b":period("yesterday")})
        self.assertIsNone(result["difference_kwh"])
        backend.calculate=AsyncMock(side_effect=[{"status":"complete","value":1,"method":"device_energy"},
                                                {"status":"complete","value":2,"method":"historical_estimate"},
                                                {"status":"complete","value":3,"method":"historical_estimate"}])
        result=await backend.execute("compare",{"a":period("yesterday"),"b":period("last_month")})
        self.assertEqual(result["difference_kwh"],1)
        self.assertEqual(backend.calculate.await_count,3)

    async def test_timeout_error_are_not_no_data_and_no_secret_leak(self):
        backend=self.fake_backend()
        for error,expected in ((TimeoutError(),"timeout"),(RuntimeError("SQL secret token"),"backend_error"),(KeyError("database secret"),"backend_error")):
            backend.calculate=AsyncMock(side_effect=error)
            result=await backend.execute("query",{"period":period("today")})
            self.assertEqual(result["status"],expected)
            self.assertNotIn("secret",json.dumps(result))
        backend.source_identity=lambda:False
        self.assertEqual((await backend.execute("query",{"period":period("today")}))["status"],"unavailable")

    async def test_current_tail_no_double_count_and_invalid_gap(self):
        start=datetime(2026,10,12,10,tzinfo=UTC).timestamp()
        backend=self.fake_backend()
        async def job(fn,*args): return fn(*args)
        backend.hass=NS(async_add_executor_job=job)
        backend.statistics=AsyncMock(return_value={e.POWER:[{"start":start,"end":start+3600,"mean":9999}],e.ENERGY:[]})
        backend.raw_history=AsyncMock(return_value=[(start,1000),(start+900,None),(start+1200,1000)])
        backend.power_status=lambda now:{"status":"complete"}
        result=await backend.calculate(p.Period(datetime.fromtimestamp(start,UTC),NOW,"ma eddig",True),NOW)
        self.assertAlmostEqual(result["value"],5/12)
        self.assertEqual(result["status"],"partial")
        self.assertIn("becslés",result["message"])

    async def test_synthetic_closed_day_with_reset_matches_analytical_integral(self):
        # Artificial 100 W for exactly 24 hours = 2.4 kWh, including a reset.
        day=datetime(2026,10,11).date()
        start,end,power,energy=fixture_day(day,reset_at=p.midnight(day).timestamp()+6*3600)
        at=datetime(2026,10,12,10,30,tzinfo=UTC)
        backend=self.fake_backend()
        async def job(fn,*args): return fn(*args)
        backend.hass=NS(async_add_executor_job=job)
        backend.statistics=AsyncMock(return_value={e.POWER:power,e.ENERGY:energy})
        backend.raw_history=AsyncMock(return_value=[])
        closed=p.resolve({"date":{"year":2026,"month":10,"day":11}},at)
        answer=await backend.calculate(closed,at)
        self.assertAlmostEqual(answer["value"],100*24/1000,places=8)
        self.assertEqual(answer["method"],"device_energy")
        self.assertEqual(answer["status"],"complete")
        self.assertIn("2,40 kilowattórát",answer["message"])

    async def test_cache_chunks_and_late_read_busy(self):
        backend=self.fake_backend()
        backend._read=AsyncMock(return_value={e.POWER:[],e.ENERGY:[]})
        await backend.statistics(datetime(2024,1,1,tzinfo=UTC),datetime(2026,1,1,tzinfo=UTC))
        self.assertEqual(backend._read.await_count,3)
        await backend.statistics(datetime(2024,1,1,tzinfo=UTC),datetime(2026,1,1,tzinfo=UTC))
        self.assertEqual(backend._read.await_count,3)
        backend.active_reads.add(object())
        self.assertEqual((await backend.execute("query",{"period":period("today")}))["status"],"busy")

    async def test_actual_timeout_does_not_spawn_retries_or_cancel_executor(self):
        backend=self.fake_backend(); gate=asyncio.Event(); calls=[]
        async def executor_job(fn,*args):
            calls.append(fn)
            await gate.wait()
            return {e.POWER:[],e.ENERGY:[]}
        backend.hass=NS(recorder=NS(async_add_executor_job=executor_job))
        async def calculation(*args,**kwargs):
            return await backend._read(lambda:None)
        backend.calculate=calculation
        with patch.object(e,"TIMEOUT",.01):
            self.assertEqual((await backend.execute("query",{"period":period("today")}))["status"],"timeout")
        self.assertEqual((await backend.execute("query",{"period":period("today")}))["status"],"busy")
        self.assertEqual(len(calls),1)
        gate.set()
        for _ in range(4): await asyncio.sleep(0)
        self.assertFalse(backend.active_reads)

if __name__ == "__main__": unittest.main(verbosity=2)
