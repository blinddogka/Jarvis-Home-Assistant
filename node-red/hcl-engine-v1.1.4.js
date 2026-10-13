/************************************************************
 * HCL Engine (Node-RED Function)
 * @version 1.1.4
 *
 * Outputs:
 *   1) HA Action messages (for node-red-contrib-home-assistant-websocket Action node)
 *   2) CSV log lines (string payload) + msg.filename
 *   3) Debug object (payload)
 *   4) MQTT messages (msg.topic + msg.payload JSON string)
 *
 * v1.1.4 PATCH (eles debug alapjan, 2026-08-14 22:20):
 *  - B4: amig a sotetseg-detektor megerositese (persistEnter) tart, a motor eddig vakon
 *        "day" fazist adott. Igy ejjel 22:20-kor, -17 fokos napmagassagnal is nappali
 *        profil ment ki (WC 60%). Mostantol: ha a sotetseg-jel all ES a nap a belepesi
 *        kuszob alatt van, a fazis "evening" (phase_reason: darkness_pending).
 *        Ez erinti a hidegindulast (deploy/restart) es minden esti atmenetet.
 *
 * v1.1.3 PATCH (naplóelemzés alapján, 156 nap / 13 833 esemény):
 *  - B1: a reggeli ablakból kilepve nem oroklodik tovabb a hajnali eveningActive allapot
 *        (a naplo szerint 61 alkalommal valtott morning -> evening 31-39 fokos napmagassagnal)
 *  - B2: a fix reggeli fenyero (WC/konyha) ala nem nyomja a felfutas szorzoja a felenel tovabb
 *        (a WC reggel atlag 11,8%, minimum 5% fenyerot kapott)
 *  - B3: a HA ejszakai idojaras-allapotai (clear-night, partlycloudy-night) bekerultek a gloom terkepbe
 *
 * v1.1.2 PATCH (helper mapping alignment):
 *  - Evening/Darkness helper mapping aligned to existing hcl_evening_* helpers (no HA helper rename needed)
 *  - Split persistence: enter_confirm_sec vs release_confirm_sec
 *  - Evening minimum hold uses seconds helper (hcl_evening_min_hold_sec)
 *  - Room daylight weight helper is used in score weighting (sum weights = 1)
 *  - cfgSet updated so these helpers trigger immediate recompute on change
 ************************************************************/

const VERSION = "1.1.4";

// ============================================================
// CONFIG — EDIT THESE ENTITY IDS / MAPPINGS
// ============================================================
const ENTITIES = {
  // Master enable + schedule helpers
  HCL_ENABLE: "input_boolean.hcl_enable",
  SLEEP_START: "input_datetime.hcl_sleep_start", // "23:30:00"
  WAKE_TIME: "input_datetime.hcl_wake_time",     // "06:00:00" (optional; default fallback in parseTimeHHMM)
  PROFILE: "input_select.hcl_profile",           // Auto/Relax/Focus/Night/Cleaning/TV

  // Global modes
  VACATION: "input_boolean.vacation",
  CLEANING: "input_boolean.cleaning",
  GUESTS: "input_boolean.guests",

  // Sensors
  OUTDOOR_LUX: "sensor.balcony_sensor_2c0ae8_balcony_illuminance",
  SUN: "sun.sun",
  WEATHER: "weather.openweathermap", // optional

  // PIR sensors (ONLY these are auto; TOILET mapping)
  PIR_TOILET: "binary_sensor.present_sensor_occupancy", // Z2M "present sensor" occupancy in HA
  PIR_TOILET_LEGACY: "binary_sensor.toilet_pir",        // optional legacy HA PIR entity (kept for compatibility)

  // Toilet PIR direct Zigbee2MQTT topic (optional input path)
  PIR_TOILET_Z2M_TOPIC: "zigbee2mqtt/present sensor"
};

// Optional helper knobs (if missing in HA, defaults are used)
const HELPERS = {
  // Manual override (VALUE STILL IN MINUTES)
  MANUAL_OVERRIDE: "input_number.hcl_manual_override",
  MANUAL_OVERRIDE_LEGACY_MIN: "input_number.hcl_manual_override_min",

  // PIR OFF delays (VALUE IN SECONDS)
  TOILET_OFF_DELAY: "input_number.hcl_toilet_off_delay",
  TOILET_OFF_DELAY_LEGACY_MIN: "input_number.hcl_toilet_off_delay_min",   // legacy (minutes)
  KITCHEN_OFF_DELAY: "input_number.hcl_kitchen_off_delay",
  KITCHEN_OFF_DELAY_LEGACY_MIN: "input_number.hcl_kitchen_off_delay_min", // legacy (minutes)

  TOILET_NIGHT_BRI: "input_number.hcl_toilet_night_brightness",
  TOILET_NIGHT_BRI_MAX: "input_number.hcl_toilet_night_brightness_max",
  KITCHEN_NIGHT_BRI: "input_number.hcl_kitchen_night_brightness",
  KITCHEN_NIGHT_BRI_MAX: "input_number.hcl_kitchen_night_brightness_max",

  TOILET_MORNING_BRI: "input_number.hcl_toilet_morning_brightness",
  KITCHEN_MORNING_BRI: "input_number.hcl_kitchen_morning_brightness",

  DAYLIGHT_TRANSMITTANCE: "input_number.hcl_daylight_transmittance",
  SHADE_OPEN: "input_number.hcl_shade_factor_open",
  SHADE_CLOSED: "input_number.hcl_shade_factor_closed",

  UPDATE_INTERVAL_SEC: "input_number.hcl_update_interval_sec",
  BRI_THRESHOLD_PCT: "input_number.hcl_brightness_threshold_pct",
  RATE_LIMIT_PCT: "input_number.hcl_rate_limit_pct_per_update",
  KELVIN_THRESHOLD: "input_number.hcl_kelvin_threshold",

  // Profile brightness multipliers (enable + multipliers)
  PROFILE_BRI_ENABLE: "input_boolean.hcl_profile_brightness_enable",
  BRI_MULT_AUTO: "input_number.hcl_bri_mult_auto",
  BRI_MULT_RELAX: "input_number.hcl_bri_mult_relax",
  BRI_MULT_FOCUS: "input_number.hcl_bri_mult_focus",
  BRI_MULT_CLEANING: "input_number.hcl_bri_mult_cleaning",
  BRI_MULT_TV: "input_number.hcl_bri_mult_tv",
  BRI_MULT_NIGHT: "input_number.hcl_bri_mult_night",

  // ---- v1.1.x phase helpers ----
  MORNING_ENABLE: "input_boolean.hcl_morning_enable",
  MORNING_START_MODE: "input_select.hcl_morning_start_mode", // sunrise | fixed | earlier-of | later-of
  MORNING_FIXED_START: "input_datetime.hcl_morning_fixed_start",
  MORNING_END: "input_datetime.hcl_morning_end",
  MORNING_RAMP_START_FACTOR: "input_number.hcl_morning_ramp_start_factor", // 0..1 (or 0..100 -> normalized)
  MORNING_RAMP_CURVE: "input_number.hcl_morning_ramp_curve",

  // v1.1.2: align darkness/evening helpers to existing HA helpers (no rename)
  DARKNESS_DETECT_ENABLE: "input_boolean.hcl_evening_dark_detect_enable",
  DARKNESS_SUN_EL_ENTER: "input_number.hcl_evening_sun_elevation_enter",
  DARKNESS_SUN_EL_EXIT: "input_number.hcl_evening_sun_elevation_exit",
  DARKNESS_OUTLUX_EMA_ENTER: "input_number.hcl_evening_outlux_ema_enter",
  DARKNESS_OUTLUX_EMA_EXIT: "input_number.hcl_evening_outlux_ema_exit",
  DARKNESS_USE_WEATHER: "input_boolean.hcl_evening_use_weather",
  WEATHER_GLOOM_BOOST: "input_number.hcl_evening_weather_gloom_boost",
  DARKNESS_USE_ROOM_DAYLIGHT: "input_boolean.hcl_evening_use_room_daylight_estimate",

  // The following remain optional/default if not present (per requirement)
  DARKNESS_ENTER_SCORE: "input_number.hcl_darkness_enter_score",
  DARKNESS_EXIT_SCORE: "input_number.hcl_darkness_exit_score",
  DARKNESS_ROOM_DAY_RATIO_ENTER: "input_number.hcl_darkness_room_day_ratio_enter",
  DARKNESS_ROOM_DAY_RATIO_EXIT: "input_number.hcl_darkness_room_day_ratio_exit",

  // v1.1.2: persistence and hold (seconds)
  EVENING_CONFIRM_SEC: "input_number.hcl_evening_confirm_sec",
  EVENING_RELEASE_CONFIRM_SEC: "input_number.hcl_evening_release_confirm_sec",
  EVENING_MIN_HOLD_SEC: "input_number.hcl_evening_min_hold_sec",
  EVENING_ROOM_DAYLIGHT_WEIGHT: "input_number.hcl_evening_room_daylight_weight",

  DEBUG_VERBOSE: "input_boolean.hcl_debug_verbose"
};

// Rooms (EDIT lights and covers where needed)
const ROOMS = {
  corridor: { lights: [], mqttTopics: ["zigbee2mqtt/Corridor1/set", "zigbee2mqtt/Corridor2/set"], windows: [] },
  storage:  { lights: ["light.extended_color_light_2"], mqttTopics: [], windows: [] },

  // TOILET: keep legacy group/entity if exists + actual Hue ceiling
  toilet:   { lights: ["light.toilet", "light.extended_color_light_2_2"], mqttTopics: [], windows: [] },

  office:   { lights: ["light.hue_color_spot_1", "light.hue_color_spot_2", "light.hue_color_spot_3"], mqttTopics: [], windows: [] },

  bedroom: {
    lights: ["light.office_self_5", "light.bedroom_ambient1", "light.bedroom_ambient2"],
    mqttTopics: [],
    windows: [
      { az: 205, cover: "cover.bedroom_right", w: 1.0 },
      { az: 169, cover: "cover.bedroom_left",  w: 1.0 }
    ]
  },

  living: {
    lights: ["light.living_ambient"],
    mqttTopics: ["zigbee2mqtt/LVcelling/cct/set"],
    windows: [
      { az: 205, cover: "cover.living_right", w: 1.0 },
      { az: 148, cover: "cover.living_left",  w: 1.0 },
      { az: 274, cover: "cover.living_door",  w: 1.2 }
    ]
  },

  // Legacy placeholder (kept for defaults/daylight estimation compat)
  kitchen: {
    lights: [],
    mqttTopics: [],
    windows: [{ az: 274, cover: "cover.living_door", w: 0.35 }]
  }
};

// ---------- TS0044 mapping ----------
const TS0044_DEFAULT_ACTIONS = {
  "1_single": { cmd: "ROOM_TOGGLE" },
  "1_double": { cmd: "SCENE_APPLY", args: { sceneKey: "RELAX" } },
  "1_hold": { cmd: "MANUAL_TOGGLE" },

  "2_single": { cmd: "PROFILE_SET", args: { profile: "Auto" } },
  "2_double": { cmd: "PROFILE_SET", args: { profile: "TV" } },

  "3_single": { cmd: "PROFILE_SET", args: { profile: "Relax" } },
  "3_double": { cmd: "PROFILE_SET", args: { profile: "Focus" } },

  "4_single": { cmd: "PROFILE_SET", args: { profile: "Cleaning" } },
  "4_double": { cmd: "PROFILE_SET", args: { profile: "Night" } }
};

const TS0044 = {
  "0x943469fffe7ce662": { room: "office", actions: TS0044_DEFAULT_ACTIONS }
};

const SCENES = {};

// Corridor control topics
const CORRIDOR = {
  hueDimmerActionTopic: "zigbee2mqtt/CorridorHue/action",
  tasmotaButtonTopic: "stat/Corridorsw/button"
};

// Living + Bedroom Tasmota buttons, Storage relay power, TOILET wall switch power
const SWITCH_TOPICS = {
  living_button: "stat/TesztSW/RESULT",
  bedroom_button: "stat/SW_BadR/RESULT",
  storage_power: "stat/Suffny/POWER",
  toilet_power: "stat/ToiletSW/POWER1"
};

// Force brightness-only on specific HA light entities
const FORCE_BRI_ONLY = new Set(["light.office_self_5"]);

