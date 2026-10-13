# HCL Lighting Engine: Node-RED flow dokumentáció

> Verziópontosítás, 2026-10-13. A tulajdonos által megerősített legfrissebb HCL motor az [1.1.4-es forrás](../node-red/hcl-engine-v1.1.4.js). Az alábbi korábbi felmérés verzióhivatkozásai történeti adatok; most nem történt új élő flow-ellenőrzés.


A HCL Lighting Engine a cirkadián fényvezérlés motorja: szobánként számítja ki a lámpák fényerejét és színhőmérsékletét a napszak, a napállás, a kültéri fényviszonyok és a kiválasztott profil alapján. A logika teljes egészében egyetlen Node-RED function node-ban fut, a hozzá tartozó dashboard-helpereket a [hcl-phase-helpers.md](hcl-phase-helpers.md) írja le.

A dokumentum forrása a Node-RED admin API élő lekérdezése (`GET http://192.168.1.212:1880/flows`), a `HCL Lighting Engine v1.0.0` tab (`b7e85f9fba9a4c2e`) alapján.

## A tab felépítése

34 node oszlik meg a következőképp:

| Node típus | Darab | Szerep |
|---|---|---|
| `mqtt in` | 10 | Fizikai kapcsolók, gombok, PIR-ek (Zigbee2MQTT és Tasmota topicok) |
| `server-state-changed` | 9 | HA entitás-figyelés (PIR, kültéri fény, nap, redőnyök, módok, profil) |
| `function` | 8 | A motor kódja, csak egy aktív, hét parkolt korábbi verzió (lásd lent) |
| `inject` | 2 | Manuális/időzített újraszámolás indítása |
| `api-call-service` | 1 | HA service hívás a lámpák vezérlésére |
| `mqtt out` | 1 | Zigbee2MQTT-s lámpák közvetlen vezérlése topicon keresztül |
| `file` | 1 | CSV naplózás |
| `debug` | 1 | Debug kimenet |
| `comment` | 1 | Megjegyzés node |

### Csak egy function node aktív

A tabon nyolc `HCL Engine` nevű function node fekszik egymás mellett: `v1.0.1`, `v1.0.4`, `v1.0.7`, `v1.0.8`, `v1.0.9`, `v1.1.0`, `v1.1.1` és `v1.1.2`. A `wires` mezők alapján egyedül a **`HCL Engine v1.1.2`** van bekötve: négy kimenő drótja fut tovább a service call, a CSV-log, a debug és az MQTT-out node-okhoz. A másik hét egy dróttalan, kikapcsolt állapotú history-sor: korábbi fejlesztési verziók, amiket valaki referenciának hagyott a taben, de amik éles üzemben nem futnak. A dokumentum a továbbiakban kizárólag a `v1.1.2` verzióval foglalkozik.

## Bemenetek szobánként

**`server-state-changed` triggerek** (globális szenzorok és módok, nem szoba-specifikusak):

- PIR kitchen, Outdoor lux, `sun.sun`, redőnyök (covers, összevontan)
- Módok: vacation, cleaning, guests
- `HCL profile/enable` (az `input_select.hcl_profile` és `input_boolean.hcl_enable` figyelése)

**`mqtt in` fizikai kapcsolók, szoba szerint**:

| Szoba | Topic | Forrás |
|---|---|---|
| Office | `zigbee2mqtt/0x943469fffe7ce662/action` | TS0044 4-gombos Zigbee kapcsoló |
| Bedroom | `zigbee2mqtt/TS0044_BEDROOM/action` | TS0044 4-gombos Zigbee kapcsoló |
| Bedroom | `zigbee2mqtt/0x70ac08fffe9592fb/action` | Scene kapcsoló |
| Bedroom | `stat/SW_BadR/RESULT` | Tasmota fali kapcsoló |
| Corridor | `stat/Corridorsw/button` | Tasmota gomb |
| Corridor | `zigbee2mqtt/CorridorHue/action` | Hue dimmer |
| Living | `stat/TesztSW/RESULT` | Tasmota fali kapcsoló |
| Storage | `stat/Suffny/POWER` | Tasmota relé |
| Toilet | `stat/ToiletSW/POWER1` | Tasmota fali kapcsoló |
| Toilet | `zigbee2mqtt/present sensor` | Zigbee2MQTT jelenlét-szenzor (PIR) |

