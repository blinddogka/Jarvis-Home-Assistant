# Iroda – eszközlista és Home Assistant-felmérés

- Létrehozva és utoljára frissítve: **2026. október 12.**
- Első élő ellenőrzés: **2026. október 12., 19:16–19:20, Europe/Budapest**.
- Irodai konnektor helyesbítése és ellenőrzése: **2026. október 12., 19:25–19:26, Europe/Budapest**.
- Állapot: a diktált leltár elkészült; az entitások élő, csak olvasási ellenőrzése megtörtént. A kapcsolati és működési felmérés részleges.
- Home Assistant: **Core 2026.10.1, RUNNING**, safe mode és recovery mode kikapcsolva.
- Dokumentumbeli helyiségnév: **Iroda**. Az élő Hue-csoport neve `Office`; a régi helyi HA-terület neve is `Office`, azonosítója `office`. Átnevezés nem történt.

## 1. Cél és folytatás

Ez a folyamatosan bővíthető munkadokumentum az iroda fizikai okoseszközeit, Home Assistant-entitásait, kapcsolódását és tisztázandó adatait tartja nyilván. A későbbi beszélgetésekben ezt a fájlt frissítjük.

A hosszabb távú cél **magyar hangvezérlés kialakítása Jarvis és AI segítségével**, elsőként az iroda eszközeire. Most leltár és felmérés készült; hangvezérlés vagy új automatizálás még nem került beállításra.

A konnektor/fogyasztásmérő az asztali eszközök mérésére szolgál. **A felhasználó nem szeretné kapcsolgatni; kapcsolását a hangvezérlésbe nem tervezzük be.**

**Helyesbítés:** az irodai asztal mérője `sensor.smart_socket_2_power`, neve **Office Table**, Tuya eszköz. A korábban megadott `sensor.powunifi_energy_power` a hálózati infrastruktúra közös tápellátását méri, nem az irodai asztal fogyasztását.

## 2. Források és bizonyítottság

| Jelölés | Jelentés |
|---|---|
| Tulajdonosi közlés | A beszélgetésben diktált fizikai eszköz, elhelyezés vagy használati szándék. |
| Élő HA | 2026. október 12-i, csak olvasási Home Assistant-lekérdezéssel igazolt entitás, állapot vagy attribútum. |
| Helyi korábbi adat | A munkamappa régebbi eszköz-/entitásnyilvántartása vagy Zigbee2MQTT-adatbázisa; jelenlegi élő egyezése még ellenőrizendő. |
| Nyitott | Még nem igazolt adat vagy működés. |

Az élő állapotlekérdezések sikerültek. A teljes élő eszköz-/entitásnyilvántartás külön WebSocket-lekérdezése kapcsolódási hibával meghiúsult, ezért a modell- és integrációadatokat az alábbi korábbi helyi forrásokból egészítettük ki:

- `.storage/core.entity_registry`: utolsó módosítás 2026. június 30.
- `.storage/core.device_registry`: utolsó módosítás 2026. június 30.
- `.storage/core.area_registry`: utolsó módosítás 2025. december 4.
- `zigbee2mqtt/database.db`: utolsó módosítás 2026. június 30.

Az entitás megléte és értelmes állapota nem bizonyítja önmagában a fizikai működést vagy a gombok eseményeinek helyes továbbítását. Eszközvezérlés, MQTT-üzenetküldés, konfigurációmódosítás és újraindítás nem történt.

## 3. Eszközleltár

