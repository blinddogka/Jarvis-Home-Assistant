"""Read-only HA 2026.10.1 Recorder adapter. No service or database writes."""
import asyncio
from collections import OrderedDict
from datetime import datetime, timedelta, timezone
import logging
from math import isfinite
from time import monotonic

from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.history import get_significant_states
from homeassistant.components.recorder.statistics import statistics_during_period
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .energy_math import estimate, measured, finite, merge, holes
from .periods import TZ, UTC, Period, resolve, comparison_periods, InvalidRequest, Clarification

LOGGER = logging.getLogger(__name__)
POWER = "sensor.smart_socket_2_power"
ENERGY = "sensor.office_table_total_energy"
DEVICE = "a0ee36c41c9a7bf0ef74f167d28439c2"
ENTRY = "4c98e597f95bdb19f687ddd323107f95"
TUYA_ID = "bfaf45dd692fe7ea7fcf8s"
TIMEOUT = 15
TARGET = "Office Table Tuya SP112 konnektor fogyasztói"

def numeric(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if isfinite(number) and number >= 0 else None

def iso(timestamp):
    return datetime.fromtimestamp(timestamp, UTC).astimezone(TZ).isoformat()

def decimal(value, digits=2):
    return f"{value:.{digits}f}".replace(".", ",")

def decorate(data, period, now):
    answer = {**data, "target": TARGET, "requested": period.json(), "timezone": TZ.key,
              "queried_at": now.isoformat(), "unit": "kWh",
              "sources": [ENERGY] if data.get("method") == "device_energy" else [POWER]}
    answer["coverage"] = [{"start": iso(a), "end": iso(b)} for a, b in data.get("coverage", [])]
    answer["missing"] = [{"start": iso(a), "end": iso(b)} for a, b in data.get("missing", [])]
    if data["status"] == "no_data":
        answer["message"] = "Erre az időszakra nincs használható fogyasztási adatom."
    else:
        approximation = " becslés szerint" if data["method"] != "device_energy" else ""
        answer["message"] = f"Az irodai konnektor {period.label}{approximation} {decimal(data['value'])} kilowattórát fogyasztott."
        if data["status"] == "partial":
            first, last = answer["coverage"][0], answer["coverage"][-1]
            answer["message"] += f" Csak részleges adat van {first['start']} és {last['end']} között, {len(answer['missing'])} ismert hiánnyal."
    return answer

class EnergyBackend:
    def __init__(self, hass):
        self.hass = hass
        self.cache = OrderedDict()
        self.active_reads = set()

    def source_identity(self):
        registry = er.async_get(self.hass)
        for entity, code in ((POWER, "cur_power"), (ENERGY, "add_ele")):
            item = registry.async_get(entity)
            if item is None or (item.device_id, item.config_entry_id, item.platform, item.unique_id) != (
                    DEVICE, ENTRY, "tuya", f"tuya.{TUYA_ID}{code}"):
                return False
        return True

    def source_live(self):
        """Read already-loaded Tuya state; no diagnostics download or cloud call."""
        entry = self.hass.config_entries.async_get_entry(ENTRY)
        try:
            if entry is None or entry.domain != "tuya" or getattr(entry.state, "value", entry.state) != "loaded":
                return False
            manager = entry.runtime_data.manager
            device = manager.device_map[TUYA_ID]
            return bool(device.online and manager.mq.client and manager.mq.client.is_connected())
        except (AttributeError, KeyError):
            return False

    def power_status(self, now):
        state = self.hass.states.get(POWER)
        value = numeric(state.state) if state else None
        reported = getattr(state, "last_reported", None)
        attributes_ok = state is not None and state.attributes.get("unit_of_measurement") == "W"
        fresh = (reported is not None and 0 <= (now-reported).total_seconds() <= 14400)
        ok = self.source_identity() and self.source_live() and attributes_ok and value is not None and fresh
        return {"status": "complete" if ok else "unavailable", "target": TARGET,
                "value": value if ok else None, "unit": "W", "source": POWER,
                "last_reported": reported.isoformat() if reported else None,
                "queried_at": now.isoformat(), "timezone": TZ.key,
                "message": f"Az irodai konnektor most {decimal(value, 1)} wattot vesz fel." if ok else "Nincs igazoltan friss irodai teljesítményadatom."}

    async def _read(self, func, *args):
        """A timed-out executor query cannot be cancelled; prevent accumulating jobs."""
        recorder = get_instance(self.hass)
        task = asyncio.ensure_future(recorder.async_add_executor_job(func, *args))
        self.active_reads.add(task)
        def finished(done):
            self.active_reads.discard(done)
            if not done.cancelled():
                done.exception()  # Retrieve late exceptions after an outer timeout.
        task.add_done_callback(finished)
        return await asyncio.shield(task)

    async def statistics(self, start, end):
        result = {POWER: [], ENERGY: []}
        cursor = start
        while cursor < end:
            stop = min(end, cursor + timedelta(days=365))
            key = (cursor.timestamp(), stop.timestamp())
            cached = self.cache.get(key)
            if cached and monotonic()-cached[0] <= 60:
                data = cached[1]
            else:
                data = await self._read(statistics_during_period, self.hass, cursor, stop,
                                        {POWER, ENERGY}, "hour", {"energy": "kWh", "power": "W"},
                                        {"mean", "sum", "state"})
                self.cache[key] = (monotonic(), data)
                while len(self.cache) > 64:
                    self.cache.popitem(last=False)
            for entity in result:
                result[entity].extend(data.get(entity, []))
            cursor = stop
        # Chunk boundaries and delayed compilation must not duplicate any bucket.
        return {entity: sorted({r["start"]: r for r in rows}.values(), key=lambda r: r["start"])
                for entity, rows in result.items()}

    async def raw_history(self, start, end):
        data = await self._read(get_significant_states, self.hass, start, end,
                               [POWER], None, True, False, False, True)
        return [(state.last_updated.timestamp(), numeric(state.state)) for state in data.get(POWER, [])]

    async def calculate(self, period, now, force_estimate=False):
        start, end = period.start.timestamp(), period.end.timestamp()
        first_day = datetime.combine(period.start.astimezone(TZ).date(), datetime.min.time(), TZ)
        last_day = datetime.combine((period.end-timedelta(microseconds=1)).astimezone(TZ).date()+timedelta(days=1), datetime.min.time(), TZ)
        stats = await self.statistics((first_day-timedelta(hours=1)).astimezone(UTC), min(last_day.astimezone(UTC), now))
        samples, windows, gaps = [], [], []
        # Only use recent retained raw history; older boundaries use marked proration.
        raw_start = max(period.start, now-timedelta(days=9))
        if raw_start < period.end:
            samples = await self.raw_history(raw_start, period.end)
            if samples:
                invalid_from = None
                for t, value in samples:
                    if value is None and invalid_from is None:
                        invalid_from = max(start, t)
                    elif value is not None and invalid_from is not None:
                        gaps.append((invalid_from, min(t, end)))
                        invalid_from = None
                if invalid_from is not None:
                    gaps.append((invalid_from, end))
                # Use raw integral for fractional boundary hours and uncompiled tail.
                first_available = max(raw_start.timestamp(), samples[0][0])
                if start % 3600 and first_available <= start:
                    windows.append((start, min(end, (int(start)//3600+1)*3600)))
                tail = int(end)//3600*3600
                if first_available <= tail and end > tail:
                    windows.append((max(start, tail), end))
                last_end = max((r["end"] for r in stats[POWER] if r["end"] <= end), default=start)
                if last_end < end and first_available <= last_end:
                    windows.append((max(start, last_end), end))
        if period.ongoing:
            power = self.power_status(now)
            if power["status"] != "complete":
                # Don't extend a cached, unavailable or stale last numeric history state.
                reported = self.hass.states.get(POWER)
                cutoff = getattr(reported, "last_reported", period.start)
                gaps.append((max(start, cutoff.timestamp()), end))
        native = None
        if not force_estimate and not period.ongoing and not gaps:
            native = await self.hass.async_add_executor_job(measured, start, end, stats[ENERGY], stats[POWER])
        data = native or await self.hass.async_add_executor_job(
            estimate, start, end, stats[POWER], samples, windows, gaps)
        return decorate(data, period, now)

    async def execute(self, operation, args):
        now = dt_util.utcnow().astimezone(UTC)
        if self.active_reads:
            return self.error("busy", "Az előző adatlekérés még befejeződik; kérlek, próbáld később.", now)
        try:
            if operation == "query":
                requested = resolve(args["period"], now)
            elif operation == "compare":
                a, b = comparison_periods(args["a"], args["b"], args.get("mode", "full_periods"), now)
            elif operation != "status":
                raise InvalidRequest("Ismeretlen lekérdezés.")
        except Clarification as err:
            return self.error("needs_clarification", str(err), now)
        except (InvalidRequest, ValueError, KeyError, TypeError, OverflowError):
            return self.error("invalid_request", "Érvénytelen időszak vagy dátum.", now)
        try:
            if not self.source_identity():
                return self.error("unavailable", "Az irodai mérő hozzárendelése megváltozott; ellenőrzés szükséges.", now)
            async with asyncio.timeout(TIMEOUT):
                if operation == "status":
                    return await self.status(now)
                if operation == "query":
                    return await self.calculate(requested, now)
                ra = await self.calculate(a, now)
                rb = await self.calculate(b, now)
                if ra["method"] != rb["method"]:
                    if ra["method"] == "device_energy":
                        ra = await self.calculate(a, now, True)
                    if rb["method"] == "device_energy":
                        rb = await self.calculate(b, now, True)
                ok = ra["status"] == rb["status"] == "complete"
                delta = ra["value"]-rb["value"] if ok else None
                percentage = delta/rb["value"]*100 if ok and rb["value"] else None
                different = (a.end-a.start) != (b.end-b.start)
                message = "Az időszakok adatai hiányosak, ezért nem tudom megbízhatóan összehasonlítani őket."
                if ok:
                    prefix = "Becslés szerint " if ra["method"] == "historical_estimate" else ""
                    b_label = b.label + (" egész nap" if b.key in ("yesterday", "day_before_yesterday") and args.get("mode", "full_periods") == "full_periods" else "")
                    if abs(delta) < 1e-12:
                        change = "nincs eltérés"
                    elif abs(delta) < .005:
                        change = "az eltérés kisebb egy század kilowattóránál"
                    else:
                        change = f"az első időszakban {decimal(abs(delta))} kilowattórával {'több' if delta > 0 else 'kevesebb'} fogyott"
                    message = f"{prefix}{a.label}: {decimal(ra['value'])} kilowattóra; {b_label}: {decimal(rb['value'])} kilowattóra; {change}"
                    if percentage is not None:
                        message += f", {decimal(abs(percentage), 1)} százalék eltérés"
                    elif rb["value"] == 0:
                        message += "; a viszonyítási érték nulla"
                    message += "."
                    if different:
                        message += " Az időszakok eltérő hosszúságúak."
                return {"status": "complete" if ok else "partial" if ra["value"] is not None or rb["value"] is not None else "no_data",
                        "target": TARGET, "a": ra, "b": rb, "difference_kwh": delta,
                        "percent": percentage, "different_durations": different, "mode": args.get("mode", "full_periods"),
                        "timezone": TZ.key, "queried_at": now.isoformat(), "message": message}
        except TimeoutError:
            return self.error("timeout", "A fogyasztási adatlekérés időtúllépés miatt nem fejeződött be.", now)
        except Exception:
            # Never serialize arbitrary exceptions: they can include configuration/SQL.
            LOGGER.error("Office energy read failed; no live operation was performed")
            return self.error("backend_error", "A fogyasztási adatok lekérése hibába ütközött.", now)

    @staticmethod
    def error(status, message, now):
        return {"status": status, "message": message, "target": TARGET,
                "queried_at": now.isoformat(), "timezone": TZ.key}

    async def status(self, now):
        data = await self.statistics(datetime(2000, 1, 1, tzinfo=UTC), now)
        availability = {}
        for entity, rows in data.items():
            usable = [r for r in rows if finite(r.get("mean" if entity == POWER else "sum"))]
            spans = merge([(r["start"], r["end"]) for r in usable])
            missing = holes(spans[0][0], spans[-1][1], spans) if spans else []
            availability[entity] = {"first_bucket": iso(spans[0][0]) if spans else None,
                                    "last_bucket_end": iso(spans[-1][1]) if spans else None,
                                    "resolution_seconds": 3600, "gap_count": len(missing),
                                    "gaps": [{"start": iso(a), "end": iso(b)} for a,b in missing],
                                    "method": "historical_estimate" if entity == POWER else "device_delta_reports"}
        result = self.power_status(now)
        result["availability"] = availability
        result["native_candidate_from"] = "2026-04-01T00:00:00+02:00"
        result["quality_notes"] = ["A régi energiaadatok nem mind megbízhatóak; napi ellenőrzés szükséges.",
                                   "Az összesített Tuya szenzor újratöltéskor nullázódhat.",
                                   "A statisztikai lefedettség nem bizonyít folyamatos fizikai mérést."]
        horizon = availability[POWER]["first_bucket"]
        if horizon:
            result["availability_message"] = f"Teljesítményből becsülhető múlt {horizon[:10]} óta van, {availability[POWER]['gap_count']} ismert statisztikai kieséssel. A régi kWh-adatok egy része megbízhatatlan."
        return result

    async def stop(self, _event):
        self.cache.clear()