A `parseIncoming()` függvény ezekből a topic- és payload-mintázatokból normalizál egységes eseménytípust (`pir`, `light`, `scene`, `config`, `lux`, `sun`, `weather`, `tick` stb.), amit aztán a `normalizeToCmds()` fordít le konkrét parancsokra (`ROOM_TOGGLE`, `ROOM_ON`, `ROOM_OFF`, `BRI_STEP_UP/DOWN`, `BRI_RAMP_START_UP/DOWN`, `BRI_RAMP_STOP`, `SCENE_APPLY`, `MANUAL_TOGGLE`, `PROFILE_SET`).

## A motor logikája (`HCL Engine v1.1.2`)

A kódot négy nagy szakaszra érdemes bontani: konfiguráció és alapértékek, fázisszámítás, fényerő/kelvin-számítás, és a parancs-dispatch. A teljes forrás 2150 sor. Az alábbi összefoglaló a döntő logikát mutatja be, nem a teljes kódot.

### Szobák és eszközök

A `ROOMS` konstans hét szobát definiál (`corridor`, `storage`, `toilet`, `office`, `bedroom`, `living`, `kitchen`), mindegyikhez lámpaentitás-listával, MQTT-topicokkal és ablak/redőny-adatokkal (azimut és súly, a nappali fény becsléséhez). A `kitchen` bejegyzés lámpalista nélküli, csak alapérték-kompatibilitási céllal maradt a kódban. A konyha tényleges fényvezérlését a [SceneMaster](scenemaster-engine-flow.md) végzi, nem a HCL motor.

### Fázis-state machine

A motor négy fázist ismer: `morning`, `day`, `evening`, `night`. A döntés sorrendje:

1. Ha a profil `Night`, vagy az aktuális idő az alvás-ébredés ablakban van (`hcl_sleep_start`–`hcl_wake_time`) → `night`.
2. Ha a morning ramp engedélyezve van és az idő a morning ablakban van (`resolveMorningWindow`, a [hcl-phase-helpers.md](hcl-phase-helpers.md) `hcl_morning_*` paraméterei szerint) → `morning`.
3. Egyébként, ha a sötétség-detektor engedélyezve van, a `computePhaseInfo()` hysteresis-logikája dönt `day` és `evening` között.
4. Ha a detektor le van tiltva, a kód az órára visszaeső, egyszerű napkelte/napnyugta-alapú (`legacyTimeSegment`) logikára vált.

**A sötétség-detekció hysteresis-számítása** (a 3. pont részletezve):

```js
const sunDarkNorm = darkNormLowerIsDarker(anchors.elevation, p.darknessSunElEnter, p.darknessSunElExit);
const luxDarkNorm = darkNormLowerIsDarker(outLuxEMA, p.darknessOutLuxEmaEnter, p.darknessOutLuxEmaExit);
const baseScore = (wSun * sunDarkNorm) + (wLux * luxDarkNorm) + (wRoom * roomDayDarkNorm);
const darknessScore = clamp(0, baseScore + weatherBoost, 1);

const enterCandidate = detectorEnabled && !isNight && !morning.inMorning
  && hardDarkHint && (darknessScore >= enterScore);
const exitCandidate = detectorEnabled && hardBrightHint && (darknessScore <= exitScore);
```

A napmagasság és a kültéri lux EMA-ja külön-külön 0–1 közötti „sötétség-normát” ad (`darkNormLowerIsDarker`: minél alacsonyabb az érték, annál sötétebb), ezeket a motor súlyozva összegzi, opcionálisan az időjárás-borongósság és a becsült szobai nappali fény hozzáadásával. A belépési küszöb (`enterScore`) mindig magasabb, mint a kilépési (`exitScore`), tehát a rendszer nem vált oda-vissza egy határérték körül lebegő pontszámnál.

Fontos, hogy a puszta küszöbérték-átlépés önmagában nem vált fázist: a `ps.enterCandidateSince`/`exitCandidateSince` időbélyegek követik, mióta áll fenn a jelölt állapot, és csak akkor kapcsol a motor, ha ez az idő eléri a `hcl_evening_confirm_sec` (belépéshez) vagy `hcl_evening_release_confirm_sec` (kilépéshez) értéket. Belépés után a `hcl_evening_min_hold_sec` szerinti minimális ideig a motor esti fázisban marad, függetlenül attól, hogy közben világosodik-e. Ez akadályozza meg, hogy egy átvonuló felhő pár percre visszalökje nappali fázisba a rendszert.

### Fényerő és színhőmérséklet számítása

