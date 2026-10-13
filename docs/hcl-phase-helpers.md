# HCL fázis-helperek (`hcl_phase_helpers.yaml`)

> Verziópontosítás, 2026-10-13. A tulajdonos által megerősített legfrissebb HCL motor az [1.1.4-es forrás](../node-red/hcl-engine-v1.1.4.js). Az alábbi korábbi felmérés verzióhivatkozásai történeti adatok; most nem történt új élő flow-ellenőrzés.


Ez a dokumentum a `hcl_phase_helpers.yaml` fájlban definiált helper entitásokat írja le: mit szabályoznak, milyen alapértékkel, és hogyan kapcsolódnak a [HCL Lighting Engine](hcl-lighting-engine-flow.md) Node-RED flow-hoz. A fájl célja a header-kommentje szerint a morning/day/evening/night fázislogika finomhangolása dashboardról, `hcl_*` névkonvencióval.

## Ismert probléma: a YAML fájl nem töltődik be, az entitások mégis élnek

A `hcl_phase_helpers.yaml` a repó gyökerén fekszik, nem a `packages/` mappában. A `configuration.yaml` viszont csak ezt tartalmazza:

```yaml
homeassistant:
  packages: !include_dir_named packages
```

Ez kizárólag a `packages/` alatti fájlokat tölti be, és sehol nincs `!include hcl_phase_helpers.yaml` hivatkozás. A fájl tehát nem kerül betöltésre.

Az élő rendszer állapotát 2026-08-13-án a HA REST API-val ellenőriztem (`GET /api/states`). Az eredmény két részből áll:

- **Mind a 46 `hcl_*` entitás létezik**, pontosan azon a néven, amit a Node-RED flow olvas. A fázislogika tehát élesben a dashboardról hangolható, nem a beégetett alapértékekkel fut.
- **Egyik entitás sem YAML-ból származik**: mindegyikre `editable: true` értéket ad az API, ami a HA-ban azt jelenti, hogy az entitás a felhasználói felületen (Settings → Helpers) jött létre, és a `.storage`-ban él.

Vagyis valaki kézzel újraépítette a felületen ugyanazt a helper-készletet, amit ez a YAML leír. A fájl így párhuzamos, be nem töltött másodpéldány: dokumentációként pontos, konfigurációként hatástalan.

### Az élő értékek eltérnek a YAML alapértékektől

A tényleges hangolás öt ponton tér el attól, amit ez a fájl `initial:` értékként rögzít:

| Entitás | YAML `initial` | Élő érték (2026-08-13) |
|---|---|---|
| `input_number.hcl_evening_outlux_ema_enter` | 2500 lx | **300 lx** |
| `input_number.hcl_evening_outlux_ema_exit` | 4500 lx | **900 lx** |
| `input_number.hcl_evening_confirm_sec` | 180 s | **600 s** |
| `input_number.hcl_evening_weather_gloom_boost` | 0,35 | **0,25** |
| `input_datetime.hcl_morning_fixed_start` | 06:30 | **05:58** |
| `input_boolean.hcl_debug_verbose` | `false` | **`on`** |

A többi entitás élő értéke megegyezik a YAML alapértékkel.

A két lux-küszöb eltérése a legsúlyosabb: a 2500/4500 lx helyett élesben 300/900 lx fut, ami nagyságrenddel érzékenyebbre állítja a sötétség-detektort. Ennek mérhető következményeit a HCL logelemzés (helyi, nem feltöltött forrás: `hcl-log-elemzes.md`) mutatja be.

**A kockázat**: ez a hangolás sehol nincs verziózva, csak a HA `.storage` mappájában. Ha valaki visszaállítja vagy betölti ezt a YAML fájlt, a rendszer visszaugrik a 2500/4500 lx küszöbökre, és a fényvezérlés érezhetően máshogy fog viselkedni.

**Javaslat, amit nem hajtottunk végre**: érdemes az élő értékeket visszavezetni ebbe a YAML-ba, a fájlt a `packages/` alá mozgatni, majd a UI-ban létrehozott duplikátumokat törölni. Ez élő HA-konfiguráció módosítás, ezért a döntést és a végrehajtást a felhasználóra hagyjuk.

## Entitások

### `input_boolean`

| Entitás | Név | Alapérték | Mit szabályoz |
|---|---|---|---|
| `hcl_morning_enable` | HCL Morning phase enable | `true` | Be- és kikapcsolja a morning ramp fázist. Ha ki van kapcsolva, a motor sosem lép `morning` fázisba. |
| `hcl_evening_dark_detect_enable` | HCL Evening darkness detect enable | `true` | Be- és kikapcsolja a nap→este hysteresis-alapú sötétség-detekciót. Kikapcsolva a motor az óra szerinti (legacy) day/evening logikára esik vissza. |
| `hcl_evening_use_weather` | HCL Evening use weather gloom | `true` | Beleszámítja-e az időjárás-alapú borongósság-pontszámot az esti sötétség-detekcióba. |
| `hcl_evening_use_room_daylight_estimate` | HCL Evening use room daylight estimate | `true` | Beleszámítja-e a becsült szobai nappali fényt (ablak-tájolás és redőnyállás alapján) a sötétség-döntésbe. |
| `hcl_debug_verbose` | HCL Debug verbose | `false` | Részletes fázis- és sötétség-diagnosztikát ad a debug kimenethez (`debug.phase_verbose`). |