| Sorszám | Eszköz | Darab | Entitás / azonosító | Jellemzők és ellenőrzés |
|---|---|---:|---|---|
| IRO-01 | Mennyezeti Philips Hue spotok | 3 | `light.hue_color_spot_1`, `light.hue_color_spot_2`, `light.hue_color_spot_3` | Egy közös, forgatható spotokat tartalmazó lámpatest. Mindhárom élő entitás elérhető, a lekérdezéskor kikapcsolva. Színes és állítható színhőmérsékletű fény támogatott. |
| IRO-02 | Asztalvilágítás – LED-szalag | 1 | `light.tableled` | Tulajdonosi közlés szerint színes és külön fehér fény. Élő HA: elérhető, bekapcsolva; szín és színhőmérséklet támogatott. |
| IRO-03 | Polcvilágítás – dekor LED-szalag | 1 | `light.shellyrgbwbedroom` | A korábbi diktálásban pultvilágításként szerepelt; végleges megnevezés: polcvilágítás. Élő HA: elérhető, kikapcsolva; színvezérlés (`hs`), külön fehér/színhőmérséklet mód nem látszik. |
| IRO-04 | Asztali eszközök Tuya okoskonnektora / fogyasztásmérője | 1 | `sensor.smart_socket_2_power` | Élő HA: **Office Table Teljesítmény**, elérhető; 19:25-kor **44,5 W**. Tuya-kapcsolódás tulajdonosi közlés és korábbi helyi nyilvántartás alapján. Kapcsolás nincs betervezve. |
| IRO-05 | Fali be-/kikapcsoló mögötti okosvezérlő | 1 | `switch.officeswitch` | Tulajdonosi közlés szerint biztosan Tasmota fut rajta. Élő HA: elérhető, kikapcsolva. A hardver és a vezérelt fogyasztó még tisztázandó. |
| IRO-06 | Négygombos jelenetkapcsoló | 1 | `0x943469fffe7ce662` | Tulajdonosi közlés szerint Tuya/Zigbee, Zigbee2MQTT-n keresztül. Az elem- és feszültségszenzor élőben elérhető. Gombesemények és esetleges relé még nem teszteltek. |
| IRO-G01 | Iroda mennyezeti világításcsoport | — | `light.office_2` | Élő HA: Hue szobacsoport, neve `Office`, elérhető, kikapcsolva. Csak a három mennyezeti spotot tartalmazza. |

**Összesen: 8 fizikai okoseszköz, 6 eszközcsoportban, valamint 1 logikai világításcsoport.** A mennyezeti lámpatest nem külön okoseszköz; a három spot külön számít.

A **PowUnifi infrastruktúra-mérő külön eszköz**, nem része az irodai nyolc eszköznek. Tulajdonosi közlés szerint a UniFi rendszer, a Home Assistant gépe, az internetmodem és további hálózati eszközök közös tápellátását méri; a pontos fogyasztólista még bővíthető.

### Korábbi helyi nyilvántartásból előkerült típusok

Ezek az adatok támpontok; jelenlegi élő eszköznyilvántartással vagy fizikai címkével még megerősítendők.

| Eszköz | Korábbi típus / modell | Korábbi kapcsolódás |
|---|---|---|
| Három mennyezeti spot | Signify / Philips Hue color spot, **LCG002** | HA `hue` integráció, Hue Bridge **BSB002**. |
| Asztalvilágítás vezérlője | Gledopto **GL-C-008P**, Zigbee LED Controller RGB+CCT (pro) | Zigbee2MQTT Bridge → MQTT → HA. |
| Polcvilágítás vezérlője | Nyilvántartott gyártó: Tasmota; modellnév: `officeselftop` | HA `tasmota` integráció. A `shelly` kezdetű entitásnév önmagában nem igazolja a hardver típusát. |
| Irodai asztali okoskonnektor | Tuya **SP112**, eszköznév: **Office Table** | HA `tuya` integráció. A korábbi nyilvántartásban a három mérési entitás területe `office`. |
| Fali kapcsoló vezérlője | Tasmota, `Generic` | HA `tasmota` integráció; konkrét hardvertípus nem derül ki. |
| Négygombos jelenetkapcsoló | Tuya **TS0044**, Zigbee-gyártóazonosító: `_TZ3000_wkai4ga5` | Zigbee2MQTT Bridge → MQTT → HA. A korábbi Zigbee-adatbázis elemes végpontként tartja nyilván. |