- **Kelvin** (`computeKelvin`): a napkelte/napnyugta körüli időablakokban lineárisan interpolál 2200 K (éjszaka) és 4800 K (nappal) között, majd a profil módosítja (`Relax` −300 K, `Focus` +500 K, `TV` fixen 2400 K, `Cleaning` fixen 4000 K, `Night` fixen 2200 K).
- **Célfényerő lux-ban** (`computeTargetLux`): szobánként és napszak-szegmensenként (`day`/`evening`/`night`) rögzített célértékből indul (`DEFAULTS.targetLux`), amit borús időjárás 1,15×-re, a profil pedig tovább módosít (`Relax`/`TV` 0,80×, `Focus` 1,20×, `Cleaning` 1,35×).
- **Fényerő százalékban** (`computeBrightness`): a célfényerő és a becsült beérkező nappali fény (`daylightLux`, ablak-azimut, redőnyállás és fényáteresztés alapján becsülve) közti hiányt gamma-görbével (`γ = 0,85`) alakítja fényerő-százalékká, szobánkénti min/max korláttal.
- **Profil-szorzó** (`applyProfileBrightness`): ha `hcl_profile_brightness_enable` be van kapcsolva, a kapott fényerőt még megszorozza a profilhoz tartozó `hcl_bri_mult_*` értékkel.
- **Alkalmazási kapu** (`shouldApply`): a motor nem küld ki minden számítást azonnal, csak akkor, ha eltelt az `hcl_update_interval_sec` (alapértelmezés 120 s), és a változás meghaladja az `hcl_brightness_threshold_pct` vagy `hcl_kelvin_threshold` küszöböt. Ez korlátozza a lámpák felé menő parancsok gyakoriságát.

### Futásidejű paraméterek és alapértékek

A `getRuntimeParams()` függvény minden `hcl_*` helpert `getHelperNumber`/`getHelperBool`/`getHelperStr` hívással olvas ki, és minden hívásnak van egy beégetett alapérték-tartaléka a `DEFAULTS` konstansban. Ha egy helper entitás nem létezik Home Assistantban, a motor **nem hibázik**, hanem csendben az alapértéket használja.

Az élő rendszerben mind a 46 `hcl_*` entitás létezik, tehát a motor ténylegesen a dashboard-értékekkel fut, nem az alapértékekkel. Ezek az élő értékek több ponton eltérnek attól, amit a `hcl_phase_helpers.yaml` alapértékként rögzít (részletek: [hcl-phase-helpers.md](hcl-phase-helpers.md)). A legfontosabb eltérés a két lux-küszöb: élesben 300/900 lx fut a YAML-ban írt 2500/4500 lx helyett, aminek a fázisváltásokra gyakorolt hatását a HCL logelemzés (helyi, nem feltöltött forrás: `hcl-log-elemzes.md`) méri ki.

### Toilet és kitchen: PIR-vezérelt külön ág

A `toilet` és `kitchen` szoba PIR-mozgásérzékelős, önálló ággal rendelkezik (`isPirRoom`): mozgásra azonnal bekapcsol (`pir_on` trigger, gyors 1 másodperces átmenettel), majd `checkAutoOff()` a `hcl_toilet_off_delay`/`hcl_kitchen_off_delay` (másodpercben) lejárta után lekapcsol, ha közben nem érkezett új mozgás. Éjszakai és reggeli fázisban ez a két szoba fix fényerő/kelvin-értékeket kap (`hcl_toilet_night_brightness`, `hcl_kitchen_morning_brightness` stb.) a normál lux-alapú számítás helyett.

## Kimenetek

A function node négy kimeneti ágat ad vissza (`[haMsgs, logMsgs, debug, mqttMsgs]`):

1. **HA Action (dynamic)** (`api-call-service`): dinamikusan összeállított `light.turn_on`/`light.turn_off` service hívások a HA lámpaentitásokra.
2. **CSV log** (`file` node, `append CSV log`): soronkénti napló a `/homeassistant/www/hcl_logv1.1.2.csv` fájlba, minden alkalmazott vagy elutasított döntésről.
3. **Debug objektum**: a jelenlegi fázis, sötétség-pontszám, paraméterek és szobánkénti állapot, a Node-RED debug oldalsávra.
4. **`mqtt out`**: közvetlen Zigbee2MQTT-üzenetek a `living` szoba lámpáihoz (`zigbee2mqtt/LVcelling/cct/set`), amik nem HA-entitásként, hanem MQTT-n keresztül vannak vezérelve.

## Kapcsolódó dokumentumok

- [HCL fázis-helperek](hcl-phase-helpers.md): a `hcl_*` dashboard-paraméterek teljes listája és a betöltési hiba részletei.