// ============================================================
// DEFAULTS
// ============================================================
const DEFAULTS = {
  manualOverrideMin: 120,

  offDelaySec: { toilet: 180, kitchen: 600 },

  night: {
    toilet_bri: 10, toilet_bri_max: 15, toilet_kelvin: 2200,
    kitchen_bri: 10, kitchen_bri_max: 15, kitchen_kelvin: 2200
  },
  morning: {
    toilet_bri: 12, toilet_kelvin: 2700,
    kitchen_bri: 25, kitchen_kelvin: 3000
  },

  emaAlpha: 0.15,
  transmittance: 0.70,
  shadeOpenFactor: 1.0,
  shadeClosedFactor: 0.15,

  daylightGain: {
    living: 0.35, bedroom: 0.25, kitchen: 0.20, office: 0.10,
    corridor: 0.05, toilet: 1.55, storage: 0.00
  },

  briAtFullDeficit: { living: 70, bedroom: 55, kitchen: 95, office: 60, corridor: 90, toilet: 80, storage: 90 },
  gamma: 0.85,
  minBrightness: { living: 5, bedroom: 3, kitchen: 5, office: 10, corridor: 35, toilet: 2, storage: 5 },
  maxBrightness: { living: 90, bedroom: 80, kitchen: 100, office: 100, corridor: 100, toilet: 60, storage: 100 },

  targetLux: {
    day: { living: 250, bedroom: 180, kitchen: 300, office: 350, corridor: 320, toilet: 250, storage: 250 },
    evening: { living: 160, bedroom: 120, kitchen: 180, office: 200, corridor: 180, toilet: 190, storage: 190 },
    night: { living: 30, bedroom: 10, kitchen: 30, office: 30, corridor: 15, toilet: 20, storage: 20 }
  },

  updateEverySec: 120,
  thresholdBriPct: 8,
  rateLimitPctPerUpdate: 8,
  kelvinThreshold: 150,
  transitionSec: { fast: 1, normal: 3, ramp: 0 },

  profileBriEnableDefault: false,
  profileBriMultDefault: { Auto: 1.00, Relax: 0.85, Focus: 1.10, Cleaning: 1.25, TV: 0.75, Night: 0.60 },

  // v1.1.x phase defaults
  phase: {
    morningEnable: true,
    morningStartMode: "earlier-of",
    morningFixedStart: "05:58",
    morningEnd: "10:00",
    morningRampStartFactor: 0.30,
    morningRampCurve: 1.35,

    darknessDetectEnable: true,
    darknessSunElEnter: 2.0,
    darknessSunElExit: 6.0,
    darknessOutLuxEmaEnter: 2500,
    darknessOutLuxEmaExit: 7000,
    darknessEnterScore: 0.62,
    darknessExitScore: 0.42,
    darknessPersistSec: 300,        // fallback default for both confirms if helpers missing
    eveningMinHoldMin: 45,          // fallback default (minutes) -> used only if sec helper missing

    darknessUseWeather: true,
    weatherGloomBoost: 0.15,
    darknessUseRoomDaylight: false,
    darknessRoomDayRatioEnter: 0.22,
    darknessRoomDayRatioExit: 0.45,

    debugVerbose: false,

    // v1.1.2 default room daylight weight (when enabled)
    eveningRoomDaylightWeight: 0.15
  },

  // Zigbee2MQTT CT range in mireds
  z2mColorTempMiredMin: 153,
  z2mColorTempMiredMax: 500,

  // RAMP settings
  rampIntervalMs: 200,
  rampStepPct: 2,
  rampSafetyMs: 60000,

  // PIR dedupe
  pirDedupeMs: 250,

  // CSV defaults
  csvDefaultFilename: "/homeassistant/www/hcl_log_v110.csv",
  csvHeaderOnBoot: true
};

// ============================================================
// STATE / UTIL
// ============================================================
const states = global.get("homeassistant")?.homeAssistant?.states || {};

