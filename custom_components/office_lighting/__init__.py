"""Home Assistant 2026.10.1 exclusive office lighting + read-only energy API."""
import probatio
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.helpers import device_registry as dr, llm
from homeassistant.util import dt as dt_util
from .executor import OfficeExecutor
from .policy import ATOM_DEVICE, DOMAIN, MODES, OFFICE_AREA, result, valid_apply
from .energy import EnergyBackend
from .energy_guard import RequestGuard
from .periods import KEYS, TZ, validate_spec, InvalidRequest

CONFIG_SCHEMA = probatio.Schema({probatio.Optional(DOMAIN): probatio.Schema({})}, extra=probatio.ALLOW_EXTRA)
DATE_SCHEMA = probatio.Schema({probatio.Required("month"): int, probatio.Required("day"): int, probatio.Optional("year"): int})
PERIOD_SCHEMA = probatio.Any(
    probatio.Schema({probatio.Required("key"): probatio.In(KEYS)}),
    probatio.Schema({probatio.Required("date"): DATE_SCHEMA}),
    probatio.Schema({probatio.Required("from"): DATE_SCHEMA, probatio.Required("to"): DATE_SCHEMA}))

def trusted_source(hass, context):
    if context.platform != "openai_conversation" or context.assistant != "conversation" or context.device_id != ATOM_DEVICE or context.context is None:
        return False
    device = dr.async_get(hass).async_get(ATOM_DEVICE)
    return device is not None and device.area_id == OFFICE_AREA

class ApplyTool(llm.Tool):
    name = "office_lighting_apply"
    integration = DOMAIN
    description = "Egyetlen teljes irodai jelenet vagy teljes lekapcsolás. Kizárólag egyértelmű, azonnali, támogatott kérésre. Sikert csak verified=true után mondj."
    parameters = probatio.Schema({probatio.Required("mode"): probatio.In(MODES)})
    annotations = llm.ToolAnnotations(read_only=False, destructive=False, idempotent=True, open_world=False)

    def __init__(self, executor, guard=None):
        self.executor = executor
        self.guard = guard or RequestGuard()
        self.consumed = False

    async def async_call(self, hass, tool_input, llm_context):
        if not trusted_source(hass, llm_context) or not valid_apply(tool_input.tool_args) or not self.guard.permits_apply():
            return llm.ToolResult(data=result("invalid_request", message="A kérés vagy az irodai forrás nem érvényes; fogyasztási kérdés nem kapcsolhat."), error=True)
        if self.consumed:
            return llm.ToolResult(data=result("invalid_request", message="Egy kérésre csak egy végrehajtás engedett."), error=True)
        self.consumed = True
        response = await self.executor.apply(tool_input.tool_args, llm_context.context)
        return llm.ToolResult(data=response, error=not response["verified"])

class StatusTool(llm.Tool):
    name = "office_lighting_status"
    integration = DOMAIN
    description = "Csak az öt irodai lámpa friss állapotát és a teljes jelenetegyezéseket olvassa. Nem vezérel."
    parameters = probatio.Schema({})
    annotations = llm.ToolAnnotations(read_only=True, destructive=False, idempotent=True, open_world=False)

    def __init__(self, executor):
        self.executor = executor

    async def async_call(self, hass, tool_input, llm_context):
        if not trusted_source(hass, llm_context) or tool_input.tool_args != {}:
            return llm.ToolResult(data=result("invalid_request", message="Az irodai forrás nem igazolt."), error=True)
        response = self.executor.status()
        return llm.ToolResult(data=response, error=not response["verified"])

