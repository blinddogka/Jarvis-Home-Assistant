# SceneMaster: Node-RED flow dokumentáció

A SceneMaster nem egyetlen Node-RED tab, hanem egy elosztott rendszer: van egy közös motor-tab, három megosztott subflow (mindegyik a `SceneMaster` kategóriában), és szoba-specifikus integrációs tabok, amik ezekhez a subflow-khoz kapcsolódnak. A hozzá tartozó, jelenleg verziózott dashboard-helpereket a [sm-kitchen-helpers.md](sm-kitchen-helpers.md) írja le.

A dokumentum forrása a Node-RED admin API élő lekérdezése (`GET http://192.168.1.212:1880/flows`).

## Architektúra áttekintés

```
MQTT (zigbee2mqtt/+/action, Z2M eszközök) ──┐
HA state (kitchen/living motion) ───────────┼──> SM Lighting Engine v2.0.0 (Multi-room)
                                             │      │
                                             │      ├─ Room Router (Z2M) ─┬─ Kitchen ág
                                             │      │                     └─ Living ág
                                             │      │
                                             │      └─ szobánként: Normalizer → Settings Gate → CORE Manual
                                             │
                                             └──> "SM BUS" (link node-ok) ──> 3 megosztott subflow
                                                                               ├─ MODULE Occupancy
                                                                               ├─ MODULE Scenes
                                                                               └─ Dashboard Publisher
```

A három subflow (`SM – Dashboard Publisher`, `SM – Module Occupancy`, `SM – MODULE Scenes`) egy-egy Node-RED subflow-definíció, amit a rendszer **szobánként külön példányban** hív be, `env` tulajdonságokkal paraméterezve (entitás-ID-k, időzítések). Ez a „Multi-room” jelző lényege: egy kódbázis, több, egymástól független paraméterezésű futtatás.

## `SM Lighting Engine v2.0.0 (Multi-room)` tab

23 node, ebből 7 function, 2×3 subflow-példány (Kitchen és Living), és `link in`/`link out` node-okból épített „SM BUS”.

### Bemenet és routing

- **`mqtt in` (`Z2M – action wildcard`)**, topic: `zigbee2mqtt/+/action`. Minden Zigbee2MQTT-eszköz akció-üzenetét egyetlen node fogadja.
- **`SM – Room Router (Z2M) v0.1.0`** function node szűri szét eszköznév alapján:

  ```js
  const MAP = {
    "SWFloorAmbient": "kitchen",
    "IKEAkapcsolo": "kitchen",
    "SWLivingMain": "living"
  };
  ```

  Ismeretlen eszköznél a router harmadik kimenetére (debug/drop) küldi az üzenetet `unknown_device` okkal.
- **`server-state-changed` (`HA – kitchen motion`, `HA – living motion`)**: a HA-oldali mozgásérzékelő-entitások változását figyelik, és a megfelelő szoba occupancy-ágába kerülnek.

### Szobánkénti feldolgozó lánc

Mindkét szoba (Kitchen, Living) ugyanazt a három function node-ot futtatja egymás után, csak külön példányban:

1. **`SM – INPUT Normalizer (Kitchen/Living) v0.2.2`**: a nyers Zigbee/HA eseményt egységes belső formátumra hozza (gesztus, capability, parancs).
2. **`SM – Settings Gate v0.1.1`**: a dashboard-vezérlőket olvassa ki (`input_select.sm_kitchen_mode`: Auto/Manual/Demo, `input_boolean.sm_kitchen_force_night`, `input_boolean.sm_kitchen_dim_enabled`), és ez alapján dönt, hogy az esemény menjen-e tovább a CORE-hoz, illetve Auto/Demo módban a modulok (occupancy, scenes) felé is. Három kimenete van: `CORE_MAIN` (a Core felé, mindig a policy szerint), `BUS_DIAG` (mindig megy, dashboardhoz/debughoz), `BUS_MODULES` (csak Auto/Demo módban).
3. **`SM – CORE Kitchen/Living Manual v0.2.1`**: a tényleges be/kikapcsolás és dimmelés végrehajtása, időszak szerinti (`night`/`day`/`evening`) rögzített fényerő/kelvin-profillal (pl. Kitchen éjjel 8 % / 2200 K, nappal 80 % / 4000 K, este 40 % / 2700 K), plusz tap/hold dimmer-logikával (`TAP_STEP_PCT: 7`, `HOLD_STEP_PCT: 5`, `HOLD_INTERVAL_MS: 200`).

### Az „SM BUS” link node-mintázat

A `link in`/`link out` node-ok neve konzekvens mindkét szoba-ágon: `SM IN (external) – optional` (belépési pont modulok felől), `SM BUS (modules tap here)` (a Settings Gate `BUS_MODULES` kimenete csatlakozik ide, ezt csapolják meg az occupancy és scenes subflow-k), `occupancy` és `scenes` (a két modul saját belépési linkje), `SM BUS pir` (occupancy-specifikus kimenet). Mivel a link ID-k szobánként különböznek, a Kitchen és a Living ág üzenetei nem keverednek. A busz-minta csak a node-elrendezés egyértelműsítésére szolgál, nem tényleges megosztott csatorna.

## A három megosztott subflow

### `SM – Dashboard Publisher v0.1.1`

