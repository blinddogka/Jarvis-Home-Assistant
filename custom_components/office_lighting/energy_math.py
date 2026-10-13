"""Independent interval arithmetic, estimates, and measured-energy screening."""
from datetime import datetime, timedelta, timezone
from math import isfinite
from .periods import TZ

NATIVE_START = datetime(2026, 4, 1, tzinfo=TZ).timestamp()

def finite(value):
    return type(value) in (int, float) and isfinite(value)

def merge(spans):
    result = []
    for start, end in sorted(spans, key=lambda span: (span[0], span[1])):
        if end <= start:
            continue
        if result and start <= result[-1][1]:
            result[-1][1] = max(end, result[-1][1])
        else:
            result.append([start, end])
    return result

def holes(start, end, spans):
    result, cursor = [], start
    for a, b in merge(spans):
        a, b = max(start, a), min(end, b)
        if b <= a:
            continue
        if a > cursor:
            result.append([cursor, a])
        cursor = max(cursor, b)
    if cursor < end:
        result.append([cursor, end])
    return result

def estimate(start, end, rows, samples=(), raw_windows=(), raw_gaps=()):
    """Disjoint statistical buckets plus raw left-held power in boundary windows.

    Invalid raw states break the integral; statistics never fill these holes.
    Historic fractional buckets are explicitly estimates, not precise readings.
    """
    total, covered, fractional = 0.0, [], False
    windows = merge(raw_windows)
    for row in rows:
        if not finite(row.get("mean")) or row["mean"] < 0:
            continue
        a, b = max(start, row["start"]), min(end, row["end"])
        segments = holes(a, b, windows + list(raw_gaps)) if b > a else []
        for x, y in segments:
            total += row["mean"] * (y-x) / 3_600_000
            covered.append((x, y))
            fractional |= x != row["start"] or y != row["end"]
    samples = sorted(samples, key=lambda sample: sample[0])
    for a, b in windows:
        a, b = max(a, start), min(b, end)
        for i, (t, value) in enumerate(samples):
            stop = samples[i+1][0] if i+1 < len(samples) else b
            x, y = max(a, t), min(b, stop)
            if x < y and finite(value) and value >= 0:
                for u, v in holes(x, y, raw_gaps):
                    total += value * (v-u) / 3_600_000
                    covered.append((u, v))
    covered = merge(covered)
    missing = holes(start, end, covered)
    return {"value": total if covered else None, "coverage": covered, "missing": missing,
            "status": "complete" if not missing else "partial" if covered else "no_data",
            "method": "historical_estimate", "fractional_bucket_estimate": fractional,
            "coverage_basis": "retained_statistics_and_history; not proof of continuous physical measurement"}

def measured(start, end, energy, power):
    """Only screened, closed calendar/hour-aligned periods, with predecessor sums.

    Screen full local days (including 23/25-hour days). No negative sums, no
    gap bridging and no trusting frozen zero-energy days with nonzero power.
    """
    if start < NATIVE_START or start % 3600 or end % 3600:
        return None
    first = datetime.fromtimestamp(start, timezone.utc).astimezone(TZ).date()
    last = datetime.fromtimestamp(end - .001, timezone.utc).astimezone(TZ).date()
    day_start = datetime.combine(first, datetime.min.time(), TZ).timestamp()
    day_end = datetime.combine(last + timedelta(days=1), datetime.min.time(), TZ).timestamp()
    em, pm = {r["start"]: r for r in energy}, {r["start"]: r for r in power}
    total, cursor, by_day = 0.0, day_start, {}
    while cursor < day_end:
        row, previous, watts = em.get(cursor), em.get(cursor-3600), pm.get(cursor)
        if not row or not previous or not watts:
            return None
        if row["end"] != cursor+3600 or previous["end"] != cursor or watts["end"] != cursor+3600:
            return None
        if not finite(row.get("sum")) or not finite(previous.get("sum")) or not finite(watts.get("mean")):
            return None
        delta = row["sum"]-previous["sum"]
        if delta < -1e-9 or watts["mean"] < 0:
            return None
        day = datetime.fromtimestamp(cursor, timezone.utc).astimezone(TZ).date()
        bucket = by_day.setdefault(day, [0.0, 0.0])
        bucket[0] += max(0.0, delta)
        bucket[1] += watts["mean"] / 1000
        if start <= cursor < end:
            total += max(0.0, delta)
        cursor += 3600
    if any(abs(e-p) > max(.03, .15*p) for e, p in by_day.values()):
        return None
    return {"value": total, "coverage": [[start, end]], "missing": [], "status": "complete",
            "method": "device_energy", "coverage_basis": "screened_recorder_buckets",
            "source_semantics": "device_delta_reports_accumulated_by_tuya; recorder_reset_aware_sum"}