function toIso(ts = Date.now()) { return new Date(ts).toISOString(); }
function clamp(min, v, max) { return Math.max(min, Math.min(max, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function deg2rad(d) { return d * Math.PI / 180; }
function wrapTo180(deg) {
  let d = ((deg + 180) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}
function smoothstep01(t) {
  const x = clamp(0, Number(t) || 0, 1);
  return x * x * (3 - 2 * x);
}
function darkNormLowerIsDarker(value, enterDark, exitBright) {
  const v = Number(value);
  if (!Number.isFinite(v)) return 0;
  const a = Number(enterDark);
  const b = Number(exitBright);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return v <= a ? 1 : 0;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi === lo) return v <= lo ? 1 : 0;
  return clamp(0, (hi - v) / (hi - lo), 1);
}

function getState(entityId) { return states[entityId] || null; }
function getStateStr(entityId, def = null) {
  const s = getState(entityId);
  return s ? String(s.state) : def;
}
function getNumber(entityId, def = 0) {
  const raw = getStateStr(entityId, null);
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : def;
}
function hasEntity(entityId) { return Boolean(entityId && states[entityId]); }
function getHelperNumber(entityId, def) {
  if (!hasEntity(entityId)) return def;
  return getNumber(entityId, def);
}
function getHelperBool(entityId, def = false) {
  if (!hasEntity(entityId)) return def;
  const s = getStateStr(entityId, null);
  if (s === null) return def;
  return ["on", "true", "1", "yes", "y"].includes(String(s).toLowerCase());
}
function getHelperStr(entityId, def = "") {
  if (!hasEntity(entityId)) return def;
  const s = getStateStr(entityId, null);
  return (s === null || s === undefined) ? def : String(s);
}

// strict numeric parsing for sensors (unknown/unavailable -> NaN)
function getNumberStrict(entityId) {
  const raw = getStateStr(entityId, null);
  if (raw === null || raw === undefined) return NaN;
  const s = String(raw).trim().toLowerCase();
  if (!s || s === "unknown" || s === "unavailable" || s === "none") return NaN;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function parseTimeHHMM(entityId, defHHMM) {
  const raw = getStateStr(entityId, defHHMM);
  const m = /^(\d{1,2}):(\d{2})/.exec(raw);
  if (!m) return { h: Number(defHHMM.slice(0, 2)), m: Number(defHHMM.slice(3, 5)) };
  return { h: Number(m[1]), m: Number(m[2]) };
}
function minutesSinceMidnight(ts) {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
}
function inWindow(nowMin, startMin, endMin) {
  if (startMin <= endMin) return nowMin >= startMin && nowMin < endMin;
  return nowMin >= startMin || nowMin < endMin;
}

function isLightOn(entityId) { return getStateStr(entityId, "off") === "on"; }
function anyLightOnHA(room) {
  const ids = ROOMS[room]?.lights || [];
  return ids.some(id => id && isLightOn(id));
}
function anyRoomOn(ctx, room) {
  if (anyLightOnHA(room)) return true;
  const cfg = ROOMS[room];
  if (cfg?.mqttTopics?.length) return Boolean(ctx.roomState?.[room]?.mqttOn);
  return false;
}
function isRoomConsideredOn(ctx, room) {
  if (anyRoomOn(ctx, room)) return true;
  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  const ts = Number(last.ts ?? 0);
  return ts > 0 && (Date.now() - ts) < 15000;
}
function getCoverPosition(entityId) {
  const s = getState(entityId);
  if (!s) return 100;
  const pos = s.attributes?.current_position;
  if (Number.isFinite(pos)) return clamp(0, Number(pos), 100);
  const st = String(s.state);
  if (st === "closed") return 0;
  if (st === "open") return 100;
  return 100;
}

// Kelvin → RGB fallback
function kelvinToRGB(kelvin) {
  const temp = kelvin / 100;
  let r, g, b;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }
  return [clamp(0, Math.round(r), 255), clamp(0, Math.round(g), 255), clamp(0, Math.round(b), 255)];
}

function lightKelvinClamp(entityId, desiredK) {
  const s = getState(entityId);
  if (!s) return clamp(2200, desiredK, 6500);
  const a = s.attributes || {};
  if (Number.isFinite(a.min_color_temp_kelvin) && Number.isFinite(a.max_color_temp_kelvin)) {
    return clamp(Number(a.min_color_temp_kelvin), desiredK, Number(a.max_color_temp_kelvin));
  }
  if (Number.isFinite(a.min_mireds) && Number.isFinite(a.max_mireds)) {
    const maxK = Math.floor(1000000 / Number(a.min_mireds));
    const minK = Math.floor(1000000 / Number(a.max_mireds));
    return clamp(minK, desiredK, maxK);
  }
  return clamp(2200, desiredK, 6500);
}
function supportsColorTemp(entityId) {
  const s = getState(entityId);
  if (!s) return false;
  const modes = s.attributes?.supported_color_modes;
  if (Array.isArray(modes)) return modes.includes("color_temp") || modes.includes("color_temperature") || modes.includes("white");
  return Boolean(s.attributes?.min_mireds || s.attributes?.min_color_temp_kelvin);
}
function supportsRGB(entityId) {
  const s = getState(entityId);
  if (!s) return false;
  const modes = s.attributes?.supported_color_modes;
  if (!Array.isArray(modes)) return false;
  return modes.some(m => ["hs", "xy", "rgb", "rgbw", "rgbww"].includes(String(m)));
}
function getProfile() { return getStateStr(ENTITIES.PROFILE, "Auto") || "Auto"; }
function getModes() {
  return {
    vacation: (getStateStr(ENTITIES.VACATION, "off") === "on"),
    cleaning: (getStateStr(ENTITIES.CLEANING, "off") === "on"),
    guests: (getStateStr(ENTITIES.GUESTS, "off") === "on")
  };
}

function getSunAnchors(ctx) {
  const sun = getState(ENTITIES.SUN);
  const attrs = sun?.attributes || {};
  const nextRising = attrs.next_rising ? Date.parse(attrs.next_rising) : NaN;
  const nextSetting = attrs.next_setting ? Date.parse(attrs.next_setting) : NaN;
  const now = Date.now();

  let sunrise = Number.isFinite(nextRising) ? nextRising : NaN;
  let sunset = Number.isFinite(nextSetting) ? nextSetting : NaN;

  if (Number.isFinite(sunrise) && sunrise > now + 6 * 3600 * 1000) sunrise -= 24 * 3600 * 1000;
  else if (Number.isFinite(sunrise) && sunrise < now - 18 * 3600 * 1000) sunrise += 24 * 3600 * 1000;

  if (Number.isFinite(sunset) && sunset > now + 12 * 3600 * 1000) sunset -= 24 * 3600 * 1000;
  else if (Number.isFinite(sunset) && sunset < now - 12 * 3600 * 1000) sunset += 24 * 3600 * 1000;

  const azRaw = Number(attrs.azimuth);
  const elRaw = Number(attrs.elevation);

  if (Number.isFinite(azRaw)) ctx.sunAzLastGood = azRaw;
  if (Number.isFinite(elRaw)) ctx.sunElLastGood = elRaw;

  const az = Number.isFinite(azRaw) ? azRaw : (Number.isFinite(ctx.sunAzLastGood) ? ctx.sunAzLastGood : null);
  const el = Number.isFinite(elRaw) ? elRaw : (Number.isFinite(ctx.sunElLastGood) ? ctx.sunElLastGood : null);

  return { sunrise, sunset, azimuth: az, elevation: el };
}

function legacyTimeSegment(now, sleepStartMin, wakeMin, profile) {
  const nowMin = minutesSinceMidnight(now);
  const isNight = inWindow(nowMin, sleepStartMin, wakeMin) || profile === "Night";
  if (isNight) return "night";
  if (nowMin >= 17 * 60) return "evening";
  return "day";
}

function getRuntimeParams() {
  const enableProfileBri = getHelperBool(HELPERS.PROFILE_BRI_ENABLE, DEFAULTS.profileBriEnableDefault);

  const mult = {
    Auto: getHelperNumber(HELPERS.BRI_MULT_AUTO, DEFAULTS.profileBriMultDefault.Auto),
    Relax: getHelperNumber(HELPERS.BRI_MULT_RELAX, DEFAULTS.profileBriMultDefault.Relax),
    Focus: getHelperNumber(HELPERS.BRI_MULT_FOCUS, DEFAULTS.profileBriMultDefault.Focus),
    Cleaning: getHelperNumber(HELPERS.BRI_MULT_CLEANING, DEFAULTS.profileBriMultDefault.Cleaning),
    TV: getHelperNumber(HELPERS.BRI_MULT_TV, DEFAULTS.profileBriMultDefault.TV),
    Night: getHelperNumber(HELPERS.BRI_MULT_NIGHT, DEFAULTS.profileBriMultDefault.Night)
  };

  const manualMin = hasEntity(HELPERS.MANUAL_OVERRIDE)
    ? getHelperNumber(HELPERS.MANUAL_OVERRIDE, DEFAULTS.manualOverrideMin)
    : getHelperNumber(HELPERS.MANUAL_OVERRIDE_LEGACY_MIN, DEFAULTS.manualOverrideMin);

  const toiletOffDelaySec = hasEntity(HELPERS.TOILET_OFF_DELAY)
    ? getHelperNumber(HELPERS.TOILET_OFF_DELAY, DEFAULTS.offDelaySec.toilet)
    : (getHelperNumber(HELPERS.TOILET_OFF_DELAY_LEGACY_MIN, DEFAULTS.offDelaySec.toilet / 60) * 60);

  const kitchenOffDelaySec = hasEntity(HELPERS.KITCHEN_OFF_DELAY)
    ? getHelperNumber(HELPERS.KITCHEN_OFF_DELAY, DEFAULTS.offDelaySec.kitchen)
    : (getHelperNumber(HELPERS.KITCHEN_OFF_DELAY_LEGACY_MIN, DEFAULTS.offDelaySec.kitchen / 60) * 60);

  const morningStartModeRaw = String(getHelperStr(HELPERS.MORNING_START_MODE, DEFAULTS.phase.morningStartMode)).toLowerCase();
  const morningStartMode = ["sunrise", "fixed", "earlier-of", "later-of"].includes(morningStartModeRaw)
    ? morningStartModeRaw
    : DEFAULTS.phase.morningStartMode;

  const morningFixedStart = parseTimeHHMM(HELPERS.MORNING_FIXED_START, DEFAULTS.phase.morningFixedStart);
  const morningEnd = parseTimeHHMM(HELPERS.MORNING_END, DEFAULTS.phase.morningEnd);

  let morningRampStartFactor = getHelperNumber(HELPERS.MORNING_RAMP_START_FACTOR, DEFAULTS.phase.morningRampStartFactor);
  if (morningRampStartFactor > 1.0) morningRampStartFactor = morningRampStartFactor / 100.0;

  // v1.1.2: enter/exit confirm seconds + min hold seconds + room daylight weight
  const persistEnterSec = Math.max(0, getHelperNumber(HELPERS.EVENING_CONFIRM_SEC, DEFAULTS.phase.darknessPersistSec));
  const persistExitSec = Math.max(0, getHelperNumber(HELPERS.EVENING_RELEASE_CONFIRM_SEC, DEFAULTS.phase.darknessPersistSec));

  const eveningMinHoldSec = Math.max(0, getHelperNumber(
    HELPERS.EVENING_MIN_HOLD_SEC,
    Math.max(0, Number(DEFAULTS.phase.eveningMinHoldMin || 0) * 60)
  ));

  const roomDayWeight = clamp(0,
    getHelperNumber(HELPERS.EVENING_ROOM_DAYLIGHT_WEIGHT, DEFAULTS.phase.eveningRoomDaylightWeight),
    0.5
  );

  return {
    manualOverrideMin: manualMin,

    offDelayToiletSec: toiletOffDelaySec,
    offDelayKitchenSec: kitchenOffDelaySec,

    toiletNightBri: getHelperNumber(HELPERS.TOILET_NIGHT_BRI, DEFAULTS.night.toilet_bri),
    toiletNightBriMax: getHelperNumber(HELPERS.TOILET_NIGHT_BRI_MAX, DEFAULTS.night.toilet_bri_max),
    kitchenNightBri: getHelperNumber(HELPERS.KITCHEN_NIGHT_BRI, DEFAULTS.night.kitchen_bri),
    kitchenNightBriMax: getHelperNumber(HELPERS.KITCHEN_NIGHT_BRI_MAX, DEFAULTS.night.kitchen_bri_max),

    toiletMorningBri: getHelperNumber(HELPERS.TOILET_MORNING_BRI, DEFAULTS.morning.toilet_bri),
    kitchenMorningBri: getHelperNumber(HELPERS.KITCHEN_MORNING_BRI, DEFAULTS.morning.kitchen_bri),

    transmittance: getHelperNumber(HELPERS.DAYLIGHT_TRANSMITTANCE, DEFAULTS.transmittance),
    shadeOpenFactor: getHelperNumber(HELPERS.SHADE_OPEN, DEFAULTS.shadeOpenFactor),
    shadeClosedFactor: getHelperNumber(HELPERS.SHADE_CLOSED, DEFAULTS.shadeClosedFactor),

    updateEverySec: getHelperNumber(HELPERS.UPDATE_INTERVAL_SEC, DEFAULTS.updateEverySec),
    thresholdBriPct: getHelperNumber(HELPERS.BRI_THRESHOLD_PCT, DEFAULTS.thresholdBriPct),
    rateLimitPct: getHelperNumber(HELPERS.RATE_LIMIT_PCT, DEFAULTS.rateLimitPctPerUpdate),
    kelvinThreshold: getHelperNumber(HELPERS.KELVIN_THRESHOLD, DEFAULTS.kelvinThreshold),

    profileBriEnable: enableProfileBri,
    profileBriMult: mult,

    pirDedupeMs: Math.max(0, Number(DEFAULTS.pirDedupeMs || 0)),

    phase: {
      morningEnable: getHelperBool(HELPERS.MORNING_ENABLE, DEFAULTS.phase.morningEnable),
      morningStartMode,
      morningFixedStartMin: clamp(0, morningFixedStart.h * 60 + morningFixedStart.m, 1439),
      morningEndMin: clamp(0, morningEnd.h * 60 + morningEnd.m, 1439),
      morningRampStartFactor: clamp(0, morningRampStartFactor, 1),
      morningRampCurve: clamp(0.2, getHelperNumber(HELPERS.MORNING_RAMP_CURVE, DEFAULTS.phase.morningRampCurve), 5),

      darknessDetectEnable: getHelperBool(HELPERS.DARKNESS_DETECT_ENABLE, DEFAULTS.phase.darknessDetectEnable),
      darknessSunElEnter: getHelperNumber(HELPERS.DARKNESS_SUN_EL_ENTER, DEFAULTS.phase.darknessSunElEnter),
      darknessSunElExit: getHelperNumber(HELPERS.DARKNESS_SUN_EL_EXIT, DEFAULTS.phase.darknessSunElExit),
      darknessOutLuxEmaEnter: Math.max(0, getHelperNumber(HELPERS.DARKNESS_OUTLUX_EMA_ENTER, DEFAULTS.phase.darknessOutLuxEmaEnter)),
      darknessOutLuxEmaExit: Math.max(0, getHelperNumber(HELPERS.DARKNESS_OUTLUX_EMA_EXIT, DEFAULTS.phase.darknessOutLuxEmaExit)),

      // optional (keep defaults if missing)
      darknessEnterScore: clamp(0, getHelperNumber(HELPERS.DARKNESS_ENTER_SCORE, DEFAULTS.phase.darknessEnterScore), 1),
      darknessExitScore: clamp(0, getHelperNumber(HELPERS.DARKNESS_EXIT_SCORE, DEFAULTS.phase.darknessExitScore), 1),
      darknessRoomDayRatioEnter: clamp(0, getHelperNumber(HELPERS.DARKNESS_ROOM_DAY_RATIO_ENTER, DEFAULTS.phase.darknessRoomDayRatioEnter), 2),
      darknessRoomDayRatioExit: clamp(0, getHelperNumber(HELPERS.DARKNESS_ROOM_DAY_RATIO_EXIT, DEFAULTS.phase.darknessRoomDayRatioExit), 2),

      // v1.1.2: split persist
      darknessPersistEnterSec: persistEnterSec,
      darknessPersistExitSec: persistExitSec,

      // v1.1.2: min hold seconds
      eveningMinHoldSec: eveningMinHoldSec,

      darknessUseWeather: getHelperBool(HELPERS.DARKNESS_USE_WEATHER, DEFAULTS.phase.darknessUseWeather),
      weatherGloomBoost: clamp(0, getHelperNumber(HELPERS.WEATHER_GLOOM_BOOST, DEFAULTS.phase.weatherGloomBoost), 0.6),

      darknessUseRoomDaylight: getHelperBool(HELPERS.DARKNESS_USE_ROOM_DAYLIGHT, DEFAULTS.phase.darknessUseRoomDaylight),
      eveningRoomDaylightWeight: roomDayWeight,

      debugVerbose: getHelperBool(HELPERS.DEBUG_VERBOSE, DEFAULTS.phase.debugVerbose)
    }
  };
}

function getOutLuxAndEma(ctx, alpha) {
  const rawLux = getNumberStrict(ENTITIES.OUTDOOR_LUX);

  let outLux = rawLux;
  if (Number.isFinite(outLux)) ctx.outLuxLastGood = outLux;
  else if (Number.isFinite(ctx.outLuxLastGood)) outLux = ctx.outLuxLastGood;
  else outLux = null;

  const prev = Number(ctx.outLuxEMA);
  let emaPrev = Number.isFinite(prev) ? prev : (Number.isFinite(outLux) ? outLux : NaN);

  let ema = emaPrev;
  if (Number.isFinite(rawLux) && Number.isFinite(emaPrev)) {
    ema = (alpha * rawLux + (1 - alpha) * emaPrev);
    ctx.outLuxEMA = ema;
  } else if (Number.isFinite(outLux) && !Number.isFinite(emaPrev)) {
    ema = outLux;
    ctx.outLuxEMA = ema;
  } else if (Number.isFinite(emaPrev)) {
    ctx.outLuxEMA = emaPrev;
  } else {
    ema = null;
  }

  return { outLux, outLuxEMA: ema };
}

function estimateDaylightLux(room, anchors, outLuxEMA, params) {
  const windows = ROOMS[room]?.windows || [];
  if (!windows.length) return 0;
  if (!Number.isFinite(Number(outLuxEMA))) return 0;

  const az = anchors.azimuth ?? 0;
  const el = anchors.elevation ?? 0;
  const elevationOK = el > 0;

  let sum = 0;
  for (const w of windows) {
    const d = wrapTo180(az - w.az);
    const sunFactor = elevationOK ? Math.max(0, Math.cos(deg2rad(el)) * Math.cos(deg2rad(d))) : 0;
    const dirWeight = 0.25 + 0.75 * sunFactor;

    const pos = getCoverPosition(w.cover);
    const shade = params.shadeClosedFactor + (pos / 100) * (params.shadeOpenFactor - params.shadeClosedFactor);

    sum += (w.w ?? 1.0) * dirWeight * shade;
  }

  const gain = DEFAULTS.daylightGain[room] ?? 0.2;
  const lux = Number(outLuxEMA) * sum * gain * params.transmittance;
  return Math.max(0, Math.round(lux));
}

function getWeatherGloomScore() {
  const s = getState(ENTITIES.WEATHER);
  if (!s) return { state: null, score: 0, reason: "weather_missing" };

  const ws = String(s.state || "").toLowerCase();
  const attrs = s.attributes || {};
  const cloudPct = Number(attrs.cloud_coverage ?? attrs.clouds ?? NaN);

  let score = 0;
  let reason = "weather_clearish";

  if (Number.isFinite(cloudPct)) {
    score = clamp(0, cloudPct / 100, 1);
    reason = `cloud_${Math.round(cloudPct)}pct`;
  }

  const map = {
    clear: 0.00, sunny: 0.00, partlycloudy: 0.35, cloudy: 0.70,
    // v1.1.3: a HA ejszaka kulon allapotnevet ad, enelkul csak a felhozet-szazalek szamitott
    "clear-night": 0.00, "partlycloudy-night": 0.35,
    fog: 0.90, foggy: 0.90, rainy: 1.00, pouring: 1.00,
    snowy: 0.95, snowy_rainy: 0.95, hail: 1.00,
    lightning: 1.00, lightning_rainy: 1.00, exceptional: 1.00
  };

  if (Object.prototype.hasOwnProperty.call(map, ws)) {
    score = Math.max(score, map[ws]);
    reason = `weather_${ws}`;
  }

  return { state: ws || null, score: clamp(0, score, 1), reason };
}

function estimateRepresentativeDaylight(anchors, outLuxEMA, params) {
  const candidates = ["living", "kitchen", "office", "bedroom"];
  const rows = [];

  for (const room of candidates) {
    const cfg = ROOMS[room];
    if (!cfg || !(cfg.windows || []).length) continue;
    const lux = estimateDaylightLux(room, anchors, outLuxEMA, params);
    const dayTarget = DEFAULTS.targetLux.day?.[room] ?? 1;
    const ratio = dayTarget > 0 ? (lux / dayTarget) : 0;
    rows.push({ room, lux, ratio });
  }

  if (!rows.length) {
    return { available: false, avgLux: 0, avgRatio: 0, minRatio: 0, maxRatio: 0, rooms: [] };
  }

  const avgLux = rows.reduce((a, r) => a + r.lux, 0) / rows.length;
  const avgRatio = rows.reduce((a, r) => a + r.ratio, 0) / rows.length;
  const minRatio = Math.min(...rows.map(r => r.ratio));
  const maxRatio = Math.max(...rows.map(r => r.ratio));

  return { available: true, avgLux, avgRatio, minRatio, maxRatio, rooms: rows };
}

function resolveMorningWindow(now, anchors, params) {
  const p = params.phase || {};
  const enabled = Boolean(p.morningEnable);

  const nowMin = minutesSinceMidnight(now);
  const sunriseMin = Number.isFinite(anchors.sunrise) ? minutesSinceMidnight(anchors.sunrise) : null;
  const fixedStartMin = Number(p.morningFixedStartMin ?? 390);
  let endMin = Number(p.morningEndMin ?? 600);

  const modeRaw = String(p.morningStartMode || DEFAULTS.phase.morningStartMode).toLowerCase();
  let modeUsed = modeRaw;
  let startMin;
  let modeFallback = null;

  switch (modeRaw) {
    case "sunrise":
      if (sunriseMin === null) { startMin = fixedStartMin; modeUsed = "fixed"; modeFallback = "sunrise_missing"; }
      else startMin = sunriseMin;
      break;
    case "fixed":
      startMin = fixedStartMin;
      break;
    case "later-of":
      if (sunriseMin === null) { startMin = fixedStartMin; modeUsed = "fixed"; modeFallback = "sunrise_missing"; }
      else startMin = Math.max(sunriseMin, fixedStartMin);
      break;
    case "earlier-of":
    default:
      if (sunriseMin === null) { startMin = fixedStartMin; modeUsed = "fixed"; modeFallback = "sunrise_missing"; }
      else startMin = Math.min(sunriseMin, fixedStartMin);
      break;
  }

  startMin = clamp(0, Number(startMin ?? fixedStartMin), 1439);
  endMin = clamp(0, endMin, 1439);
  if (endMin <= startMin) { endMin = clamp(0, startMin + 1, 1439); modeFallback = modeFallback || "morning_end_adjusted"; }

  const inMorning = enabled && nowMin >= startMin && nowMin < endMin;
  const span = Math.max(1, endMin - startMin);
  const progressRaw = (nowMin - startMin) / span;
  const progress = clamp(0, progressRaw, 1);
  const shaped = Math.pow(smoothstep01(progress), clamp(0.2, Number(p.morningRampCurve ?? 1.35), 5));
  const rampStart = clamp(0, Number(p.morningRampStartFactor ?? 0.3), 1);
  const rampFactor = enabled ? clamp(0, lerp(rampStart, 1, shaped), 1) : 1;

  return { enabled, startMin, endMin, inMorning, progress, progressPct: Math.round(progress * 100), rampFactor, modeRaw, modeUsed, modeFallback, sunriseMin, fixedStartMin };
}

function computePhaseInfo(ctx, now, anchors, sleepMin, wakeMin, profile, params, outLuxEMA, opts = {}) {
  const mutate = opts.mutate !== false;
  const p = params.phase || {};

  ctx.phaseState = ctx.phaseState || {};
  const psBase = ctx.phaseState;
  const ps = mutate ? psBase : Object.assign({}, psBase);

  ps.eveningActive = Boolean(ps.eveningActive);
  ps.enterCandidateSince = Number(ps.enterCandidateSince || 0);
  ps.exitCandidateSince = Number(ps.exitCandidateSince || 0);
  ps.eveningHoldUntil = Number(ps.eveningHoldUntil || 0);
  ps.lastSwitchTs = Number(ps.lastSwitchTs || 0);
  ps.lastSwitchReason = ps.lastSwitchReason || null;

  const nowMin = minutesSinceMidnight(now);
  const isSleepNight = inWindow(nowMin, sleepMin, wakeMin);
  const profileNight = (profile === "Night");
  const isNight = profileNight || isSleepNight;

  const morning = resolveMorningWindow(now, anchors, params);
  const weatherGloom = getWeatherGloomScore();
  const repDaylight = estimateRepresentativeDaylight(anchors, outLuxEMA, params);

  const sunDarkNorm = darkNormLowerIsDarker(Number(anchors.elevation ?? NaN), p.darknessSunElEnter, p.darknessSunElExit);
  const luxDarkNorm = darkNormLowerIsDarker(Number(outLuxEMA ?? NaN), p.darknessOutLuxEmaEnter, p.darknessOutLuxEmaExit);

  const roomDayDarkNorm = (p.darknessUseRoomDaylight && repDaylight.available)
    ? darkNormLowerIsDarker(repDaylight.avgRatio, p.darknessRoomDayRatioEnter, p.darknessRoomDayRatioExit)
    : 0;

  // v1.1.2: room daylight weight helper (sum weights = 1)
  let wRoom = 0.0;
  if (p.darknessUseRoomDaylight) {
    wRoom = clamp(0, Number(p.eveningRoomDaylightWeight ?? DEFAULTS.phase.eveningRoomDaylightWeight), 0.5);
  }

  // keep original sun/lux ratio, but normalize to remaining weight
  const rem = clamp(0, 1 - wRoom, 1);
  const wSunBase = p.darknessUseRoomDaylight ? 0.45 : 0.55;
  const wLuxBase = p.darknessUseRoomDaylight ? 0.40 : 0.45;
  const baseSum = Math.max(0.0001, (wSunBase + wLuxBase));
  const wSun = rem * (wSunBase / baseSum);
  const wLux = rem * (wLuxBase / baseSum);

  const baseScore = (wSun * sunDarkNorm) + (wLux * luxDarkNorm) + (wRoom * roomDayDarkNorm);
  const weatherBoost = (p.darknessUseWeather ? (weatherGloom.score * (p.weatherGloomBoost || 0)) : 0);
  const darknessScore = clamp(0, baseScore + weatherBoost, 1);

  const enterScore = Math.max(p.darknessEnterScore, p.darknessExitScore + 0.02);
  const exitScore = Math.min(p.darknessExitScore, enterScore - 0.02);

  const hardDarkHint = (sunDarkNorm >= 0.25) || (luxDarkNorm >= 0.25) || (roomDayDarkNorm >= 0.25);
  const hardBrightHint =
    (Number(anchors.elevation ?? -999) >= Number(p.darknessSunElExit ?? 6)) ||
    (Number(outLuxEMA ?? -1) >= Number(p.darknessOutLuxEmaExit ?? 7000)) ||
    (p.darknessUseRoomDaylight && repDaylight.available && repDaylight.avgRatio >= Number(p.darknessRoomDayRatioExit ?? 0.45));

  const detectorEnabled = Boolean(p.darknessDetectEnable);

  const enterCandidate = detectorEnabled && !isNight && !morning.inMorning && hardDarkHint && (darknessScore >= enterScore);
  const exitCandidate = detectorEnabled && hardBrightHint && (darknessScore <= exitScore);

  if (enterCandidate) { if (!ps.enterCandidateSince) ps.enterCandidateSince = now; }
  else ps.enterCandidateSince = 0;

  if (exitCandidate) { if (!ps.exitCandidateSince) ps.exitCandidateSince = now; }
  else ps.exitCandidateSince = 0;

  // v1.1.2: split persistence enter/exit
  const persistEnterMs = Math.max(0, Number(p.darknessPersistEnterSec ?? DEFAULTS.phase.darknessPersistSec) * 1000);
  const persistExitMs = Math.max(0, Number(p.darknessPersistExitSec ?? DEFAULTS.phase.darknessPersistSec) * 1000);
  const enterStableMs = ps.enterCandidateSince ? Math.max(0, now - ps.enterCandidateSince) : 0;
  const exitStableMs = ps.exitCandidateSince ? Math.max(0, now - ps.exitCandidateSince) : 0;

  // v1.1.2: min hold seconds (fallback from minutes default if helper missing)
  const eveningHoldSec = Math.max(0, Number(p.eveningMinHoldSec ?? (Number(DEFAULTS.phase.eveningMinHoldMin || 0) * 60)));

  let switchEvent = null;

  const strongDayReset = (!isNight && !morning.inMorning &&
    Number(anchors.elevation ?? -999) >= (Number(p.darknessSunElExit ?? 6) + 6) &&
    Number(outLuxEMA ?? 0) >= (Number(p.darknessOutLuxEmaExit ?? 7000) * 1.2));

  if (detectorEnabled) {
    if (strongDayReset && ps.eveningActive) {
      ps.eveningActive = false;
      ps.eveningHoldUntil = 0;
      ps.lastSwitchTs = now;
      ps.lastSwitchReason = "strong_day_reset";
      switchEvent = "evening->day";
    }

    // v1.1.3: a reggeli ablakbol kilepve ne oroklodjon a hajnali esti allapot.
    // Csak a napmagassagot nezzuk: ha a nap a kilepesi kuszob felett all, a delelott nem este.
    // Borult delelotton a detektor a szokasos uton (enter confirm) visszalephet esti allapotba.
    const morningJustEnded = Boolean(ps.wasInMorning) && !morning.inMorning;
    if (morningJustEnded && ps.eveningActive &&
        Number(anchors.elevation ?? -999) >= Number(p.darknessSunElExit ?? 6)) {
      ps.eveningActive = false;
      ps.eveningHoldUntil = 0;
      ps.exitCandidateSince = 0;
      ps.lastSwitchTs = now;
      ps.lastSwitchReason = "morning_end_reeval";
      switchEvent = "evening->day";
    }

    if (!ps.eveningActive && enterStableMs >= persistEnterMs && !isNight && !morning.inMorning) {
      ps.eveningActive = true;
      ps.eveningHoldUntil = now + eveningHoldSec * 1000;
      ps.lastSwitchTs = now;
      ps.lastSwitchReason = "darkness_detected";
      switchEvent = "day->evening";
    } else if (ps.eveningActive) {
      const holdActive = now < Number(ps.eveningHoldUntil || 0);
      if (!holdActive && exitStableMs >= persistExitMs) {
        ps.eveningActive = false;
        ps.eveningHoldUntil = 0;
        ps.lastSwitchTs = now;
        ps.lastSwitchReason = "darkness_released";
        switchEvent = "evening->day";
      }
    }
  } else {
    ps.enterCandidateSince = 0;
    ps.exitCandidateSince = 0;
    ps.eveningHoldUntil = 0;
    ps.eveningActive = false;
  }

  // v1.1.3: a kovetkezo futas ebbol tudja, hogy epp most zarult-e le a reggeli ablak
  ps.wasInMorning = morning.inMorning;

  let phase = "day";
  let phaseReason = "fallback_clock_day";
  let segmentForLux = "day";

  if (profileNight) {
    phase = "night"; phaseReason = "profile_night"; segmentForLux = "night";
  } else if (isSleepNight) {
    phase = "night"; phaseReason = "sleep_window"; segmentForLux = "night";
  } else if (morning.enabled && morning.inMorning) {
    phase = "morning"; phaseReason = "morning_window"; segmentForLux = "day";
  } else if (detectorEnabled) {
    if (ps.eveningActive) {
      phase = "evening";
      const holdActive = now < Number(ps.eveningHoldUntil || 0);
      if (switchEvent === "day->evening") phaseReason = "darkness_detected";
      else if (holdActive) phaseReason = "darkness_hold";
      else phaseReason = "darkness_state";
      segmentForLux = "evening";
    } else {
      // v1.1.4: a belepesi megerosites (persistEnter) alatt ne adjunk vakon nappali profilt.
      // Ha a sotetseg-jel all ES a nap mar a belepesi kuszob alatt jar, az esti profil a helyes.
      // A napmagassag stabil kriterium: este monoton csokken, tehat nem okoz oda-vissza valtast.
      const sunBelowEnter = Number(anchors.elevation ?? 99) < Number(p.darknessSunElEnter ?? 3);
      if (enterCandidate && sunBelowEnter) {
        phase = "evening";
        phaseReason = "darkness_pending";
        segmentForLux = "evening";
      } else {
        phase = "day";
        if (switchEvent === "evening->day") phaseReason = "darkness_released";
        else phaseReason = "darkness_state";
        segmentForLux = "day";
      }
    }
  } else {
    const legacy = legacyTimeSegment(now, sleepMin, wakeMin, profile);
    phase = legacy; segmentForLux = legacy;
    phaseReason = legacy === "evening" ? "fallback_clock_evening" : "fallback_clock_day";
  }

  const holdUntil = Number(ps.eveningHoldUntil || 0);
  const holdRemainingSec = holdUntil > now ? Math.round((holdUntil - now) / 1000) : 0;

  let darknessState = "detector_disabled";
  if (detectorEnabled) {
    if (ps.eveningActive && holdRemainingSec > 0) darknessState = "evening_hold";
    else if (ps.eveningActive) darknessState = "evening_active";
    else if (enterCandidate) darknessState = "enter_candidate";
    else if (exitCandidate) darknessState = "exit_candidate";
    else darknessState = "day_active";
  }

  const blend01 = detectorEnabled
    ? clamp(0, (darknessScore - exitScore) / Math.max(0.0001, (enterScore - exitScore)), 1)
    : (phase === "evening" ? 1 : 0);

  const darknessReasonParts = [];
  if (enterCandidate) darknessReasonParts.push("enter_candidate");
  if (exitCandidate) darknessReasonParts.push("exit_candidate");
  if (ps.eveningActive) darknessReasonParts.push("evening_active");
  if (holdRemainingSec > 0) darknessReasonParts.push(`hold_${holdRemainingSec}s`);
  if (sunDarkNorm >= 0.5) darknessReasonParts.push("sun_dark");
  if (luxDarkNorm >= 0.5) darknessReasonParts.push("lux_dark");
  if (roomDayDarkNorm >= 0.5) darknessReasonParts.push("room_daylight_low");
  if (weatherBoost > 0.01) darknessReasonParts.push(weatherGloom.reason);
  if (!darknessReasonParts.length) darknessReasonParts.push("neutral");

  const info = {
    phase,
    phaseReason,
    segmentForLux,
    isNight: phase === "night",
    isMorning: phase === "morning",

    morning: {
      enabled: morning.enabled,
      inWindow: morning.inMorning,
      startMin: morning.startMin,
      endMin: morning.endMin,
      progress: morning.progress,
      progressPct: morning.progressPct,
      rampFactor: morning.rampFactor,
      modeRaw: morning.modeRaw,
      modeUsed: morning.modeUsed,
      modeFallback: morning.modeFallback,
      sunriseMin: morning.sunriseMin,
      fixedStartMin: morning.fixedStartMin
    },

    darkness: {
      detectorEnabled,
      state: darknessState,
      score: darknessScore,
      scorePct: Math.round(darknessScore * 100),
      reason: darknessReasonParts.join("|"),
      switchEvent,
      enterCandidate,
      exitCandidate,
      enterStableMs,
      exitStableMs,

      // keep old field name for compatibility, but it now means ENTER persist
      persistMs: persistEnterMs,
      persistEnterMs,
      persistExitMs,

      eveningActive: ps.eveningActive,
      eveningHoldUntil: holdUntil || 0,
      holdRemainingSec,
      blend01,
      inputs: {
        sunEl: Number(anchors.elevation ?? NaN),
        outLuxEMA: Number(outLuxEMA ?? NaN),
        weatherState: weatherGloom.state,
        weatherGloomScore: weatherGloom.score,
        repDayAvgLux: repDaylight.available ? repDaylight.avgLux : null,
        repDayAvgRatio: repDaylight.available ? repDaylight.avgRatio : null,
        repDayMinRatio: repDaylight.available ? repDaylight.minRatio : null,
        repDayMaxRatio: repDaylight.available ? repDaylight.maxRatio : null
      },
      norms: {
        sunDarkNorm,
        luxDarkNorm,
        roomDayDarkNorm,
        baseScore,
        weatherBoost,
        weights: { wSun, wLux, wRoom }
      },
      thresholds: {
        sunElEnter: p.darknessSunElEnter,
        sunElExit: p.darknessSunElExit,
        outLuxEmaEnter: p.darknessOutLuxEmaEnter,
        outLuxEmaExit: p.darknessOutLuxEmaExit,
        enterScore,
        exitScore
      }
    }
  };

  if (mutate) ctx.phaseState = ps;
  return info;
}

function computeKelvin(now, anchors, profile) {
  const { sunrise, sunset } = anchors;
  const K_NIGHT = 2200;
  const K_MORN_END = 4000;
  const K_DAY = 4800;
  const K_EVE_START = 4000;
  const K_EVE_END = 2400;

  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset)) {
    const m = minutesSinceMidnight(now);
    if (m < 360) return 2200;
    if (m < 540) return lerp(2400, 4000, (m - 360) / 180);
    if (m < 900) return 4800;
    if (m < 1140) return lerp(4500, 2700, (m - 900) / 240);
    return 2200;
  }

  const t = now;
  const mornStart = sunrise - 30 * 60 * 1000;
  const mornEnd = sunrise + 60 * 60 * 1000;
  const eveStart = sunset - 90 * 60 * 1000;
  const eveEnd = sunset + 60 * 60 * 1000;

  let k;
  if (t < mornStart || t >= eveEnd) k = K_NIGHT;
  else if (t < mornEnd) k = lerp(K_NIGHT, K_MORN_END, (t - mornStart) / (mornEnd - mornStart));
  else if (t < eveStart) k = K_DAY;
  else k = lerp(K_EVE_START, K_EVE_END, (t - eveStart) / (eveEnd - eveStart));

  if (profile === "Relax") k -= 300;
  if (profile === "Focus") k += 500;
  if (profile === "TV") k = 2400;
  if (profile === "Cleaning") k = 4000;
  if (profile === "Night") k = 2200;

  return clamp(2000, Math.round(k), 6500);
}

function computeTargetLux(room, segment, profile, modes) {
  const seg = (segment === "morning") ? "day" : segment;
  let base = DEFAULTS.targetLux[seg]?.[room] ?? 150;

  const w = getStateStr(ENTITIES.WEATHER, null);
  if (w && ["fog", "foggy", "cloudy", "rainy", "pouring", "snowy", "hail", "lightning", "lightning_rainy", "exceptional"].includes(String(w).toLowerCase())) base *= 1.15;

  if (profile === "Relax" || profile === "TV") base *= 0.80;
  if (profile === "Focus") base *= 1.20;
  if (profile === "Cleaning") base *= 1.35;
  if (modes.vacation) base *= 0.95;

  return Math.round(base);
}

function computeBrightness(room, targetLux, daylightLux) {
  const deficit = Math.max(0, targetLux - daylightLux);
  const ratio = targetLux > 0 ? clamp(0, deficit / targetLux, 1) : 1;

  const briFull = DEFAULTS.briAtFullDeficit[room] ?? 70;
  const gamma = DEFAULTS.gamma;

  let bri = briFull * Math.pow(ratio, gamma);
  bri = clamp(DEFAULTS.minBrightness[room] ?? 2, Math.round(bri), DEFAULTS.maxBrightness[room] ?? 100);

  return { brightness: bri, deficit, ratio };
}

function applyProfileBrightness(room, bri, profile, params) {
  if (!params.profileBriEnable) return bri;
  const m = params.profileBriMult?.[profile] ?? 1.0;
  const out = Math.round(bri * m);
  return clamp(DEFAULTS.minBrightness[room] ?? 2, out, DEFAULTS.maxBrightness[room] ?? 100);
}

function shouldApply(ctx, room, desiredBri, desiredKelvin, params) {
  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  const now = Date.now();

  const lastTs = Number(last.ts ?? 0);
  if (now - lastTs < params.updateEverySec * 1000) return { ok: false, reason: "cadence" };

  const lastBri = Number(last.bri ?? -1);
  const lastK = Number(last.kelvin ?? -1);

  const briDiff = (lastBri >= 0) ? Math.abs(desiredBri - lastBri) : 999;
  const kDiff = (lastK >= 0) ? Math.abs(desiredKelvin - lastK) : 999;

  if (briDiff < params.thresholdBriPct && kDiff < params.kelvinThreshold) return { ok: false, reason: "threshold" };

  if (lastBri >= 0) {
    const maxStep = params.rateLimitPct;
    const limited = clamp(lastBri - maxStep, desiredBri, lastBri + maxStep);
    return { ok: true, bri: Math.round(limited), limited: limited !== desiredBri, reason: limited !== desiredBri ? "rate_limited" : "ok" };
  }

  return { ok: true, bri: desiredBri, limited: false, reason: "ok" };
}

function setRoomApplied(ctx, room, bri, kelvin) {
  ctx.roomState = ctx.roomState || {};
  ctx.roomState[room] = ctx.roomState[room] || {};
  ctx.roomState[room].lastApplied = { ts: Date.now(), bri, kelvin };
}
function setRoomMqttOn(ctx, room, on) {
  ctx.roomState = ctx.roomState || {};
  ctx.roomState[room] = ctx.roomState[room] || {};
  ctx.roomState[room].mqttOn = Boolean(on);
}
function isRoomManual(ctx, room) {
  const st = ctx.roomState?.[room] || {};
  const until = Number(st.manualUntil ?? 0);
  return Date.now() < until;
}
function setManual(ctx, room, enable, params) {
  ctx.roomState = ctx.roomState || {};
  ctx.roomState[room] = ctx.roomState[room] || {};
  if (enable) ctx.roomState[room].manualUntil = Date.now() + params.manualOverrideMin * 60 * 1000;
  else ctx.roomState[room].manualUntil = 0;
}
function toggleManual(ctx, room, params) {
  const enabled = isRoomManual(ctx, room);
  setManual(ctx, room, !enabled, params);
  return !enabled;
}

// ============================================================
// OUTPUT BUILDERS
// ============================================================
function actionTurnOn(room, entityIds, briPct, kelvin, transitionSec) {
  const ids = (entityIds || []).filter(x => typeof x === "string" && x.length > 0);
  if (!ids.length) return null;

  const forceBriOnly = ids.some(id => FORCE_BRI_ONLY.has(id));
  const data = { brightness_pct: briPct, transition: transitionSec };

  if (!forceBriOnly) {
    const allSupportCt = ids.every(supportsColorTemp);
    const allSupportRgb = ids.every(supportsRGB);

    if (allSupportCt) data.color_temp_kelvin = lightKelvinClamp(ids[0], kelvin);
    else if (allSupportRgb) data.rgb_color = kelvinToRGB(kelvin);
  }

  return { payload: { action: "light.turn_on", target: { entity_id: ids }, data }, hcl: { room, kind: "turn_on" } };
}

function actionTurnOff(room, entityIds) {
  const ids = (entityIds || []).filter(x => typeof x === "string" && x.length > 0);
  if (!ids.length) return null;
  return { payload: { action: "light.turn_off", target: { entity_id: ids }, data: {} }, hcl: { room, kind: "turn_off" } };
}

function actionSelectProfile(profile) {
  return {
    payload: {
      action: "input_select.select_option",
      target: { entity_id: [ENTITIES.PROFILE] },
      data: { option: profile }
    },
    hcl: { kind: "profile_set", profile }
  };
}

// Zigbee2MQTT helpers
function z2mMiredFromKelvin(k) {
  const mired = Math.round(1000000 / clamp(2000, k, 6500));
  return clamp(DEFAULTS.z2mColorTempMiredMin, mired, DEFAULTS.z2mColorTempMiredMax);
}
function z2mBrightnessFromPct(pct) {
  const p = clamp(0, pct, 100);
  return clamp(0, Math.round(254 * (p / 100)), 254);
}
function mqttRoomTurnOnMsgs(room, briPct, kelvin, transitionSec) {
  const topics = ROOMS[room]?.mqttTopics || [];
  if (!topics.length) return [];
  const obj = { state: "ON", brightness: z2mBrightnessFromPct(briPct), color_temp: z2mMiredFromKelvin(kelvin), transition: transitionSec };
  return topics.map(t => ({ topic: t, payload: JSON.stringify(obj) }));
}
function mqttRoomTurnOffMsgs(room) {
  const topics = ROOMS[room]?.mqttTopics || [];
  if (!topics.length) return [];
  return topics.map(t => ({ topic: t, payload: JSON.stringify({ state: "OFF" }) }));
}

function emitRoomTurnOn(room, briPct, kelvin, transitionSec, haMsgs, mqttMsgs, ctx) {
  const cfg = ROOMS[room];
  if (!cfg) return false;

  let did = false;
  if (cfg.mqttTopics?.length) { mqttMsgs.push(...mqttRoomTurnOnMsgs(room, briPct, kelvin, transitionSec)); setRoomMqttOn(ctx, room, true); did = true; }
  if (cfg.lights?.length) { const act = actionTurnOn(room, cfg.lights, briPct, kelvin, transitionSec); if (act) { haMsgs.push(act); did = true; } }
  return did;
}
function emitRoomTurnOff(room, haMsgs, mqttMsgs, ctx) {
  const cfg = ROOMS[room];
  if (!cfg) return false;

  let did = false;
  if (cfg.mqttTopics?.length) { mqttMsgs.push(...mqttRoomTurnOffMsgs(room)); setRoomMqttOn(ctx, room, false); did = true; }
  if (cfg.lights?.length) { const act = actionTurnOff(room, cfg.lights); if (act) { haMsgs.push(act); did = true; } }
  return did;
}

// CSV
const CSV_HEADER_24 =
  "ts;room;trigger;mode;profile;manual_override;target_kelvin;target_lux;outdoor_lux;outlux_ema;sun_az;sun_el;estimated_daylight_lux;brightness_target;brightness_applied;transition;reason;phase;phase_reason;morning_progress_pct;morning_ramp_factor;darkness_state;darkness_score;darkness_hold_remain_s\n";

function csvLine(obj) {
  const fields = [
    obj.ts, obj.room, obj.trigger, obj.mode, obj.profile,
    obj.manual_override, obj.target_kelvin, obj.target_lux,
    obj.outdoor_lux, obj.outlux_ema, obj.sun_az, obj.sun_el,
    obj.estimated_daylight_lux, obj.brightness_target, obj.brightness_applied,
    obj.transition, obj.reason,
    obj.phase, obj.phase_reason,
    obj.morning_progress_pct, obj.morning_ramp_factor,
    obj.darkness_state, obj.darkness_score, obj.darkness_hold_remain_s
  ];
  return fields.map(v => (v === undefined || v === null) ? "" : String(v)).join(";") + "\n";
}

// ============================================================
// EVENT PARSING
// ============================================================
function safeJsonParse(x) {
  if (x && typeof x === "object") return x;
  if (typeof x !== "string") return null;
  try { return JSON.parse(x); } catch (e) { return null; }
}

function parseIncoming(msg) {
  const p = msg.payload;

  if (msg.topic === CORRIDOR.hueDimmerActionTopic) {
    const action = (typeof p === "string") ? p : (p?.action ?? null);
    return { type: "corridor_huedimmer", action };
  }
  if (msg.topic === CORRIDOR.tasmotaButtonTopic) {
    const obj = safeJsonParse(p);
    const ev = obj?.event || (typeof p === "object" ? p.event : null);
    return { type: "corridor_tasmota", action: ev };
  }

  if (msg.topic === ENTITIES.PIR_TOILET_Z2M_TOPIC) {
    if (hasEntity(ENTITIES.PIR_TOILET) || hasEntity(ENTITIES.PIR_TOILET_LEGACY)) {
      return { type: "ignored", reason: "pir_z2m_ignored_due_to_ha_entity", room: "toilet" };
    }
    const obj = safeJsonParse(p) || (typeof p === "object" ? p : null);
    const occRaw = obj?.occupancy ?? obj?.presence ?? obj?.motion ?? obj?.state ?? null;
    const isOn = (occRaw === true) || (String(occRaw).toLowerCase() === "true") || (String(occRaw).toLowerCase() === "on") || (Number(occRaw) === 1);
    return { type: "pir", room: "toilet", entity: ENTITIES.PIR_TOILET, newState: isOn ? "on" : "off", oldState: null };
  }

  if (msg.topic === SWITCH_TOPICS.living_button || msg.topic === SWITCH_TOPICS.bedroom_button) {
    const obj = safeJsonParse(p);
    const act = obj?.Button1?.Action || obj?.button1?.action || null;
    const room = (msg.topic === SWITCH_TOPICS.living_button) ? "living" : "bedroom";
    return { type: "tasmota_button", room, action: act };
  }

  if (msg.topic === SWITCH_TOPICS.storage_power || msg.topic === SWITCH_TOPICS.toilet_power) {
    const st = (typeof p === "string") ? p : (p?.POWER ?? p?.POWER1 ?? p?.power ?? null);
    const room = (msg.topic === SWITCH_TOPICS.storage_power) ? "storage" : "toilet";
    return { type: "tasmota_power", room, state: st };
  }

  if (typeof msg.topic === "string" && msg.topic.includes("zigbee2mqtt/") && msg.topic.endsWith("/action")) {
    const parts = msg.topic.split("/");
    const dev = parts[1];
    const action = (typeof p === "string") ? p : (p?.action ?? null);
    return { type: "z2m_action", device: dev, action };
  }

  const entityId = p?.entity_id || msg.entity_id || p?.entityId || null;
  const newState = p?.new_state?.state ?? p?.new_state ?? p?.newState ?? null;
  const oldState = p?.old_state?.state ?? p?.old_state ?? p?.oldState ?? null;

  if (entityId) {
    if (entityId === ENTITIES.PIR_TOILET) return { type: "pir", room: "toilet", entity: entityId, newState, oldState };
    if (entityId === ENTITIES.PIR_TOILET_LEGACY) return { type: "pir", room: "toilet", entity: entityId, newState, oldState };

    if (entityId === ENTITIES.OUTDOOR_LUX) return { type: "lux", entity: entityId };
    if (entityId === ENTITIES.SUN) return { type: "sun", entity: entityId };
    if (entityId === ENTITIES.WEATHER) return { type: "weather", entity: entityId };
    if (entityId.startsWith("cover.")) return { type: "cover", entity: entityId };
    if ([ENTITIES.VACATION, ENTITIES.CLEANING, ENTITIES.GUESTS].includes(entityId)) return { type: "mode", entity: entityId };

    const cfgSet = new Set([
      ENTITIES.PROFILE, ENTITIES.HCL_ENABLE, ENTITIES.SLEEP_START, ENTITIES.WAKE_TIME,

      HELPERS.MANUAL_OVERRIDE, HELPERS.MANUAL_OVERRIDE_LEGACY_MIN,
      HELPERS.TOILET_OFF_DELAY, HELPERS.TOILET_OFF_DELAY_LEGACY_MIN,
      HELPERS.KITCHEN_OFF_DELAY, HELPERS.KITCHEN_OFF_DELAY_LEGACY_MIN,

      HELPERS.TOILET_NIGHT_BRI, HELPERS.TOILET_NIGHT_BRI_MAX, HELPERS.KITCHEN_NIGHT_BRI, HELPERS.KITCHEN_NIGHT_BRI_MAX,
      HELPERS.TOILET_MORNING_BRI, HELPERS.KITCHEN_MORNING_BRI,
      HELPERS.DAYLIGHT_TRANSMITTANCE, HELPERS.SHADE_OPEN, HELPERS.SHADE_CLOSED,
      HELPERS.UPDATE_INTERVAL_SEC, HELPERS.BRI_THRESHOLD_PCT, HELPERS.RATE_LIMIT_PCT, HELPERS.KELVIN_THRESHOLD,
      HELPERS.PROFILE_BRI_ENABLE, HELPERS.BRI_MULT_AUTO, HELPERS.BRI_MULT_RELAX, HELPERS.BRI_MULT_FOCUS,
      HELPERS.BRI_MULT_CLEANING, HELPERS.BRI_MULT_TV, HELPERS.BRI_MULT_NIGHT,

      // v1.1.x morning helpers
      HELPERS.MORNING_ENABLE, HELPERS.MORNING_START_MODE, HELPERS.MORNING_FIXED_START, HELPERS.MORNING_END,
      HELPERS.MORNING_RAMP_START_FACTOR, HELPERS.MORNING_RAMP_CURVE,

      // v1.1.2: evening/darkness mapping + persistence/hold/weight
      HELPERS.DARKNESS_DETECT_ENABLE, HELPERS.DARKNESS_SUN_EL_ENTER, HELPERS.DARKNESS_SUN_EL_EXIT,
      HELPERS.DARKNESS_OUTLUX_EMA_ENTER, HELPERS.DARKNESS_OUTLUX_EMA_EXIT,
      HELPERS.DARKNESS_USE_WEATHER, HELPERS.WEATHER_GLOOM_BOOST,
      HELPERS.DARKNESS_USE_ROOM_DAYLIGHT,
      HELPERS.EVENING_CONFIRM_SEC, HELPERS.EVENING_RELEASE_CONFIRM_SEC,
      HELPERS.EVENING_MIN_HOLD_SEC, HELPERS.EVENING_ROOM_DAYLIGHT_WEIGHT,

      // optional/default helpers (if exist)
      HELPERS.DARKNESS_ENTER_SCORE, HELPERS.DARKNESS_EXIT_SCORE,
      HELPERS.DARKNESS_ROOM_DAY_RATIO_ENTER, HELPERS.DARKNESS_ROOM_DAY_RATIO_EXIT,

      HELPERS.DEBUG_VERBOSE
    ]);

    if (cfgSet.has(entityId)) return { type: "config", entity: entityId };

    if (entityId.startsWith("light.")) return { type: "light", entity: entityId, newState, oldState };
    if (entityId.startsWith("scene.")) return { type: "scene", entity: entityId, newState, oldState };
  }

  if (msg.topic === "tick" || msg.payload === "tick" || msg.hcl_tick) return { type: "tick" };
  return { type: "unknown" };
}

function findRoomByLight(entityId) {
  for (const [room, cfg] of Object.entries(ROOMS)) {
    if ((cfg.lights || []).includes(entityId)) return room;
  }
  return null;
}

// ============================================================
// COMMAND BUS
// ============================================================
function normalizeToCmds(raw) {
  const cmds = [];

  if (raw.type === "corridor_tasmota") {
    const a = String(raw.action || "").toLowerCase();
    if (a === "single") cmds.push({ cmd: "ROOM_TOGGLE", room: "corridor", isUser: true, source: { kind: "tasmota", raw: a } });
    else if (a === "double") cmds.push({ cmd: "MANUAL_TOGGLE", room: "corridor", isUser: true, source: { kind: "tasmota", raw: a } });
    return cmds;
  }

  if (raw.type === "corridor_huedimmer") {
    const a = String(raw.action || "").toLowerCase();
    if (!a) return cmds;

    if (a === "on_press") cmds.push({ cmd: "ROOM_ON", room: "corridor", isUser: true, source: { kind: "huedimmer", raw: a } });
    else if (a === "off_press") cmds.push({ cmd: "ROOM_OFF", room: "corridor", isUser: true, source: { kind: "huedimmer", raw: a } });
    else if (a === "up_press") cmds.push({ cmd: "BRI_STEP_UP", room: "corridor", args: { stepPct: 10 }, isUser: true, source: { kind: "huedimmer", raw: a } });
    else if (a === "down_press") cmds.push({ cmd: "BRI_STEP_DOWN", room: "corridor", args: { stepPct: 10 }, isUser: true, source: { kind: "huedimmer", raw: a } });

    else if (a === "up_hold") cmds.push({ cmd: "BRI_RAMP_START_UP", room: "corridor", isUser: true, source: { kind: "huedimmer", raw: a } });
    else if (a === "down_hold") cmds.push({ cmd: "BRI_RAMP_START_DOWN", room: "corridor", isUser: true, source: { kind: "huedimmer", raw: a } });
    else if (a === "up_hold_release" || a === "down_hold_release") cmds.push({ cmd: "BRI_RAMP_STOP", room: "corridor", isUser: true, source: { kind: "huedimmer", raw: a } });

    return cmds;
  }

  if (raw.type === "tasmota_button") {
    const a = String(raw.action || "").toUpperCase();
    const room = raw.room;
    if (!room) return cmds;

    if (a === "SINGLE") cmds.push({ cmd: "ROOM_TOGGLE", room, isUser: true, source: { kind: "tasmota_btn", raw: a } });
    else if (a === "DOUBLE") cmds.push({ cmd: "BRI_STEP_UP", room, args: { stepPct: 10 }, isUser: true, source: { kind: "tasmota_btn", raw: a } });
    else if (a === "TRIPLE") cmds.push({ cmd: "BRI_STEP_DOWN", room, args: { stepPct: 10 }, isUser: true, source: { kind: "tasmota_btn", raw: a } });
    else if (a === "HOLD") cmds.push({ cmd: "BRI_RAMP_START_UP", room, isUser: true, source: { kind: "tasmota_btn", raw: a } });
    else if (a === "CLEAR") cmds.push({ cmd: "BRI_RAMP_STOP", room, isUser: true, source: { kind: "tasmota_btn", raw: a } });

    return cmds;
  }

  if (raw.type === "tasmota_power") {
    const s = String(raw.state || "").toUpperCase();
    if (s === "ON") cmds.push({ cmd: "ROOM_ON", room: raw.room, isUser: true, source: { kind: "tasmota_power", raw: s } });
    else if (s === "OFF") cmds.push({ cmd: "ROOM_OFF", room: raw.room, isUser: true, source: { kind: "tasmota_power", raw: s } });
    return cmds;
  }

  if (raw.type === "z2m_action") {
    const dev = raw.device;
    const action = raw.action;
    if (!dev || !action) return cmds;

    const map = TS0044[dev];
    if (map) {
      const room = map.room;
      const actions = map.actions || TS0044_DEFAULT_ACTIONS;
      const m = actions[action];
      if (m) cmds.push({ cmd: m.cmd, room, args: m.args, isUser: true, source: { kind: "ts0044", device: dev, raw: action } });
      else cmds.push({ cmd: "_UNMAPPED", room, isUser: true, source: { kind: "ts0044", device: dev, raw: action } });
      return cmds;
    }
  }

  return cmds;
}

function shouldAutoManual(cmd) {
  return ["BRI_STEP_UP", "BRI_STEP_DOWN", "SCENE_APPLY", "BRI_RAMP_START_UP", "BRI_RAMP_START_DOWN"].includes(cmd);
}

// ============================================================
// MAIN
// ============================================================
let ctx = context.get("hcl") || {};
ctx.roomState = ctx.roomState || {};
ctx.ramps = ctx.ramps || {};
ctx.phaseState = ctx.phaseState || {};

const LOG_FILENAME = (typeof msg.filename === "string" && msg.filename.trim().length)
  ? msg.filename.trim()
  : DEFAULTS.csvDefaultFilename;

const raw = parseIncoming(msg);
const modes = getModes();
const profileCurrent = getProfile();
const enabled = (getStateStr(ENTITIES.HCL_ENABLE, "on") === "on");

const anchors = getSunAnchors(ctx);
const now = Date.now();

const sleep = parseTimeHHMM(ENTITIES.SLEEP_START, "23:30");
const wake = parseTimeHHMM(ENTITIES.WAKE_TIME, "06:00");
const sleepMin = sleep.h * 60 + sleep.m;
const wakeMin = wake.h * 60 + wake.m;

const params = getRuntimeParams();
const { outLux, outLuxEMA } = getOutLuxAndEma(ctx, DEFAULTS.emaAlpha);

const phaseInfo = computePhaseInfo(ctx, now, anchors, sleepMin, wakeMin, profileCurrent, params, outLuxEMA, { mutate: true });
const seg = phaseInfo.segmentForLux;
const inNight = (phaseInfo.phase === "night");
const inMorning = (phaseInfo.phase === "morning");

const profileBriForceEntities = new Set([
  HELPERS.PROFILE_BRI_ENABLE,
  HELPERS.BRI_MULT_AUTO, HELPERS.BRI_MULT_RELAX, HELPERS.BRI_MULT_FOCUS,
  HELPERS.BRI_MULT_CLEANING, HELPERS.BRI_MULT_TV, HELPERS.BRI_MULT_NIGHT
]);
const configForce = (raw.type === "config" && raw.entity && profileBriForceEntities.has(raw.entity));
const profileChangeFromHA = (raw.type === "config" && raw.entity === ENTITIES.PROFILE);

const debug = {
  ts: toIso(now),
  version: VERSION,
  raw_event: raw,
  enabled,
  modes,
  profile: profileCurrent,

  segment: seg,
  phase: phaseInfo.phase,
  phase_reason: phaseInfo.phaseReason,
  night: inNight,
  morningWindow: inMorning,
  morning_progress_pct: phaseInfo.morning.progressPct,
  morning_ramp_factor: Number(phaseInfo.morning.rampFactor.toFixed(3)),

  outdoor_lux: outLux,
  outlux_ema_raw: outLuxEMA,
  outlux_ema_rounded: Number.isFinite(Number(outLuxEMA)) ? Math.round(Number(outLuxEMA)) : null,
  sun_az: anchors.azimuth,
  sun_el: anchors.elevation,

  darkness_state: phaseInfo.darkness.state,
  darkness_score: Number(phaseInfo.darkness.score.toFixed(3)),
  darkness_reason: phaseInfo.darkness.reason,
  darkness_hold_remain_s: phaseInfo.darkness.holdRemainingSec,
  darkness_switch_event: phaseInfo.darkness.switchEvent || null,

  params: {
    manualOverrideMin: params.manualOverrideMin,
    offDelayToiletSec: params.offDelayToiletSec,
    offDelayKitchenSec: params.offDelayKitchenSec,
    profileBriEnable: params.profileBriEnable,
    profileBriMult: params.profileBriMult,
    rampIntervalMs: DEFAULTS.rampIntervalMs,
    rampStepPct: DEFAULTS.rampStepPct,
    pirDedupeMs: params.pirDedupeMs,
    csvFilename: LOG_FILENAME,
    phase: {
      morningEnable: params.phase.morningEnable,
      morningStartMode: params.phase.morningStartMode,
      morningFixedStartMin: params.phase.morningFixedStartMin,
      morningEndMin: params.phase.morningEndMin,
      morningRampStartFactor: params.phase.morningRampStartFactor,
      morningRampCurve: params.phase.morningRampCurve,

      darknessDetectEnable: params.phase.darknessDetectEnable,
      darknessSunElEnter: params.phase.darknessSunElEnter,
      darknessSunElExit: params.phase.darknessSunElExit,
      darknessOutLuxEmaEnter: params.phase.darknessOutLuxEmaEnter,
      darknessOutLuxEmaExit: params.phase.darknessOutLuxEmaExit,

      darknessEnterScore: params.phase.darknessEnterScore,
      darknessExitScore: params.phase.darknessExitScore,

      // v1.1.2 split persist
      darknessPersistEnterSec: params.phase.darknessPersistEnterSec,
      darknessPersistExitSec: params.phase.darknessPersistExitSec,

      // v1.1.2 hold seconds
      eveningMinHoldSec: params.phase.eveningMinHoldSec,

      darknessUseWeather: params.phase.darknessUseWeather,
      weatherGloomBoost: params.phase.weatherGloomBoost,

      darknessUseRoomDaylight: params.phase.darknessUseRoomDaylight,
      eveningRoomDaylightWeight: params.phase.eveningRoomDaylightWeight,

      debugVerbose: params.phase.debugVerbose
    }
  },
  cmd: null,
  rooms: {}
};

if (params.phase.debugVerbose) {
  debug.phase_verbose = {
    morning: phaseInfo.morning,
    darkness: phaseInfo.darkness
  };
}

let haMsgs = [];
let logMsgs = [];
let mqttMsgs = [];

function pushLogLine(payloadStr) { logMsgs.push({ payload: payloadStr, filename: LOG_FILENAME }); }

ctx.csvHeaderSentFiles = ctx.csvHeaderSentFiles || {};
if (enabled && DEFAULTS.csvHeaderOnBoot && !ctx.csvHeaderSentFiles[LOG_FILENAME]) {
  pushLogLine(CSV_HEADER_24);
  ctx.csvHeaderSentFiles[LOG_FILENAME] = true;
}

function roomMeta(room) {
  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  return {
    manual: isRoomManual(ctx, room),
    manualUntil: st.manualUntil ? toIso(st.manualUntil) : null,
    lastApplied: last.ts ? { ts: toIso(last.ts), bri: last.bri, kelvin: last.kelvin } : null,
    mqttOn: (ROOMS[room]?.mqttTopics?.length) ? Boolean(st.mqttOn) : undefined,
    ramp: ctx.ramps?.[room] ? { dir: ctx.ramps[room].dir, since: toIso(ctx.ramps[room].startedTs) } : null
  };
}

function phaseLogFields(pi) {
  const p = pi || phaseInfo;
  return {
    phase: p?.phase ?? "",
    phase_reason: p?.phaseReason ?? "",
    morning_progress_pct: (p?.morning?.progressPct ?? ""),
    morning_ramp_factor: Number.isFinite(p?.morning?.rampFactor) ? Number(p.morning.rampFactor.toFixed(3)) : "",
    darkness_state: p?.darkness?.state ?? "",
    darkness_score: Number.isFinite(p?.darkness?.score) ? Number(p.darkness.score.toFixed(3)) : "",
    darkness_hold_remain_s: (p?.darkness?.holdRemainingSec ?? "")
  };
}

function logApply(room, trigger, usedProfile, desired) {
  const pi = desired.phaseInfo || phaseInfo;
  pushLogLine(csvLine({
    ts: toIso(),
    room,
    trigger,
    mode: modes.vacation ? "vacation" : "normal",
    profile: usedProfile,
    manual_override: isRoomManual(ctx, room) ? "1" : "0",
    target_kelvin: desired.kelvin,
    target_lux: desired.targetLux,
    outdoor_lux: outLux,
    outlux_ema: outLuxEMA,
    sun_az: anchors.azimuth,
    sun_el: anchors.elevation,
    estimated_daylight_lux: desired.daylightLux,
    brightness_target: desired.briTarget,
    brightness_applied: desired.briApplied,
    transition: desired.transition,
    reason: desired.reason,
    ...phaseLogFields(pi)
  }));
}

function logOff(room, trigger, reason) {
  pushLogLine(csvLine({
    ts: toIso(),
    room,
    trigger,
    mode: modes.vacation ? "vacation" : "normal",
    profile: profileCurrent,
    manual_override: isRoomManual(ctx, room) ? "1" : "0",
    target_kelvin: "",
    target_lux: "",
    outdoor_lux: outLux,
    outlux_ema: outLuxEMA,
    sun_az: anchors.azimuth,
    sun_el: anchors.elevation,
    estimated_daylight_lux: "",
    brightness_target: "",
    brightness_applied: "",
    transition: "",
    reason,
    ...phaseLogFields(phaseInfo)
  }));
}

if (!enabled) {
  context.set("hcl", ctx);
  return [null, null, { payload: debug }, null];
}

function getPhaseInfoForProfile(profileUsed, mutate = false) {
  return computePhaseInfo(ctx, now, anchors, sleepMin, wakeMin, profileUsed, params, outLuxEMA, { mutate });
}

function computeDesired(room, profileUsed, phaseOverride = null) {
  const phaseUsed = phaseOverride || ((profileUsed === profileCurrent) ? phaseInfo : getPhaseInfoForProfile(profileUsed, false));

  const phaseName = phaseUsed.phase;
  const segUsed = phaseUsed.segmentForLux;
  const inNightUsed = (phaseName === "night");
  const inMorningUsed = (phaseName === "morning");

  const daylightLux = estimateDaylightLux(room, anchors, outLuxEMA, params);

  let targetLux;
  if (phaseName === "evening" && params.phase.darknessDetectEnable) {
    const dayTarget = computeTargetLux(room, "day", profileUsed, modes);
    const eveTarget = computeTargetLux(room, "evening", profileUsed, modes);
    const blend = clamp(0, Number(phaseUsed.darkness?.blend01 ?? 1), 1);
    targetLux = Math.round(lerp(dayTarget, eveTarget, blend));
  } else {
    targetLux = computeTargetLux(room, segUsed, profileUsed, modes);
  }

  const kBase = computeKelvin(now, anchors, profileUsed);

  let kelvin = kBase;
  let briFixed = null;
  let briMax = null;

  if (room === "toilet" || room === "kitchen") {
    if (inNightUsed) {
      kelvin = (room === "toilet") ? DEFAULTS.night.toilet_kelvin : DEFAULTS.night.kitchen_kelvin;
      briFixed = (room === "toilet") ? params.toiletNightBri : params.kitchenNightBri;
      briMax = (room === "toilet") ? params.toiletNightBriMax : params.kitchenNightBriMax;
    } else if (inMorningUsed) {
      kelvin = (room === "toilet") ? DEFAULTS.morning.toilet_kelvin : DEFAULTS.morning.kitchen_kelvin;
      briFixed = (room === "toilet") ? params.toiletMorningBri : params.kitchenMorningBri;
    }
  }

  let briTarget, deficit, ratio;
  if (briFixed !== null) {
    briTarget = Math.round(briFixed);
    deficit = null; ratio = null;
  } else {
    const b = computeBrightness(room, targetLux, daylightLux);
    briTarget = b.brightness;
    deficit = b.deficit; ratio = b.ratio;
    briTarget = applyProfileBrightness(room, briTarget, profileUsed, params);
  }

  let morningRampFactor = 1;
  if (inMorningUsed) {
    morningRampFactor = clamp(0, Number(phaseUsed.morning?.rampFactor ?? 1), 1);
    // v1.1.3: a fix reggeli ertek (WC/konyha) mar maga a reggeli celszint,
    // ezert a felfutas ne vigye a felenel lejjebb. A lux-alapu szobakra a regi also korlat marad.
    const rampFloor = (briFixed !== null)
      ? Math.max(DEFAULTS.minBrightness[room] ?? 2, Math.round(briFixed * 0.5))
      : (DEFAULTS.minBrightness[room] ?? 2);
    briTarget = Math.round(briTarget * morningRampFactor);
    briTarget = clamp(rampFloor, briTarget, DEFAULTS.maxBrightness[room] ?? 100);
  }

  return {
    targetLux,
    daylightLux,
    kelvin,
    briTarget,
    deficit,
    ratio,
    briMax,
    segment: segUsed,
    phase: phaseName,
    phaseReason: phaseUsed.phaseReason,
    morningProgressPct: phaseUsed.morning?.progressPct ?? null,
    morningRampFactor,
    darknessState: phaseUsed.darkness?.state ?? null,
    darknessScore: phaseUsed.darkness?.score ?? null,
    phaseInfo: phaseUsed
  };
}

/**
 * forceMode:
 *  - "normal": bypass cadence/threshold, keep rate-limit (unless bypassRateLimitOn is true)
 *  - "profile": bypass cadence/threshold AND bypass rate-limit (instant)
 */
function decideApply(ctx, room, desiredBri, desiredKelvin, force, forceMode, bypassRateLimitOn = false) {
  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  const lastBri = Number.isFinite(last.bri) ? Number(last.bri) : -1;

  if (force) {
    if (forceMode === "profile") return { ok: true, bri: desiredBri, limited: false, reason: "force_profile" };
    if (bypassRateLimitOn) return { ok: true, bri: desiredBri, limited: false, reason: "force_instant_on" };

    if (lastBri >= 0) {
      const maxStep = params.rateLimitPct;
      const limited = clamp(lastBri - maxStep, desiredBri, lastBri + maxStep);
      return { ok: true, bri: Math.round(limited), limited: limited !== desiredBri, reason: limited !== desiredBri ? "rate_limited_force" : "force" };
    }
    return { ok: true, bri: desiredBri, limited: false, reason: "force" };
  }

  return shouldApply(ctx, room, desiredBri, desiredKelvin, params);
}

function applyRoom(room, trigger, force = false, forceMode = "normal", profileUsed = profileCurrent, phaseOverride = null, bypassRateLimitOn = false) {
  if (!ROOMS[room]) return;

  const meta0 = roomMeta(room);

  if (meta0.manual && !force) { debug.rooms[room] = { meta: meta0, skipped: "manual_override" }; return; }

  const roomOn = anyRoomOn(ctx, room);
  const isPirRoom = (room === "toilet" || room === "kitchen");

  if (!roomOn && !isPirRoom && !force) { debug.rooms[room] = { meta: meta0, skipped: "lights_off" }; return; }

  const desired = computeDesired(room, profileUsed, phaseOverride);

  let briToApply = desired.briTarget;
  if (Number.isFinite(desired.briMax)) briToApply = Math.min(briToApply, desired.briMax);

  let kelvin = desired.kelvin;
  const firstHA = (ROOMS[room].lights || [])[0];
  if (firstHA) kelvin = lightKelvinClamp(firstHA, kelvin);

  const decision = decideApply(ctx, room, briToApply, kelvin, force, forceMode, bypassRateLimitOn);
  if (!decision.ok) { debug.rooms[room] = { meta: meta0, desired, skipped: decision.reason, decision }; return; }
  briToApply = decision.bri ?? briToApply;

  const transition = (trigger === "pir_on") ? DEFAULTS.transitionSec.fast : DEFAULTS.transitionSec.normal;

  const ok = emitRoomTurnOn(room, briToApply, kelvin, transition, haMsgs, mqttMsgs, ctx);
  if (ok) {
    setRoomApplied(ctx, room, briToApply, kelvin);
    logApply(room, trigger, profileUsed, { ...desired, briApplied: briToApply, kelvin, transition, reason: decision.reason });
    debug.rooms[room] = { meta: roomMeta(room), desired, applied: { bri: briToApply, kelvin, transition }, decision };
  } else {
    debug.rooms[room] = { meta: meta0, desired, skipped: "no_targets" };
  }
}

// PIR tracking
function setMotion(ctx, room, on) {
  ctx.roomState = ctx.roomState || {};
  ctx.roomState[room] = ctx.roomState[room] || {};
  if (on) ctx.roomState[room].lastMotionTs = Date.now();
  ctx.roomState[room].pirState = on ? "on" : "off";
}

function checkAutoOff(room) {
  const st = ctx.roomState?.[room] || {};
  const pir = st.pirState || "off";
  const lastMotion = Number(st.lastMotionTs ?? 0);
  const roomOn = anyRoomOn(ctx, room);

  const delaySec = (room === "toilet") ? params.offDelayToiletSec : params.offDelayKitchenSec;

  if (roomOn && pir === "off" && lastMotion > 0) {
    const elapsedSec = (Date.now() - lastMotion) / 1000;
    if (elapsedSec >= delaySec) {
      if (!isRoomManual(ctx, room)) {
        const ok = emitRoomTurnOff(room, haMsgs, mqttMsgs, ctx);
        if (ok) {
          logOff(room, "pir_off_timeout", `off_after_${Math.round(delaySec)}s`);
          debug.rooms[room] = { ...(debug.rooms[room] || {}), turnedOff: true, elapsedSec };
        }
      }
    }
  }
}

function briStep(room, deltaPct) {
  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  const desired = computeDesired(room, profileCurrent);

  const currentBri = Number.isFinite(last.bri) ? Number(last.bri) : desired.briTarget;
  const currentK = Number.isFinite(last.kelvin) ? Number(last.kelvin) : desired.kelvin;

  const nextBri = clamp(DEFAULTS.minBrightness[room] ?? 2, Math.round(currentBri + deltaPct), DEFAULTS.maxBrightness[room] ?? 100);

  setManual(ctx, room, true, params);

  const ok = emitRoomTurnOn(room, nextBri, currentK, DEFAULTS.transitionSec.fast, haMsgs, mqttMsgs, ctx);
  if (ok) {
    setRoomApplied(ctx, room, nextBri, currentK);
    logApply(room, "bri_step", profileCurrent, { ...desired, briApplied: nextBri, kelvin: currentK, transition: DEFAULTS.transitionSec.fast, reason: "manual_bri_step" });
    debug.rooms[room] = { ...(debug.rooms[room] || {}), meta: roomMeta(room), briStep: { from: currentBri, to: nextBri } };
  }
}

function applySceneKey(room, sceneKey) {
  setManual(ctx, room, true, params);

  const key = `${room}_${sceneKey}`;
  const sceneEntity = SCENES[key];

  if (sceneEntity && !(ROOMS[room]?.mqttTopics?.length)) {
    haMsgs.push({ payload: { action: "scene.turn_on", target: { entity_id: [sceneEntity] }, data: {} }, hcl: { kind: "scene_apply", room, sceneKey } });
    debug.rooms[room] = { ...(debug.rooms[room] || {}), meta: roomMeta(room), sceneApplied: sceneEntity };
    return;
  }

  const desired = computeDesired(room, profileCurrent);
  const warmK = clamp(2000, desired.kelvin - 400, 3000);
  const bri = clamp(DEFAULTS.minBrightness[room] ?? 2, Math.round(desired.briTarget * 0.75), DEFAULTS.maxBrightness[room] ?? 100);

  const ok = emitRoomTurnOn(room, bri, warmK, DEFAULTS.transitionSec.normal, haMsgs, mqttMsgs, ctx);
  if (ok) {
    setRoomApplied(ctx, room, bri, warmK);
    logApply(room, "scene_apply_fallback", profileCurrent, { ...desired, briApplied: bri, kelvin: warmK, transition: DEFAULTS.transitionSec.normal, reason: `scene_${sceneKey}` });
    debug.rooms[room] = { ...(debug.rooms[room] || {}), meta: roomMeta(room), sceneFallback: { sceneKey, bri, kelvin: warmK } };
  }
}

function applyProfileSet(newProfile) {
  if (!newProfile) return;

  haMsgs.push(actionSelectProfile(newProfile));
  const phaseOverride = getPhaseInfoForProfile(newProfile, false);

  for (const room of Object.keys(ROOMS)) {
    if (anyRoomOn(ctx, room) && !isRoomManual(ctx, room)) {
      applyRoom(room, "profile_set", true, "profile", newProfile, phaseOverride);
    }
  }
  debug.cmd = { cmd: "PROFILE_SET", profile: newProfile, policy: "no_auto_manual" };
}

// ============================================================
// RAMP ENGINE (unchanged)
// ============================================================
function stopRamp(room, reason = "stop") {
  const r = ctx.ramps?.[room];
  if (!r) return;

  try { if (r.intervalId) clearInterval(r.intervalId); } catch (e) { }
  try { if (r.timeoutId) clearTimeout(r.timeoutId); } catch (e) { }
  delete ctx.ramps[room];

  const csv = {
    payload: csvLine({
      ts: toIso(),
      room,
      trigger: "ramp_stop",
      mode: modes.vacation ? "vacation" : "normal",
      profile: profileCurrent,
      manual_override: isRoomManual(ctx, room) ? "1" : "0",
      target_kelvin: "",
      target_lux: "",
      outdoor_lux: outLux,
      outlux_ema: outLuxEMA,
      sun_az: anchors.azimuth,
      sun_el: anchors.elevation,
      estimated_daylight_lux: "",
      brightness_target: "",
      brightness_applied: "",
      transition: "",
      reason,
      ...phaseLogFields(phaseInfo)
    }),
    filename: LOG_FILENAME
  };

  node.send([null, csv, { payload: { ts: toIso(), version: VERSION, event: "ramp_stop", room, reason, phase: phaseInfo.phase, phase_reason: phaseInfo.phaseReason } }, null]);
  context.set("hcl", ctx);
}

function rampTick(room) {
  const r = ctx.ramps?.[room];
  if (!r) return;

  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  const cur = Number.isFinite(last.bri) ? Number(last.bri) : (r.startBri ?? (DEFAULTS.minBrightness[room] ?? 2));
  const k = Number.isFinite(last.kelvin) ? Number(last.kelvin) : (r.kelvin ?? 2700);

  const delta = (r.dir === "up") ? DEFAULTS.rampStepPct : -DEFAULTS.rampStepPct;
  const next = clamp(DEFAULTS.minBrightness[room] ?? 2, Math.round(cur + delta), DEFAULTS.maxBrightness[room] ?? 100);

  if (next === cur) { stopRamp(room, "limit_reached"); return; }

  const ha = [];
  const mqtt = [];
  const ok = emitRoomTurnOn(room, next, k, DEFAULTS.transitionSec.ramp, ha, mqtt, ctx);
  if (ok) {
    setRoomApplied(ctx, room, next, k);
    node.send([ha.length ? ha : null, null, null, mqtt.length ? mqtt : null]);
    context.set("hcl", ctx);
  }
}

function startRamp(room, dir) {
  if (!ROOMS[room]) return;

  stopRamp(room, "restart");
  setManual(ctx, room, true, params);

  if (!isRoomConsideredOn(ctx, room)) {
    applyRoom(room, "ramp_start_on", true, "normal", profileCurrent, null, true);
  }

  const st = ctx.roomState?.[room] || {};
  const last = st.lastApplied || {};
  const desired = computeDesired(room, profileCurrent);

  const startBri = Number.isFinite(last.bri) ? Number(last.bri) : desired.briTarget;
  const kelvin = Number.isFinite(last.kelvin) ? Number(last.kelvin) : desired.kelvin;

  const intervalId = setInterval(() => rampTick(room), DEFAULTS.rampIntervalMs);
  const timeoutId = setTimeout(() => stopRamp(room, "safety_timeout"), DEFAULTS.rampSafetyMs);

  ctx.ramps[room] = { dir, intervalId, timeoutId, startedTs: Date.now(), startBri, kelvin };

  const csv = {
    payload: csvLine({
      ts: toIso(),
      room,
      trigger: "ramp_start",
      mode: modes.vacation ? "vacation" : "normal",
      profile: profileCurrent,
      manual_override: "1",
      target_kelvin: kelvin,
      target_lux: desired.targetLux,
      outdoor_lux: outLux,
      outlux_ema: outLuxEMA,
      sun_az: anchors.azimuth,
      sun_el: anchors.elevation,
      estimated_daylight_lux: desired.daylightLux,
      brightness_target: "",
      brightness_applied: startBri,
      transition: DEFAULTS.transitionSec.ramp,
      reason: `dir_${dir}`,
      ...phaseLogFields(desired.phaseInfo || phaseInfo)
    }),
    filename: LOG_FILENAME
  };

  node.send([null, csv, { payload: { ts: toIso(), version: VERSION, event: "ramp_start", room, dir, startBri, kelvin, phase: phaseInfo.phase, phase_reason: phaseInfo.phaseReason } }, null]);
  context.set("hcl", ctx);
}

// ============================================================
// COMMAND DISPATCH
// ============================================================
function dispatchCmd(c) {
  debug.cmd = c;

  if (c.cmd === "_UNMAPPED") { debug.unmapped = c.source; return; }

  const room = c.room;

  if (room && c.isUser && !["BRI_RAMP_START_UP", "BRI_RAMP_START_DOWN", "BRI_RAMP_STOP"].includes(c.cmd)) {
    stopRamp(room, "interrupted_by_user_cmd");
  }

  if (c.isUser && room && shouldAutoManual(c.cmd)) setManual(ctx, room, true, params);

  switch (c.cmd) {
    case "ROOM_ON":
      applyRoom(room, "cmd_room_on", true, "normal", profileCurrent, null, true);
      return;

    case "ROOM_OFF": {
      const ok = emitRoomTurnOff(room, haMsgs, mqttMsgs, ctx);
      if (ok) logOff(room, "cmd_room_off", "user_off");
      return;
    }

    case "ROOM_TOGGLE": {
      const on = isRoomConsideredOn(ctx, room);
      if (on) {
        const ok = emitRoomTurnOff(room, haMsgs, mqttMsgs, ctx);
        if (ok) logOff(room, "cmd_room_toggle_off", "user_toggle_off");
      } else {
        applyRoom(room, "cmd_room_toggle_on", true, "normal", profileCurrent, null, true);
      }
      return;
    }

    case "BRI_STEP_UP":
      briStep(room, +(c.args?.stepPct ?? 10));
      return;

    case "BRI_STEP_DOWN":
      briStep(room, -(c.args?.stepPct ?? 10));
      return;

    case "BRI_RAMP_START_UP":
      startRamp(room, "up");
      return;

    case "BRI_RAMP_START_DOWN":
      startRamp(room, "down");
      return;

    case "BRI_RAMP_STOP":
      stopRamp(room, "release");
      return;

    case "SCENE_APPLY":
      applySceneKey(room, c.args?.sceneKey ?? "RELAX");
      return;

    case "MANUAL_TOGGLE": {
      const nowManual = toggleManual(ctx, room, params);
      debug.rooms[room] = { ...(debug.rooms[room] || {}), meta: roomMeta(room), manualToggled: nowManual };
      return;
    }

    case "PROFILE_SET":
      applyProfileSet(c.args?.profile);
      return;

    default:
      return;
  }
}

// ============================================================
// HA state changes (optional)
// ============================================================
function handleLightState(entity, oldState, newState) {
  if (!entity || oldState === null || newState === null) return;
  if (String(oldState) === "off" && String(newState) === "on") {
    const room = findRoomByLight(entity);
    if (!room) return;
    if (isRoomManual(ctx, room)) return;
    applyRoom(room, "manual_on", true, "normal", profileCurrent, null, true);
  }
}

function handleScene(entity, newState) {
  if (!entity) return;
  if (String(newState) !== "on") return;

  const m = /^scene\.(living|bedroom|kitchen|office|corridor|toilet|storage)_/i.exec(entity);
  if (m) {
    const room = m[1].toLowerCase();
    setManual(ctx, room, true, params);
    debug.rooms[room] = { ...(debug.rooms[room] || {}), meta: roomMeta(room), sceneTriggered: entity };
  }
}

// ============================================================
// DISPATCH FLOW
// ============================================================
if (raw.type === "pir") {
  const room = raw.room;
  const isOn = String(raw.newState) === "on";

  ctx.roomState[room] = ctx.roomState[room] || {};
  const st = ctx.roomState[room];

  if (isOn) {
    const lastOn = Number(st.lastPirOnTs ?? 0);
    const dt = lastOn ? (Date.now() - lastOn) : 999999;

    if (dt < params.pirDedupeMs) {
      debug.rooms[room] = { ...(debug.rooms[room] || {}), meta: roomMeta(room), pirDeduped: true, pirDedupeMs: params.pirDedupeMs, dtMs: dt };
    } else {
      st.lastPirOnTs = Date.now();
      setMotion(ctx, room, true);
      applyRoom(room, "pir_on", true, "normal", profileCurrent, null, true);
    }
  } else {
    setMotion(ctx, room, false);
  }
}

if (raw.type === "light") handleLightState(raw.entity, raw.oldState, raw.newState);
if (raw.type === "scene") handleScene(raw.entity, raw.newState);

const cmds = normalizeToCmds(raw);
for (const c of cmds) dispatchCmd(c);

// HA profile change -> instant re-apply on ON rooms
if (profileChangeFromHA) {
  const p = getProfile();
  const phaseOverride = getPhaseInfoForProfile(p, false);
  for (const room of Object.keys(ROOMS)) {
    if (anyRoomOn(ctx, room) && !isRoomManual(ctx, room)) {
      applyRoom(room, "profile_change_ha", true, "profile", p, phaseOverride);
    }
  }
  checkAutoOff("toilet");
  checkAutoOff("kitchen");
  context.set("hcl", ctx);
  return [
    haMsgs.length ? haMsgs : null,
    logMsgs.length ? logMsgs : null,
    { payload: debug },
    mqttMsgs.length ? mqttMsgs : null
  ];
}

// Periodic / environment / helper updates
if (["tick", "lux", "sun", "weather", "cover", "mode", "config"].includes(raw.type)) {
  for (const room of Object.keys(ROOMS)) {
    if (anyRoomOn(ctx, room) && !isRoomManual(ctx, room)) {
      applyRoom(room, raw.type, configForce, "normal", profileCurrent);
    } else {
      debug.rooms[room] = debug.rooms[room] || { meta: roomMeta(room), skipped: anyRoomOn(ctx, room) ? "manual_override" : "lights_off" };
    }
  }
  checkAutoOff("toilet");
  checkAutoOff("kitchen");
}

context.set("hcl", ctx);

return [
  haMsgs.length ? haMsgs : null,
  logMsgs.length ? logMsgs : null,
  { payload: debug },
  mqttMsgs.length ? mqttMsgs : null
];