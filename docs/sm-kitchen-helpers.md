# SceneMaster kitchen helperek (`packages/sm_kitchen_helpers.yaml`)

Ez a dokumentum a `packages/sm_kitchen_helpers.yaml` fájlban definiált helper entitásokat írja le, és bemutatja, hogy ezek mekkora hányadát fedik le a [SceneMaster](scenemaster-engine-flow.md) Kitchen-flow által ténylegesen használt entitásoknak.

A `packages/sm_kitchen_helpers.yaml` a `configuration.yaml` `homeassistant: packages: !include_dir_named packages` bejegyzése miatt **helyesen töltődik be**. Ez a fájl, a `hcl_phase_helpers.yaml`-lel ellentétben, tényleg élő HA-konfiguráció.

## Entitások a YAML-ban

### `input_text`: állapot-tükrözés a dashboardhoz

| Entitás | Mit tárol |
|---|---|
| `sm_kitchen_last_device` | Az utoljára a SceneMastert kiváltó eszköz azonosítója |
| `sm_kitchen_last_raw_action` | Az utoljára érkezett nyers esemény/akció string (pl. Zigbee2MQTT action payload) |
| `sm_kitchen_last_event` | Az ebből normalizált esemény neve |
| `sm_kitchen_last_profile` | Az utoljára alkalmazott jelenet/profil neve |
| `sm_kitchen_last_ha_action` | Az utoljára ténylegesen kiadott HA service/action |
| `sm_kitchen_last_drop_reason` | Miért dobta el a flow az utolsó eseményt (pl. debounce, letiltott modul) |

### `input_number`

| Entitás | Tartomány | Alapérték | Mit szabályoz |
|---|---|---|---|
| `sm_kitchen_drop_count` | 0–999 999 | 0 | Futó számláló az eldobott eseményekről, diagnosztikai célra. |

### `input_boolean`

| Entitás | Alapérték | Mit szabályoz |
|---|---|---|
| `sm_kitchen_dim_active` | `false` | Jelzi, hogy éppen folyamatban van-e egy dimmelési átmenet. |
| `sm_kitchen_dim_enabled` | `true` | Engedélyezi/tiltja a dimmelés-funkciót. |
| `sm_kitchen_force_night` | `false` | Manuális felülbírálás: kényszerített „éjszaka” jelenetállapot. |

### `input_select`

| Entitás | Opciók | Alapérték | Mit szabályoz |
|---|---|---|---|
| `sm_kitchen_mode` | `Auto`, `Manual`, `Demo` | `Auto` | A motor felső szintű üzemmódja. |

## Entitások, amik csak `.storage`-ban léteznek (nincsenek a YAML-ban)

A live HA entitás-regiszter átvizsgálása (`.storage/input_*`) jóval több `sm_kitchen_*` entitást talált, mint amennyi a `packages/sm_kitchen_helpers.yaml`-ban szerepel. Ezeket valaki a Settings → Helpers felületen hozta létre. Működnek, a [SceneMaster flow](scenemaster-engine-flow.md) ténylegesen olvassa és írja őket, de **nincsenek verziózva**, tehát egy konfiguráció-visszaállítás vagy -migrálás elveszítheti őket.

| Entitás | Típus | Mit szabályoz |
|---|---|---|
| `sm_kitchen_scenes_enabled` | `input_boolean` | Engedélyezi/tiltja a MODULE Scenes alrendszert konyhára. |
| `sm_kitchen_scene_mode` | `input_select` (`Auto`, `Manual`) | Auto módban a jelenet a napszak szerint választódik, Manual módban a felhasználó rögzíti. |
| `sm_kitchen_scene_manual` | `input_select` (`AmberBloom`, `NightTime`, `MalibuPink`) | A Manual módban kiválasztott konkrét jelenet neve. |
| `sm_kitchen_mood_enabled` | `input_boolean` | Engedélyezi/tiltja a „mood” (hangulat-) színfények alrendszert. |
| `sm_kitchen_mood_from` / `sm_kitchen_mood_to` | `input_text` | A mood-ablak kezdete/vége (`HH:MM` szöveg formátumban). |
| `sm_kitchen_mood_follow_main` | `input_select` (`dim`, `off`, `ignore`) | Mi történjen a mood-lámpákkal, ha a fő lámpa lekapcsol. |
| `sm_kitchen_mood_dim_scale` | `input_number` (0,1–1,0) | A mood-lámpák fényerő-szorzója a fő fényerőhöz képest. |
| `sm_kitchen_motion_enabled` | `input_boolean` | Engedélyezi/tiltja a mozgásérzékelős automatikát. |
| `sm_kitchen_motion_active` | `input_boolean` | Jelzi, hogy éppen aktív-e egy mozgás-alapú bekapcsolás. |
| `sm_kitchen_motion_manual_no_off` | `input_boolean` | Kézi bekapcsolás után a mozgásfigyelő ne kapcsolja le automatikusan a lámpát. |
| `sm_kitchen_motion_on_time_day_sec` / `_night_sec` / `_manual_sec` | `input_number` (15–360 / 15–1000 s) | Mennyi ideig maradjon égve a lámpa mozgás után, nappal / éjszaka / kézi bekapcsolás esetén. |
| `sm_kitchen_motion_last_sensor` / `_last_state` / `_pending` | `input_text` | Diagnosztikai mezők az utolsó mozgásérzékelő-eseményhez. |

## Hiányzó helperek más szobákhoz

A [SceneMaster Multi-room engine](scenemaster-engine-flow.md) Living-szoba példánya (`SM – MODULE Scenes (Living)`, `SM – Module Occupancy (Living)`, `SM – Dashboard Publisher (Living)` subflow-példányok) `sm_living_*` nevű helperekre hivatkozik. Ilyen entitás viszont **sem YAML-ban, sem `.storage`-ban nem létezik**. Részletek a flow-dokumentum „Tisztázandó” szakaszában.

## Kapcsolódó dokumentumok

- [SceneMaster flow dokumentáció](scenemaster-engine-flow.md): hogyan olvassa és írja ezeket a helpereket a Node-RED flow, és mi a helyzet a többi szobával.