Minden Normalizer/Core/modul-diagnosztikai üzenetet HA helper-entitásokba ír ki, öt kimeneti ágon (`input_text.set_value`, `input_boolean.turn_on`, `input_boolean.turn_off`, `input_number.set_value`, `input_select.select_option`). Az entitás-ID-ket `env` paraméterként kapja: Kitchen esetén ezek a [sm-kitchen-helpers.md](sm-kitchen-helpers.md)-ben dokumentált `sm_kitchen_last_*`, `sm_kitchen_drop_count`, `sm_kitchen_dim_active`, `sm_kitchen_motion_*` entitások.

### `SM – MODULE Occupancy v0.1.1`

PIR/jelenlét-alapú automatikus be- és lekapcsolás. Bemenete a Normalizer BUS (occupancy `cap:on/off`) és a Core BUS (manual override ablak figyeléséhez). Mozgás leállása után időzített lekapcsolást indít, a késleltetés nappal/éjjel/kézi-bekapcsolás után eltérő (Kitchen alapértéken: 120 s / 60 s / 600 s). A `NIGHT_FROM`/`NIGHT_TO` (22:30–06:30) dönti el, melyik késleltetés aktív.

### `SM – MODULE Scenes v0.1.1`

Színes jelenetek (scene-ek) és „mood” hangulatfények kezelése, ~580 soros function node. Két fő ág:

- **Jelenetválasztás**: Auto módban a napszak (és napnyugta utáni állapot) dönti el az aktív jelenetet, Manual módban a dashboardon kiválasztott jelenet (Kitchennél: `AmberBloom`, `NightTime`, `MalibuPink`) érvényesül.
- **Mood-lámpák**: külön engedélyezhetők (`sm_kitchen_mood_enabled`), csak egy időablakban (`sm_kitchen_mood_from`–`sm_kitchen_mood_to`) és napnyugta után aktívak, és a `sm_kitchen_mood_follow_main` dönti el, mi történjen velük, ha a fő lámpa lekapcsol (`dim`, `off`, `ignore`).

A subflow konfigurációja `env.get(...)` hívásokon keresztül szobánként felülírható; az alapértelmezés (a subflow-definíció saját `env` tömbje) a Kitchen paramétereit tartalmazza.

## `SceneMaster – Kitchen Core v0.2.1` tab: tisztázandó duplikáció

Ez a különálló tab pontosan ugyanazt a három function node-ot tartalmazza, mint a Multi-room tab Kitchen-ága: a `SM – INPUT Normalizer (Kitchen) v0.2.2`, `SM – CORE Kitchen Manual v0.2.1` és `SM – Settings Gate v0.1.1` kódja **bájtra egyezik** a két tabon (ellenőrizve `diff`-fel). A trigger-oldal viszont eltér:

| | Multi-room tab Kitchen-ága | Kitchen Core tab |
|---|---|---|
| MQTT bemenet | `zigbee2mqtt/+/action` (wildcard, router szűri) | `zigbee2mqtt/SWFloorAmbient`, `zigbee2mqtt/IKEAkapcsolo` (konkrét topic) |
| HA state bemenet | `HA – kitchen motion` | `Kitchen SW`, `kitchenpir` |

Mindkét tab `disabled: false`, tehát Node-RED szempontjából mindkettő fut. Ha mindkettő ugyanazokat a fizikai eszközöket hallgatja (ami a topic-nevek átfedése alapján valószínű, hiszen `SWFloorAmbient` és `IKEAkapcsolo` mindkét oldalon szerepel), akkor **egy adott gombnyomás vagy PIR-esemény kétszer futtatja le ugyanazt a logikát**, két külön function node-példányban, egymástól független `context` állapottal (pl. a dim-loop iránya vagy a manual-override időzítő szobánként/node-onként külön tárolódik). Ez a dokumentum nem dönti el, melyik tab az éles, mert ehhez a tényleges eszközkötéseket kellene ellenőrizni a Node-RED szerkesztőben vagy a HA-eseménynaplóban. Ez a felhasználó megerősítésére vár.

## `Hallway – Scene Master (v1.0)` tab: eltérő architektúra

A „Scene Master” nevet viseli, de **nem az SM Multi-room rendszer része**: nem használ subflow-t, nincs `SM BUS`, és egyetlen HA helper entitásra sem támaszkodik. A konfigurációja (`CFG – Hallway settings` node) a Node-RED `flow` kontextusba kerül (`flow.set("HALLWAY_CFG", ...)`), onnan olvassa a többi function node.

Ez egy önálló, egy lámpára és egy kapcsolóra épített gesztusvezérlő: 10 function node kezeli a rövid nyomást (be/kikapcsolás és fényerő-szint választás), a dupla nyomást (BOOST, vagyis átmenetileg maximális fényerő, majd automatikus visszaállás), a hosszan nyomva tartást (folyamatos dimmelés, iránya nyomásonként vált) és az utolsó kézi fényerő megjegyzését. Mivel a konfiguráció flow-kontextusban, nem HA-helperben él, a beállítások módosításához a Node-RED node-ot kell szerkeszteni és újra deploy-olni. Dashboardról nem hangolható.

## Kapcsolódó dokumentumok

- [SceneMaster kitchen helperek](sm-kitchen-helpers.md): a `sm_kitchen_*` entitások teljes listája, YAML-ban követett és csak `.storage`-ban létező bontásban.
