# Jarvis Home Assistant

Privát Home Assistant projekt: magyar irodai hangvezérlés, rögzített világítási jelenetek és az Office Table Tuya SP112 konnektor fogyasztása. Integráció: `office_lighting`, verzió: **0.2.0**, ellenőrzött Core: **2026.10.1**.

Az integráció forrásfájljai megegyeznek a helyi telepítés kódjával. A tesztcsomag önálló, mesterséges adatokat és szimulált Home Assistant I/O-t használ. Valódi mérési, beszélgetési és telepítési naplók, mentések és hitelesítő adatok nem szerepelnek a repóban. A fogyasztási bővítés fizikai ATOM mikrofon/hangszóró átvételi próbája a legutóbbi dokumentált állapotban külön, függő feladat; a világítási pilot korábbi hangpróbája átvett.

## Tesztek

Python 3.12 alatt, a repó gyökerében:

```sh
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements-test.txt
python run_tests.py
```

38 offline teszt, köztük 10 világítási regresszió. Lefedés: szigorú bemeneti sémák, forráseszköz-ellenőrzés, jeleneteltérés, egyszeri végrehajtás, időtúllépés, magyar kérdésirányítás, kapcsolás tiltása fogyasztási kérdésnél, DST, naptári/gördülő időszakok, hiányos adatok, Recorder-számláló nullázása, cache és összehasonlítás. A tesztek nem csatlakoznak Home Assistanthoz vagy OpenAIhoz. Push és pull request automatikusan indítja a GitHub Actions tesztet.

## Működés

- Világítás: Fókusz, Pihenőfény, Esti hangulat, kikapcsolás; öt rögzített lámpa, ellenőrzött eredmény. Tetszőleges entity/service nincs kitéve az LLM-nek.
- `office_energy_status`: pillanatnyi W, frissesség és elérhetőség.
- `office_energy_query`: nap, hét, hónap, év, gördülő 7/30 nap, konkrét dátum vagy befoglaló dátumtartomány.
- `office_energy_compare`: két teljes időszak vagy támogatott pároknál azonos eltelt idő; eltérő időhossz és becslés a válaszban megjelenik.
- A folyamatban lévő és nem megfelelő minőségű időszakok wattadatból becslést kapnak. Lezárt időszaknál 2026-04-01-től Recorder-kWh használható, ha a napi lefedettség teljes, és a wattbecsléshez mért eltérés legfeljebb max(0,03 kWh; 15%). Ez minőségszűrő, nem mérési hitelesítés.
- Hiányzó adat nem nulla. Hiányos eredményből nincs rangsor/százalék; nulla alapnál nincs osztás. Eltérő módszereknél mindkét időszak egységes wattbecslést kap.
- Recorder-olvasás annak executorában, 15 másodperces határidővel, éves darabolással és korlátozott cache-sel. Nincs adatbázisírás vagy végtelen újrapróba.
- Időzóna: Europe/Budapest. A magyar nyelvi guard a tesztelt mondatokat kezeli; Core chat-log belső illesztése miatt verzióváltás előtt kompatibilitási ellenőrzés kell.

## Konfiguráció és telepítés

Ez telepítéshez kötött integráció. A `policy.py` ATOM device/area és öt lámpa azonosítóját, az `energy.py` Tuya device/config-entry/unique-ID kötését ellenőrizni kell a célrendszer registryjében. A konnektor fogyasztása nem az egész helyiség fogyasztása. A három jelenetnek a `tests/scene_contract.py` szerinti pontos állapotokat kell tartalmaznia.

1. Jóváhagyott telepítés előtt olvasó ellenőrzés, célzott diff és a meglévő komponens/prompt helyi mentése.
2. A `custom_components/office_lighting/` mappa a HA `/config/custom_components/office_lighting/` alá kerül. A `source-hashes.json` ellenőrzőösszegeket tartalmaz.
3. A `config/office_lighting.yaml` package engedélyezi az integrációt; a meglévő package konfigurációval össze kell egyeztetni. A jeleneteket a csomag nem hozza létre automatikusan.
4. Külön megnevezett, jóváhagyott konfigurációellenőrzés és Core-restart után ellenőrizni kell a RUNNING állapotot, a betöltött 0.2.0 verziót, hibákat és restartigényt.
5. Az irodai OpenAI conversation profilhoz kizárólag az `office_lighting` API és a `config/instructions.txt` prompt tartozik. Módosítás a HA hivatalos konfigurációs felületén; `.storage` írás nélkül. A meglévő modellbeállítást meg kell őrizni.
6. Jóváhagyott API-próbák után a felhasználó az ATOM eszközön is teszteli a felismerést és a felolvasást. A meglévő OpenAI szolgáltatásnak küldött fogyasztási adatokhoz szükséges engedélyt külön ellenőrizni kell.