A külön infrastruktúra-mérő korábbi helyi típusa **Sonoff Pow R2 / Tasmota**, MQTT-kapcsolódással. Ez a PowUnifi eszközre vonatkozik, nem az irodai Tuya konnektorra.

## 4. Élőben igazolt kapcsolatok és képességek

### Mennyezeti csoport

`light.office_2` tagjai az élő attribútumok szerint:

- `light.hue_color_spot_1` – megjelenített név: **Office celling 1**.
- `light.hue_color_spot_2` – megjelenített név: **Office celling 3**.
- `light.hue_color_spot_3` – megjelenített név: **Office celling 2**.

**Figyelem a későbbi hozzárendelésnél:** a 2-es és 3-as entitás számozása eltér a megjelenített név számozásától. A tényleges fizikai helyüket még külön azonosítani kell.

A csoport **nem tartalmazza** az asztal- és polcvilágítást. Az „iroda összes világítása” hangparancs célját ezért külön meg kell majd határozni.

| Világítás | Élőben jelzett színmódok | Színhőmérséklet |
|---|---|---|
| Mennyezeti spotok | `xy`, `color_temp` | 2000–6535 K |
| Asztalvilágítás | `xy`, `color_temp` | 2000–6329 K |
| Polcvilágítás | `hs` | Külön mód nincs kitéve az entitáson. |

### Asztali fogyasztásmérő

**Helyes eszköz: Office Table, Tuya okoskonnektor.** Az alábbi nyolc entitás a `smart_socket_2` kereséssel élőben előkerült; egyik sem `unavailable` vagy `unknown`. A mérési entitások mértékegységeit külön állapotlekérdezéssel is ellenőriztük. Az értékek a 19:25–19:26 közötti lekérdezések pillanatképei, nem egyidejű mérési sorozat.

| Entitás | Jelentés | Ellenőrzött állapot |
|---|---|---|
| `sensor.smart_socket_2_power` | Pillanatnyi teljesítmény | **44,5 W**, 19:25-kor |
| `sensor.smart_socket_2_voltage` | Hálózati feszültség | **239,0 V** |
| `sensor.smart_socket_2_current` | Áramerősség | **0,115 A**, 19:26-kor |
| `switch.smart_socket_2_socket_1` | Fő aljzat kapcsolója | `on`; nem használjuk kapcsolgatásra a tervezett hangvezérlésben. |
| `switch.smart_socket_2_usb_1` | USB-kimenet kapcsolója | `on`; a használata még nincs külön felmérve. |
| `switch.smart_socket_2_child_lock` | Gyerekzár | `off` |
| `select.smart_socket_2_power_on_behavior` | Bekapcsoláskori viselkedés | `power_on`; lehetséges beállítások külön nem ellenőrizve. |
| `select.smart_socket_2_indicator_light_mode` | Jelzőfény módja | `pos`; a kód pontos jelentése nincs külön ellenőrizve. |

Napi vagy összesített kWh-szenzor nem került elő ebben az entitáskeresésben. Nem feltételezzük, hogy a PowUnifi energiaszenzorai az irodai konnektorhoz tartoznak.

### Külön hálózati infrastruktúra-mérő – PowUnifi

**Nem az irodai asztal mérője.** A korábbi ellenőrzés adatait itt őrizzük meg a helyes eszközszereppel. A fogyasztók tulajdonosi közlés szerint: UniFi rendszer, Home Assistant gép, internetmodem, valamint további hálózati eszközök; a Philips-eszköz jelenléte és a teljes lista még pontosítandó.

Az alábbi entitások az első, 19:16–19:20 közötti élő lekérdezésben léteztek. Az értékek korábbi pillanatképek, nem a most helyesbített Office Table eszköz adatai.

