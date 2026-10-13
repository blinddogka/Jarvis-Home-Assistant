# Jarvis – irodai fogyasztás, 0.2.0

> Repóbeli dokumentációs export, 2026-10-13. Az alábbi dátumozott státuszok történeti megállapítások; most nem történt új élő ellenőrzés. E mappában csak ez a leírás szerepel. A nyers build-kód, naplók, mentések és függőségek helyben maradnak. A végleges integráció a `../../custom_components/office_lighting/`, a konfiguráció a `../../config/`, az önálló offline teszt a `../../run_tests.py` alatt található; futtatás a repó gyökeréből a fő README szerint.


**Privát GitHub-forrás:** [Jarvis Home Assistant](https://github.com/blinddogka/Jarvis-Home-Assistant). A különálló checkout helye: a repó gyökere. Az integráció nyolc fájlja byteazonos a telepített forrással; a 38 teszt önálló környezetben, mesterséges adatokkal fut. A valódi naplók és mentések helyben maradtak. Kezdő commit: `baa7f3835cff0a913219b8c02ba0dc7f1662204e`; [GitHub CI sikeres](https://github.com/blinddogka/Jarvis-Home-Assistant/actions/runs/38449932424). A meglévő Claude GitHub App All repositories jogosultságát ellenőriztük, így az új repót is lefedi; külön Claude-klónozási próba nem történt.

**Állapot: 2026-10-13-án telepítve, 0.2.0 aktív; a három funkcionális kérdés ellenőrzött. A tulajdonosi ATOM-hangátvétel még hátravan.**

Az Office Table Tuya SP112 konnektor pillanatnyi teljesítménye, fogyasztása és két időszak összehasonlítása kerül a meglévő AiLICE Iroda profilba. API ID: `office_lighting`; agent: `conversation.openai_conversation_2`. A hatókör a konnektor fogyasztói, nem az egész helyiség.

## Bizonyított kiindulás

A helyi `audit.json` 2026-10-13 01:59 budapesti időben készült, csak olvasási API-hívásokkal. Core 2026.10.1 RUNNING, HA-időzóna Europe/Vienna; backend-időzóna Europe/Budapest. Teljesítmény órás statisztika 2023-03-30 14:00-tól, energia órás statisztika 2025-11-15 19:00-tól. Előbbi 19, utóbbi 4 ismert órás statisztikai kiesést tartalmaz. A nyers history megőrzési ablaka külön fogalom; a program csak az utolsó kilenc nap nyers határadatait próbálja használni, a régebbi határokat becsli.

Igazolt fizikai forrás: Tuya eszköz `a0ee36c41c9a7bf0ef74f167d28439c2`, config entry `4c98e597f95bdb19f687ddd323107f95`. A két rögzített szenzor ugyanide tartozik. A SmartThings Office Table másik registry-bejegyzés, nincs összevonva. A PowUnifi nem forrás.

A Tuya `add_ele` növekményes adat; helyi összesítése nullázódhat. A Recorder `sum` nullázódáson át halmoz. A régi energiaadatok minőségét ellenőrizni kell; a kWh-jelentés tipikusan félórás, a mai kérés friss becslést kap.

## Működés és korlátok

- `office_energy_status`: friss W és `availability_message`, hiteles idő, források és adathorizont. Paraméter nélküli. A wattérték numerikus, W egységű, a Tuya eszköz online, MQTT kapcsolat aktív, `last_reported` legfeljebb négyórás. `last_changed` nem frissességi mérce.
- `office_energy_query`: `{"period":{"key":"today"}}`; kulcsok: today, yesterday, day_before_yesterday, this_week, last_week, this_month, last_month, this_year, last_year, last_7_days, last_30_days. Konkrét nap: `{"period":{"date":{"month":10,"day":5}}}` (év opcionális); tartomány: `{"period":{"from":{"year":2026,"month":10,"day":1},"to":{"year":2026,"month":10,"day":5}}}`.
- `office_energy_compare`: `{"a":{"key":"today"},"b":{"key":"yesterday"},"mode":"full_periods"}`. `same_elapsed` csak today–yesterday és this_month–last_month párhoz. A rövidebb hónap vége felső korlát. DST-nél kétértelmű/nem létező helyi időre pontosítás kell.
- Jelenlegi, gördülő és régi/nem megfelelő minőségű időszak: wattból `historical_estimate`. Lezárt, órára illeszkedő időszak 2026-04-01-től: Recorder energia, ha a teljes érintett helyi napok és előző összegek rendelkezésre állnak, és napi eltérésük legfeljebb max(0,03 kWh; wattos becslés 15%-a). Ez szűrő, nem metrológiai hitelesítés.
- Becslésnél lezárt órás átlag + megőrzött nyers határadat bal oldali integrálja; régi tört óra arányosítását jelöli. Nincs átfedő dupla számítás. `unknown` és `unavailable` ismert lyuk, nem nulla. Kerekítés a hangszövegnél: W egy, kWh két tizedes.
- Külön státusz: complete, partial, no_data, unavailable, invalid_request, needs_clarification, backend_error, timeout, busy. Kért határok, lefedett szakaszok, hiányok, módszer és időzóna szerepelnek a JSON-ban. `complete` a rendelkezésre álló adatok lefedettségét jelzi; nem igazol folyamatos fizikai mérést. Az órás átlag elrejthet megőrzésen túli vagy bucketen belüli kiesést; ezt a becslés nem képes visszaállítani.
- Összevetésnél ha az egyik módszer becslés, mindkettő ugyanazzal a becslési módszerrel számolódik. Hiányos eredményből nincs rangsor vagy százalék. Nulla viszonyításnál nincs osztás. Eltérő időhossz elhangzik.
- Az aktuális HA-chatlog alapján a támogatott fogyasztási, dátumfolytató és vegyes kérdés nem kap apply-eszközt. Eszközszintű recheck és közös request guard is tiltja a kapcsolást, ha energiaeszköz már futott. Hiányzó chatlog esetén nincs apply. Ez Core 2026.10.1 belső contextvar-illesztés; Core-változás előtt kompatibilitásellenőrzés szükséges. A nyelvi guard a támogatott magyar mondatokat vizsgálja; nem állít univerzális természetesnyelv-bizonyítást.
- Az eredeti `executor.py` és `policy.py` byteazonos; változatlan célok, jelenetek, ellenőrzések és műveleti engedélylista. A kezdeti ATOM device/area/platform ellenőrzés minden eszköznél megmarad.
- Recorder-hívások annak saját executorában, éves darabolással, 15 s teljes határidővel, legfeljebb 64 darab 60 s-os cache-bejegyzéssel. Lejárt, még futó DB-feladat mellett új kérés busy; nincs korlátlan újrapróba vagy adatbázisírás.
- Nincs új helper, tarifa, költségszámítás, Recorder-import, InfluxDB-függés, Node-RED/Alexa-ág vagy exposure-változás.

## Ellenőrzések

**38 offline teszt sikeres** a végső futásban; ebből 10 az eredeti világítási viselkedés regressziója. Valódi `probatio` validáció és OpenAPI-sémafordítás, a Core 2026.10.1 hivatalos színkonverziója; a HA I/O szimulált. A tesztfüggőségek és a színreferencia a változatlan szomszédos `iroda-voice-build/` mappából származnak. A csomagot ebből a workspace-ből kell tesztelni, nem önmagában másik gépre másolva. A `run_tests.py` géppel olvasható jelentést ír a `test-results.json` fájlba.

Próbák: valamennyi időszak, inkluzív tartomány, szökőnap, 23/25 órás nap, DST-pontosítás, rövidebb hónap, számlálóreset, befagyás, hiányzó előző összeg, hiány és valódi nulla, nyers/stat. átfedés kizárása, timeout/backendhiba különbsége, időkorlát után busy, paraméterinjekció, forráshamisítás, hiányzó chatlog, vegyes kérdés és request guard, világítási mondatok megőrzése.

A helyi, nem feltöltött mérési mintákon az adaptert a Recorder független határértékeivel is ellenőriztük. Ez az adott adatsor ellenőrzése, nem fizikai mérőhitelesítés vagy az élő integráció betöltésének bizonyítéka. A repó tesztjei mesterséges adatokat használnak.

Futtatás a bundled Python executable-lel: `-m unittest discover -s docs/iroda-energy-build -p "test_*.py" -v`. A régi attrs-függőségek olvasását a sandbox akadályozhatja; az engedélyezett offline futás sikeres volt. A `build_release.py` helyileg újragenerálja az instrukciót, hash-jegyzéket és statikus Python/JSON-validációt.

Hivatalos API-felületek a telepített verzióhoz: [Recorder statistics](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/recorder/statistics.py), [Recorder history](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/recorder/history/__init__.py), [chatlog](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/conversation/chat_log.py), [LLM API](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/helpers/llm.py), [Tuya delta accumulation](https://github.com/home-assistant-libs/tuya-device-handlers/blob/v0.0.31/src/tuya_device_handlers/device_wrapper/sensor.py).

## Pontos élő diff és jóváhagyandó sorrend

Az `install.ps1` kapcsoló nélkül csak olvasó preview. A release hash-jeit, Core-verziót, a régi négy komponensfájlt és az új célok hiányát ellenőrzi. Az `-Apply` nem indít service-t, restartot vagy agentmódosítást. A teljes release és a hat cél hash-e a `release.json` fájlban szerepel.

1. Friss csak olvasó preflight; a jelenlegi AiLICE Iroda prompt egyezzen a `previous-instructions.txt` fájllal, kizárólag `office_lighting` API legyen engedett. Pipeline/select/global preferred aktuális állapotát, lámpákat, értesítéseket és Repairs-t rögzíteni. Eltérésnél új diff szükséges.
2. **Jóváhagyás után** a két lecserélt, titokmentes fájl visszaállítható helyi mentése és `install.ps1 -Apply`. `/config/custom_components/office_lighting/` alatt módosul `__init__.py`, `manifest.json`; új `periods.py`, `energy_math.py`, `energy.py`, `energy_guard.py`. Mind a hat írás SHA-256 ellenőrzött. `executor.py`, `policy.py` és `packages/office_lighting.yaml` nem íródik.
3. Jóváhagyott `homeassistant.check_config` és eredmény/log/értesítés ellenőrzése. Sikertelen vagy bizonytalan konfigurációellenőrzés esetén nincs restart.
4. Jóváhagyott, egyszeri `homeassistant.restart`. Rövid teljes HA-, automatizálási- és hangvezérlési kiesés várható; új kód restart előtt nincs aktívnak minősítve. Időtúllépés után nincs ismételt restart; csak olvasó visszatérésellenőrzés. OS-reboot nem része.
5. RUNNING, új komponens 0.2.0 betöltése, hat célhash, API-regisztráció, hibalog, értesítések, Repairs, restartigény ellenőrzése. Az API-név „AiLICE Iroda – világítás és fogyasztás”; ID változatlan.
6. Az AiLICE Iroda conversation albejegyzés (`01M4RSFY0FCFMFRCC777PEE558`, fő entry `01KC77WD6RXS769WWRMDBP7VXK`) promptjának célzott cseréje `instructions.txt` tartalomra a HA saját konfigurációs felületén. API-választás, modell és egyéb beállítás megőrzése; integrációfrissítés lehetséges. Nem szerkesztünk `.storage`-ot, kulcsot nem olvasunk/másolunk. Visszaolvasással ellenőrizni a teljes promptot és API-kötést.
7. Jóváhagyott három `conversation.process` funkcionális kérés, magyar nyelvvel, agent `conversation.openai_conversation_2`, device `564ea985ed3e46a3c36228492d08afa9`: **„Mennyit fogyaszt most az iroda?” → „Mennyit fogyasztott tegnap az iroda?” → „Ma többet fogyasztott az iroda, mint tegnap?”**. Ellenőrizni az eszközlistát/eszközhívásokat és eredményeket; nincs lighting apply. A lámpák/konnektor állapotát előtte-utána csak olvasni; külső automatizmus eltérő kontextusát nem tulajdonítani automatikusan a kérdésnek. Az API/Conversation-próba használhatja a meglévő OpenAI szolgáltatást és annak kvótáját.
8. Felhasználói ATOM-hangpróba: most, ma, tegnap, „És tegnap?”, hónap, összevetés, régi/hiányos dátum. Felismert szöveg, eszköz, válasz, TTS/run-end és késleltetés naplózása. Külön fizikai világítási regresszió csak további, megnevezett kapcsolási jóváhagyással.

Az élő hat fájlírást, konfigurációellenőrzést, egy Core-restartot, agentmódosítást és a három fogyasztási próbát a felhasználó a jelen beszélgetésben kifejezetten jóváhagyta; a végrehajtás jegyzőkönyve alább szerepel. Az automatikus ellenőrzés a tesztadatok OpenAIhoz küldését először elutasította. Zoltán ezt követően külön engedélyezte a kérdések, watt/kWh-értékek, időhatárok, lefedettségi metaadatok és szenzorazonosítók küldését a meglévő szolgáltatásnak; csak ezután indultak a próbák.

## Élő telepítési jegyzőkönyv – 2026-10-13, 19:28–19:45 Budapest

- A változatlan régi agentpromptot sorvég-normalizálással ellenőriztük; kizárólag office_lighting API és ajánlott modellbeállítás. A preflight eltérése csak CRLF/LF volt, üzleti szövegváltozás nem történt.
- Hat célfájl telepítve, mindegyik hash egyezik a release-szel. A két régi fájl visszaállítható helyi mentése: `backups/20261013-192828-096/`. Executor, policy és package változatlan.
- `homeassistant.check_config` lefutott; a visszaellenőrzésben nincs új konfigurációs hibajelzés vagy értesítés. Egy jóváhagyott Core-restart történt. A hívás a leállás alatt időtúllépett, nem ismételtük. Az indulási marker 2026-10-12 21:27:45-ről 2026-10-13 19:31:11-re változott.
- Core 2026.10.1 RUNNING, a runtime diagnosztika office_lighting **0.2.0** verziót mutat; az új API-név regisztrált. Minden komponenshash visszaellenőrzött.
- AiLICE Iroda promptja a HA hivatalos subentry reconfiguration flow-jával frissült; `.storage` írás nem történt. A teljes végső prompt visszaolvasva egyezik; API ID változatlan, modell **gpt-4o-mini**, ajánlott beállítások. Az összehasonlító első válasz hiányos volt, ezért a prompt ugyanennek az engedélyezett működésnek a javításaként szigorodott: compare-eszköz kötelező, a backend válasz szó szerint visszamondandó. Ehhez nem kellett további Core-restart.
- A pillanatnyi és tegnapi fogyasztási kérdés, valamint a korrigált compare-eszközös összehasonlítás ellenőrzött. A válasz a backend szövegével egyezett, a becslést és eltérő időhosszt is kimondta. A konkrét mért értékek és futási naplók helyben maradnak.
- A három elfogadott próba 2,4–4,0 másodperc alatt válaszolt. A hibás köztes összehasonlítások naplója megmaradt; a végső siker összesítése `functional-verification.json`. A végső összehasonlítás szövege már megfelelő volt; a teszt egy, a backend sablonjában nem szereplő célfőnevet is megkövetelő túl szigorú feltételét helyileg javítottuk, új providerhívás nélkül.
- Nulla office_lighting_apply a fogyasztási próbákban. Az öt lámpa és a két Tuya kapcsoló állapota/attribútumai a kiindulással egyeznek. Pipeline-k, globális preferred és ATOM-választók változatlanok.
- Végellenőrzés: 0 rendszerértesítés, 0 aktív Repairs; a korábbi 8 mellőzött Repairs változatlan. A Core-felületek nem jeleznek további szükséges restartot, a komponens aktív. OS-reboot nem történt. A közvetlen Supervisor/Core/OS info endpointok ezen a csatornán nem olvashatók, ezért teljes Supervisor-egészséget vagy OS-szintű rebootigény-mentességet nem állítunk.

Bizonyítékok: `deployment-summary.json`, `installation-verification.json`, `agent-verification.json`, `before-restart.json`, `final-verification.json`, `functional-tests-initial.json`, `functional-comparison-verified.json`, `functional-verification.json`.

**Hátralévő:** tulajdonosi ATOM-próba a meglévő ébresztés után: „Mennyit fogyaszt most az iroda?”, „Mennyit fogyasztott tegnap?”, „Ma többet fogyasztott, mint tegnap?”, majd „És tegnap?” folytatás. API-próba nem bizonyít tényleges ATOM-felismerést, TTS-hangszórót vagy felhasználói átvételt. Új fizikai világítási kapcsolási teszt nem történt.

## Visszaállítás

Külön jóváhagyással: a mentett `__init__.py` és `manifest.json` célzott visszamásolása, a korábbi prompt visszaállítása, konfigurációellenőrzés és egy Core-restart, utána RUNNING és régi API/agent ellenőrzése. Az új, többé nem importált modulok maradhatnak a lemezen. A régi végrehajtó/policy/package eleve változatlan. Nem törlünk helper-, Recorder- vagy beszélgetési adatot, és nem állítunk vissza automatikusan fizikai fényállapotot.

**Átvétel:** az új fájlok létezése vagy az offline teszt nem elég. Telepítésellenőrzés, engedélyezett funkcionális próbák és a tulajdonos valódi ATOM-hangpróbája után minősíthető aktívnak és átvettnek.