### `input_select`

| Entitás | Név | Opciók | Alapérték | Mit szabályoz |
|---|---|---|---|---|
| `hcl_morning_start_mode` | HCL Morning start mode | `sunrise`, `fixed`, `earlier-of`, `later-of` | `earlier-of` | A morning fázis kezdetének számítási módja: napkelte, fix időpont, vagy a kettő korábbika/későbbike. |

### `input_datetime`

| Entitás | Név | Alapérték | Mit szabályoz |
|---|---|---|---|
| `hcl_morning_fixed_start` | HCL Morning fixed start | `06:30` | Fix kezdő időpont, ha `hcl_morning_start_mode` értéke `fixed`, vagy bemenet az `earlier-of`/`later-of` számításhoz. |
| `hcl_morning_end` | HCL Morning end | `10:00` | A morning fázis vége, ezután a motor day szegmensre vált. |

### `input_number`

**Morning ramp**

| Entitás | Tartomány | Alapérték | Mit szabályoz |
|---|---|---|---|
| `hcl_morning_ramp_start_factor` | 0,05–1,00 | 0,25 | A fényerő induló szorzója a ramp elején (a célfényerő hányad részéről indul a felfutás). |
| `hcl_morning_ramp_curve` | 0,50–3,00 (γ) | 1,60 | A felfutási görbe alakja: 1 alatt gyorsabb induló emelkedés, 1 fölött lassabb induló, majd gyorsuló emelkedés. |

**Nap→este hibrid sötétség-detekció (belépő/kilépő küszöbpár, hysteresis)**

| Entitás | Tartomány | Alapérték | Mit szabályoz |
|---|---|---|---|
| `hcl_evening_sun_elevation_enter` | −10–20° | 3,0° | Napmagasság-küszöb, ami alatt a rendszer az esti fázisba lépést kezdi mérlegelni. |
| `hcl_evening_sun_elevation_exit` | −10–20° | 6,0° | Napmagasság-küszöb, ami fölött a rendszer visszalép nappali fázisba. |
| `hcl_evening_outlux_ema_enter` | 0–30 000 lx | 2500 lx | Kültéri megvilágítás simított (EMA) értékének küszöbe a belépéshez. |
| `hcl_evening_outlux_ema_exit` | 0–30 000 lx | 4500 lx | Kültéri megvilágítás EMA-küszöbe a kilépéshez. |

A négy küszöb kettő-kettő párban dolgozik: az enter-érték mindig szigorúbb (sötétebb), mint az exit-érték, így a rendszer nem kapcsol oda-vissza egy határérték körül ingadozó fényviszonyoknál.

**Stabilitás, megerősítés, minimális tartás**

| Entitás | Tartomány | Alapérték | Mit szabályoz |
|---|---|---|---|
| `hcl_evening_confirm_sec` | 0–1800 s | 180 s | Ennyi ideig kell folyamatosan fennállnia a sötétedés jelének, mielőtt a motor ténylegesen esti fázisba vált. |
| `hcl_evening_release_confirm_sec` | 0–1800 s | 300 s | Ennyi ideig kell folyamatosan fennállnia a világosodás jelének, mielőtt a motor kilép az esti fázisból. |
| `hcl_evening_min_hold_sec` | 0–7200 s | 900 s | Belépés után a motor legalább ennyi ideig esti fázisban marad, függetlenül attól, hogy közben világosodik-e. |

**Időjárás- és szoba-nappali súlyozás**

| Entitás | Tartomány | Alapérték | Mit szabályoz |
|---|---|---|---|
| `hcl_evening_weather_gloom_boost` | 0,0–1,0 | 0,35 | Az időjárás-alapú borongósság-pontszám súlya a sötétség-pontszám számításában, ha `hcl_evening_use_weather` be van kapcsolva. |
| `hcl_evening_room_daylight_weight` | 0,0–1,0 | 0,25 | A becsült szobai nappali fény súlya ugyanabban a számításban, ha `hcl_evening_use_room_daylight_estimate` be van kapcsolva. |

## Kapcsolódó dokumentumok

- [HCL Lighting Engine flow dokumentáció](hcl-lighting-engine-flow.md): hogyan olvassa és használja ezeket a helpereket a Node-RED flow, mi történik hiányzó entitás esetén.