| Entitás | Jelentés | Ellenőrzött állapot |
|---|---|---|
| `sensor.powunifi_energy_power` | Pillanatnyi teljesítmény | 40 W, 19:20-kor |
| `sensor.powunifi_energy_voltage` | Hálózati feszültség | 238 V |
| `sensor.powunifi_energy_current` | Áramerősség | 0,296 A |
| `sensor.powunifi_energy_today` | Mai energiafogyasztás | 0,720 kWh |
| `sensor.powunifi_energy_yesterday` | Tegnapi energiafogyasztás | 0,942 kWh |
| `sensor.powunifi_energy_total` | Összesített energiafogyasztás | 1770,862 kWh |
| `sensor.powunifi_energy_totalstarttime` | Összesítés kezdete | `2021-11-21T16:38:33` |
| `sensor.powunifi_status` | Kiegészítő diagnosztika | Létezik; jelentése/mértékegysége nincs ellenőrizve. |
| `sensor.powunifi_energy_apparentpower` | Látszólagos teljesítmény | **unavailable** |
| `sensor.powunifi_energy_reactivepower` | Meddő teljesítmény | **unavailable** |
| `sensor.powunifi_energy_factor` | Teljesítménytényező | **unavailable** |
| `switch.powunifi` | Az infrastruktúra-mérőhöz tartozó kapcsoló | Az első ellenőrzéskor bekapcsolva; nem irodai vezérlési cél. |

A három kiegészítő szenzor elérhetetlensége **a PowUnifi infrastruktúra-mérőhöz tartozik, nem az irodai Tuya konnektorhoz**. Okuk még nincs feltárva. Az első ellenőrzéskor a PowUnifi fő teljesítmény-, feszültség-, áram- és energiaszenzorai adatot adtak.

### Jelenetkapcsoló

| Entitás / azonosító | Jelentés | Ellenőrzött állapot |
|---|---|---|
| `0x943469fffe7ce662` | Zigbee eszközazonosító; nem HA-entitásazonosító | Tulajdonosi közlés és korábbi helyi Zigbee2MQTT-adat alapján azonosított. |
| `sensor.0x943469fffe7ce662_battery` | Elem töltöttsége | **100%**, élőben elérhető. |
| `sensor.0x943469fffe7ce662_voltage` | Elemfeszültség | **3000 mV**, élőben elérhető. |

Az azonosító alapján végzett élő entitáskeresés ezt a két szenzort találta. Külön gomb-/action-entitás nem került elő. Ez önmagában nem bizonyít hibát; a tényleges gombesemények útja, MQTT-témája és automatizálási hozzárendelése még nincs ellenőrizve. A szenzorok megléte nem igazolja a gombok működését.

## 5. Nyitott kérdések és következő felmérés

| Feladat | Állapot | Eredmény / következő adat |
|---|---|---|
| Aktuális élő eszköznyilvántartás, típusok és integrációk ellenőrzése | Nyitott | A külön WebSocket-kapcsolat nem sikerült; a régi helyi adatokat élőben vagy fizikai címkével meg kell erősíteni. |
| HA-területek ellenőrzése | Nyitott | A régi nyilvántartásban több irodai eszköznek nincs terület-hozzárendelése. A dokumentum magyar neve nem jelent HA-átnevezést. |
| Spotok fizikai helye és számozása | Nyitott | A 2-es és 3-as entitás megjelenített neve eltér az entitás számozásától. |
| Fali kapcsoló tényleges célja | Nyitott | Melyik világítást vagy fogyasztót kapcsolja; van-e további automatizálási szerepe? |
| Jelenetkapcsoló gombjai | Nyitott | Négy gomb; egyszeri, dupla és hosszú nyomás támogatása, MQTT-események, jelenetek és esetleges relé ellenőrzendők. |
| PowUnifi három unavailable szenzora – külön infrastruktúra-téma | Nyitott, az irodai konnektoron kívül | Megállapítandó, hogy a hardver nem támogatja őket, régi definíciók, vagy javítandó hibák. |
| Meglévő világítási automatizmusok | Nyitott | Az irodát érintő HA-/Node-RED-/HCL-/SceneMaster-logika és kézi felülbírálás feltérképezése a hangvezérlés előtt. |
| Jarvis hanginterfész | Nyitott | Mikrofon/hangeszköz, nyelv, ébresztés, válaszadás, feldolgozási mód és vezérlési határok későbbi egyeztetése. |

