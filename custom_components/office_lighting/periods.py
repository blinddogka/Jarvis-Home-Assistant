"""Strict, backend-clock-based periods. No Home Assistant I/O."""
from calendar import monthrange
from dataclasses import dataclass
from datetime import datetime, date, time, timedelta, timezone
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Budapest")
UTC = timezone.utc
KEYS = ("today", "yesterday", "day_before_yesterday", "this_week", "last_week",
        "this_month", "last_month", "this_year", "last_year", "last_7_days", "last_30_days")
LABELS = dict(zip(KEYS, ("ma eddig", "tegnap", "tegnapelőtt", "ezen a héten eddig", "múlt héten",
                       "ebben a hónapban eddig", "múlt hónapban", "idén eddig", "tavaly",
                       "az elmúlt hét napban", "az elmúlt harminc napban")))

class InvalidRequest(ValueError):
    pass

class Clarification(InvalidRequest):
    pass

@dataclass(frozen=True)
class Period:
    start: datetime
    end: datetime
    label: str
    ongoing: bool = False
    key: str | None = None

    def json(self):
        return {"start": self.start.isoformat(), "end": self.end.isoformat(),
                "local_start": self.start.astimezone(TZ).isoformat(),
                "local_end": self.end.astimezone(TZ).isoformat(), "label": self.label,
                "ongoing": self.ongoing, "timezone": TZ.key}

def midnight(day):
    return datetime.combine(day, time(), TZ).astimezone(UTC)

def valid_date_spec(spec):
    if not isinstance(spec, dict) or not {"month", "day"} <= spec.keys() or spec.keys() - {"year", "month", "day"}:
        raise InvalidRequest("A dátumhoz hónap és nap szükséges; az év opcionális.")
    if any(type(value) is not int for value in spec.values()):
        raise InvalidRequest("A dátum mezői egész számok legyenek.")
    # Yearless February 29 is valid; the resolver looks for the latest leap year.
    try:
        date(spec.get("year", 2000), spec["month"], spec["day"])
    except ValueError as err:
        raise InvalidRequest("Érvénytelen naptári dátum.") from err
    return spec

def day_from_spec(spec, today):
    valid_date_spec(spec)
    if "year" in spec:
        return date(spec["year"], spec["month"], spec["day"])
    for year in range(today.year, max(0, today.year - 8), -1):
        try:
            day = date(year, spec["month"], spec["day"])
        except ValueError:
            continue
        if day <= today:
            return day
    raise InvalidRequest("Nem oldható fel a dátum.")

def validate_spec(spec):
    if not isinstance(spec, dict):
        raise InvalidRequest("Egyetlen időszakleírás szükséges.")
    if set(spec) == {"key"}:
        if not isinstance(spec["key"], str) or spec["key"] not in KEYS:
            raise InvalidRequest("Ismeretlen időszak.")
    elif set(spec) == {"date"}:
        valid_date_spec(spec["date"])
    elif set(spec) == {"from", "to"}:
        valid_date_spec(spec["from"])
        valid_date_spec(spec["to"])
        if ("year" in spec["from"]) != ("year" in spec["to"]):
            raise Clarification("Kérlek, a dátumtartomány mindkét évét add meg.")
    else:
        raise InvalidRequest("Az időszakkulcs, nap és dátumtartomány nem keverhető.")
    return spec

def resolve(spec, now):
    validate_spec(spec)
    if now.tzinfo is None:
        raise InvalidRequest("A backend órája nem tartalmaz időzónát.")
    now = now.astimezone(UTC)
    today = now.astimezone(TZ).date()
    key = spec.get("key")
    if key:
        start_day, end_day = today, None
        if key in ("yesterday", "day_before_yesterday"):
            start_day = today - timedelta(days=1 if key == "yesterday" else 2)
            end_day = start_day + timedelta(days=1)
        elif key in ("this_week", "last_week"):
            start_day = today - timedelta(days=today.weekday())
            if key == "last_week":
                end_day = start_day
                start_day -= timedelta(days=7)
        elif key in ("this_month", "last_month"):
            start_day = today.replace(day=1)
            if key == "last_month":
                end_day = start_day
                start_day = (start_day - timedelta(days=1)).replace(day=1)
        elif key in ("this_year", "last_year"):
            start_day = today.replace(month=1, day=1)
            if key == "last_year":
                end_day = start_day
                start_day = start_day.replace(year=start_day.year - 1)
        if key in ("last_7_days", "last_30_days"):
            start = now - timedelta(hours=168 if key == "last_7_days" else 720)
        else:
            start = midnight(start_day)
        end = midnight(end_day) if end_day else now
        return Period(start, end, LABELS[key], end_day is None, key)
    if "date" in spec:
        first = last = day_from_spec(spec["date"], today)
    else:
        last = day_from_spec(spec["to"], today)
        first = (date(last.year, spec["from"]["month"], spec["from"]["day"])
                 if "year" not in spec["from"] else day_from_spec(spec["from"], today))
    if first > last:
        raise Clarification("A kezdőnap későbbi a zárónapnál; kérlek, pontosítsd a dátumokat.")
    if first > today or last > today:
        raise Clarification("Jövőbeli időszakra nincs mért fogyasztásom.")
    label = first.isoformat() if first == last else f"{first.isoformat()} és {last.isoformat()} között"
    ongoing = last == today
    return Period(midnight(first), now if ongoing else midnight(last + timedelta(days=1)),
                  label + (" eddig" if ongoing else ""), ongoing)

def checked_local(local):
    """Reject missing and ambiguous wall times instead of picking a fold."""
    a, b = local.replace(tzinfo=TZ, fold=0), local.replace(tzinfo=TZ, fold=1)
    if a.utcoffset() != b.utcoffset() or a.astimezone(UTC).astimezone(TZ).replace(tzinfo=None) != local:
        raise Clarification("Az időátállítás miatt ez a helyi időpont nem egyértelmű; kérlek, pontosítsd.")
    return a.astimezone(UTC)

def comparison_periods(a, b, mode, now):
    pa, pb = resolve(a, now), resolve(b, now)
    if mode == "full_periods":
        return pa, pb
    if mode != "same_elapsed":
        raise InvalidRequest("Ismeretlen összehasonlítási mód.")
    local = now.astimezone(TZ)
    if (pa.key, pb.key) == ("today", "yesterday"):
        end = checked_local((local - timedelta(days=1)).replace(tzinfo=None))
    elif (pa.key, pb.key) == ("this_month", "last_month"):
        previous = pb.start.astimezone(TZ)
        if local.day > monthrange(previous.year, previous.month)[1]:
            end = pb.end
        else:
            end = checked_local(local.replace(year=previous.year, month=previous.month, tzinfo=None))
    else:
        raise Clarification("Az azonos időpontig összehasonlítást ma–tegnap vagy e hónap–múlt hónap párral kérd.")
    return pa, Period(pb.start, end, pb.label + " azonos helyi időpontig", False, pb.key)