Visszaállítás: külön jóváhagyással a mentett komponens és prompt visszaállítása, konfigurációellenőrzés/restart, majd aktív verzió ellenőrzése. Nincs automatikus fizikai világítás-visszaállítás.

## Dokumentáció és kapcsolódó saját források

A `docs/` a HomeAssistant munkamappa kiválasztott dokumentációját őrzi: irodai jelenetek, hangvezérlés, fogyasztáslekérdezés, Jarvis Phase 0–1 és HCL/SceneMaster. A dokumentumok dátumozott történeti állításai nem jelentenek friss élő ellenőrzést.

- [Irodai jelenetek](docs/IRODA_JELENETEK_TERV.md), [hangvezérlés](docs/IRODA_HANGVEZERLES_TERV.md), [fogyasztáslekérdezés](docs/IRODA_FOGYASZTAS_HANGVEZERLES_TERV.md).
- [Világítási pilot áttekintése](docs/iroda-voice-build/README.md), [fogyasztási bővítés áttekintése](docs/iroda-energy-build/README.md). A világítási hangpróba 2026-10-12-én átvett; a fogyasztási ATOM-hangpróba a legutóbbi dokumentált állapotban még függő.
- [HCL flow](docs/hcl-lighting-engine-flow.md), [helperek](docs/hcl-phase-helpers.md), [használati útmutató](docs/hcl-hasznalati-utasitas.html), [vizualizáció](docs/hcl-vizualizacio.html). A HTML-fájlok helyben, böngészőben nyithatók meg.
- [SceneMaster](docs/scenemaster-engine-flow.md), [konyhai helperek](docs/sm-kitchen-helpers.md). Teljes SceneMaster flow-export nincs ebben a csomagban.
- [Jarvis Phase 0–1 terv](docs/JARVIS_PHASE_0_1_TERV.md), [forrásbesorolás](docs/JARVIS_FORRAS_BESOROLAS.csv), [leltározó eszköz](tools/jarvis-phase1/README.md). A telepítő és a Run-Inventory wrapper a dokumentált helyi JARVIS_AIOS-környezetre készült; nem általános repóbeli indító. A gyűjtő offline tesztjei: `cd tools/jarvis-phase1`, `npm install --ignore-scripts --no-package-lock`, `npm test`.

A HCL motor legfrissebb, a tulajdonos által megerősített helyi forrása: [hcl-engine-v1.1.4.js](node-red/hcl-engine-v1.1.4.js). A `node-red/` mappában csak a legfrissebb HCL-verziót tartjuk; későbbi frissítéskor az új forrás kerül ide, a korábbi fájl a Git-előzményben marad meg. A fájl feltöltése nem Node-RED deploy, az élő motor egyezését most nem ellenőriztük.

Hue jelenetkönyvtár: [node-red/hue-scenes](node-red/hue-scenes/README.md). 149 jelenet Node-RED function node-ként és JSON-ként, ebből 85 a saját Hue Bridge-ről kiolvasva. A generáló szkriptek és a Bridge API-kulcsa csak helyben vannak.

A nyers auditok, mérési és beszélgetési naplók, telepítési snapshotok, mentések, titokfájlok, függőségek és más kapcsolódó termékprojektek kimaradnak. Az eredeti helyi dokumentumok megmaradnak; az export a kihagyott helyi bizonyítékokra szöveges hivatkozást tartalmaz.

## Claude hozzáférése

A repó privát. A meglévő, anthropics által fejlesztett Claude GitHub App 2026-10-13-án ellenőrzött beállítása: **All repositories**, a jelenlegi és jövőbeli repókra is. Így a `blinddogka/Jarvis-Home-Assistant` repó is a meglévő engedélyezés hatókörébe kerül. Új jogosultságot nem kellett hozzáadni. Ez GitHub-oldali hozzáférés-ellenőrzés; külön Claude-munkamenetből történő klónozás nem történt.

## Harmadik fél forrása

A `tests/reference/util_color.py` a Home Assistant Core 2026.10.1 színkonverziója, Apache-2.0 licenccel; lásd `tests/reference/NOTICE.md` és `tests/reference/LICENSE`. Csak az offline regresszió használja; futáskor a telepített HA saját színmodulja kerül betöltésre.