## 6. Jarvis-hangvezérlés – később kitöltendő

Ezek tervezési mezők és beszélgetési példák, nem már beállított parancsok.

| Lehetséges kérés | Cél vagy nyitott döntés | Állapot |
|---|---|---|
| „Kapcsold fel az iroda mennyezeti világítását.” | Jelölt cél: `light.office_2`; meglévő automatizmusokkal való együttműködés ellenőrizendő. | Nincs beállítva. |
| „Kapcsold fel az asztalvilágítást.” | Jelölt cél: `light.tableled`. | Nincs beállítva. |
| „Kapcsold fel a polcvilágítást.” | Jelölt cél: `light.shellyrgbwbedroom`. | Nincs beállítva. |
| „Kapcsold le az iroda összes világítását.” | A három világítási cél közös kezelése; a fali kapcsoló szerepe még tisztázandó. | Nincs beállítva. |
| „Mennyit fogyaszt most az asztal?” | Jelölt adatforrás: `sensor.smart_socket_2_power`, wattban. | Nincs beállítva. |

- Első kipróbálandó hangparancs: **később kiválasztandó**.
- Mikrofon / hanginterfész: **később megadandó**.
- Jarvis és AI szerepe: **később pontosítandó**.
- Kényelmi fényerők, színek és jelenetek: **később megadandók**.
- A fogyasztásmérő kapcsolása: **nem cél**.

Kapcsolódó meglévő előkészítő dokumentum: [Jarvis Phase 0–1 terv](JARVIS_PHASE_0_1_TERV.md). A jelen eszközlista a Home Assistant munkamappában marad; másik projektbe nem történt másolás vagy migráció.

## 7. Frissítési napló

| Dátum | Módosítás | Forrás |
|---|---|---|
| 2026-10-12 | Irodai diktált leltár és entitás-hozzárendelések rögzítése; csak olvasási élő ellenőrzés; korábbi helyi típusadatok és nyitott pontok feljegyzése. | Tulajdonosi közlés + élő HA + korábbi helyi nyilvántartás. |
| 2026-10-12, 19:25–19:26 | Helyesbítés: az irodai konnektor `sensor.smart_socket_2_power` / Office Table, Tuya. Nyolc kapcsolódó entitás élő ellenőrzése. A PowUnifi mérő átsorolása külön hálózati infrastruktúra-eszközzé; a téves asztali fogyasztási adatok és Jarvis-célhivatkozás javítása. | Tulajdonosi pontosítás + élő HA; SP112 modell és Tuya-platform korábbi helyi nyilvántartásból. |

### Következő beszélgetés jegyzetei

| Dátum | Eszköz / téma | Új adat vagy döntés | Forrás és ellenőrzési állapot |
|---|---|---|---|
| — | — | — | — |

Folytatáskor először ezt a fájlt olvassuk el. Az új tényeket a megfelelő szakaszba vezetjük át, és a változást a naplóban dátummal rögzítjük. Állapotértékek frissítésekor új lekérdezési időpontot írunk; a korábbi pillanatképet nem kezeljük aktuális adatként.

## 8. Ellenőrzési módszer

Az élő vizsgálat a konfigurált, csak olvasási HA-kapcsolaton végzett állapot- és entitáskereséseket használta. Az eszközkapcsolatok kiegészítő lekérdezésének alapja a [Home Assistant hivatalos WebSocket API-leírása](https://developers.home-assistant.io/docs/api/websocket/); ez a helyi közvetlen kapcsolat most nem sikerült. A dokumentáció módszertani hivatkozás, az irodai eszközadatok forrása az élő HA és a külön megjelölt helyi nyilvántartás.