class EnergyTool(llm.Tool):
    integration = DOMAIN
    annotations = llm.ToolAnnotations(read_only=True, destructive=False, idempotent=True, open_world=False)

    def __init__(self, backend, guard):
        self.backend, self.guard = backend, guard

    async def async_call(self, hass, tool_input, llm_context):
        self.guard.consume_energy()
        if not trusted_source(hass, llm_context):
            return llm.ToolResult(data={"status": "invalid_request", "message": "Az irodai forrás nem igazolt."}, error=True)
        args = tool_input.tool_args
        try:
            self.parameters(args)
            if self.operation == "query":
                validate_spec(args["period"])
            elif self.operation == "compare":
                validate_spec(args["a"])
                validate_spec(args["b"])
        except (probatio.Invalid, InvalidRequest, KeyError, TypeError):
            return llm.ToolResult(data={"status": "invalid_request", "message": "Érvénytelen fogyasztási paraméter."}, error=True)
        response = await self.backend.execute(self.operation, args)
        return llm.ToolResult(data=response, error=response["status"] in ("invalid_request", "backend_error", "timeout", "busy", "unavailable"))

class EnergyStatusTool(EnergyTool):
    name = "office_energy_status"
    operation = "status"
    description = "Friss irodai wattérték, hiteles backendidő, adathorizont és ismert hiányok. Nem kapcsol."
    parameters = probatio.Schema({})

class EnergyQueryTool(EnergyTool):
    name = "office_energy_query"
    operation = "query"
    description = "Office Table fogyasztás: időszakkulcs, konkrét nap (év opcionális), vagy mindkét napot beleértő from/to dátum. A számítást és a magyar választ a backend adja."
    parameters = probatio.Schema({probatio.Required("period"): PERIOD_SCHEMA})

class EnergyCompareTool(EnergyTool):
    name = "office_energy_compare"
    operation = "compare"
    description = "Két irodai időszak összevetése. full_periods: mindkettő saját időszaka; same_elapsed: ma–tegnap vagy e hónap–múlt hónap azonos helyi időpontig. Hiányos adatból nincs rangsor."
    parameters = probatio.Schema({probatio.Required("a"): PERIOD_SCHEMA, probatio.Required("b"): PERIOD_SCHEMA,
                                  probatio.Optional("mode"): probatio.In(("full_periods", "same_elapsed"))})

class OfficeAPI(llm.API):
    async def async_get_api_instance(self, llm_context):
        executor = self.hass.data[DOMAIN]
        allowed = trusted_source(self.hass, llm_context)
        guard = RequestGuard()
        tools = []
        if allowed:
            if not guard.read_only:
                tools.append(ApplyTool(executor, guard))
            tools.append(StatusTool(executor))
            backend = self.hass.data.get(DOMAIN + "_energy")
            if backend:
                tools.extend(cls(backend, guard) for cls in (EnergyStatusTool, EnergyQueryTool, EnergyCompareTool))
        now = dt_util.utcnow().astimezone(TZ).isoformat()
        prompt = (f"Az igazolt irodai ATOM kérdez. Hiteles backendidő: {now}; időzóna Europe/Budapest. "
                  "Az iroda/asztal fogyasztása kizárólag az Office Table konnektor fogyasztóit jelenti. "
                  "Fogyasztási kérdésre csak energia/status eszközt használj, nulla világítási apply hívással. "
                  "A számszerű válaszhoz az energiaeszköz message mezőjét közöld, beleértve a becslést, hiányt és eltérő időhosszt. "
                  "Ne számolj önállóan, ne állíts adatot eszköz nélkül. Ébresztésenkénti tartós memória nem garantált. "
                  "Nincs költségszámítás vagy konnektorkapcsolás. Világítási sikert csak verified=true után mondj; nincs automatikus újrapróba."
                  if allowed else "A kérés forrása nem az igazolt irodai ATOM. Nincs irodai eszközöd; ne állíts műveletet vagy mért adatot.")
        return llm.APIInstance(api=self, llm_context=llm_context, api_prompt=prompt, tools=tools)

async def async_setup(hass, config):
    executor, backend = OfficeExecutor(hass), EnergyBackend(hass)
    hass.data[DOMAIN], hass.data[DOMAIN + "_energy"] = executor, backend
    unregister = llm.async_register_api(hass, OfficeAPI(hass=hass, id=DOMAIN, name="AiLICE Iroda – világítás és fogyasztás"))
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, executor.stop)
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, backend.stop)
    async def unregister_api(_event):
        unregister()
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, unregister_api)
    return True
