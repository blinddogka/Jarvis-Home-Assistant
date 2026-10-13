# Irodai hangvezérlés – áttekinthető telepítési csomag

> Repóbeli dokumentációs export, 2026-10-13. Az alábbi dátumozott státuszok történeti megállapítások; most nem történt új élő ellenőrzés. E mappában csak ez a leírás szerepel. A nyers build-kód, naplók, mentések és függőségek helyben maradnak. A végleges integráció a `../../custom_components/office_lighting/`, a konfiguráció a `../../config/`, az önálló offline teszt a `../../run_tests.py` alatt található; futtatás a repó gyökeréből a fő README szerint.


2026. október 12., Europe/Budapest. **Telepítve; a kipróbált hangvezérlés felhasználói átvétele sikeres.** Zoltán maga próbálta ki a leírt és módosított megfogalmazású mondatokat. A megőrzött valódi hangnapló kilenc igazolt lámpaműveletet és egy helyes elutasítást támaszt alá. A teljes formális tesztmátrix és a későbbi polcos LED-állapotváltozás korlátait alább rögzítjük.

## Felhasználói hangátvétel

A valódi irodai pipeline 21:50–21:59 közötti tíz megőrzött futása csak olvasással ellenőrizve: 3 Fókusz, 2 Pihenőfény, 3 Esti hangulat és 1 teljes lekapcsolás, mind `applied` / `verified: true`, mind az öt lámpa strukturált ellenőrzési eredményével. A részleges spotkéréshez helyes elutasítás és irodai eszközhívás hiánya látszik. Minden futás TTS és run-end eseménnyel zárult, pipeline-hiba nélkül. Zoltán szerint a fizikai fények és a hangválaszok is helyesek a leírt és eltérően megfogalmazott próbákban.

A 21:59-es Esti hangulatban a polcos LED on, 76-os fényerő, magenta és Solid effektus mellett igazoltan megfelelt. A későbbi 22:00:00-kor viszont külön hitelesített HA-kontextussal off állapotra változott. A pontos másik vezérlő nincs azonosítva; ez a későbbi eltérés nem a sikeres hangparancs hibás végrehajtása. Az együttműködés/tartós jelenetmegőrzés ezzel a vezérléssel további megfigyelési kérdés. E felmérésben nem történt élő módosítás.

A kipróbált mindennapi működés sikeres. A tagadás, ismeretlen forrás, already_matches/eltérítés és minden mód három egymást követő ismétlése, valamint a külön időmérés nem teljesen tételesen jegyzőkönyvezett. A felhasználói beszámolóból nem következtetünk ki nem rögzített konkrét tesztadatot. A korábbi telepítési állapot leírása alább történeti jegyzőkönyv; a jelen szakasz a frissebb átvételi eredmény.

Bizonyíték: valós hangfutások/eszközeredmények (helyi, nem feltöltött forrás: `voice-observation.json`), felhasználói átvétel (helyi, nem feltöltött forrás: `user-acceptance.json`), friss csak olvasó állapot (helyi, nem feltöltött forrás: `after-user-tests.json`). Az asszisztens nem indított új próba- vagy kapcsolási hívást.

## Végrehajtott telepítés

21:27–21:35 között, Europe/Budapest: az öt új fájl az élő config-megosztásra került, SHA-256 egyezésük igazolt; `homeassistant.check_config` hibajelzés nélkül lefutott. A jóváhagyott Core-újraindítási hívás a leállás alatt időtúllépett, ezért nem ismételtük meg. A `.ha_run.lock` indulási időbélyege 17:59:07-ről 21:27:45-re változott. A Core ezután 2026.10.1 RUNNING, az `office_lighting` API regisztrált; a telepített saját integráció verziója 0.1.0. További újraindítási jelzés nincs; OS-reboot nem történt.

Létrejött az AiLICE Iroda OpenAI agent: `conversation.openai_conversation_2`, albejegyzés `01M4RSFY0FCFMFRCC777PEE558`. A felületen visszaolvasott utasítás a csomag irodai szabályait tartalmazza; az Assist nincs kijelölve, kizárólag az irodai API engedett; ajánlott modellbeállítások, `gpt-4o-mini`. Az új agent a meglévő ChatGPT integráció alatt készült. A nevet és a hangprofilt a dokumentált HA WebSocket API-val véglegesítettük.

Az új pipeline `01m4rskdfxsgbjfwrhdx1zztkd`, név AiLICE Iroda, magyar nyelv, Cloud STT/TTS `hu-HU`, `NoemiNeural`, `prefer_local_intents: false`. Az ATOM mindkét selectje AiLICE Iroda állapotú, mentésenként külön visszaellenőrizve. Az eredeti két pipeline, a globális preferred és az Assist-kitettség pontosan a korábbival egyezik.

Mind az öt lámpa elérhető; be/ki, fényerő, színmód, szín, színhő és effektus állapotuk a telepítés előtti értékkel egyezik. A három jelenetkonfiguráció és az eredeti config/jelenetfájlok változatlanok. 0 rendszerértesítés és 0 aktív Repairs-jelzés; a 8 mellőzött Repairs-bejegyzés változatlan. A korábbi http-login értesítés már a telepítés előtti friss snapshotban sem volt jelen; az asszisztens nem törölt értesítést.

Az API regisztrációja és a helyes agent/API/pipeline beállítás igazolt, de valódi OpenAI eszközhívás, elutasítási próba, lámpakapcsolás vagy ATOM-hangpróba még nem történt. Az állapotfelmérés globálisan sok unavailable/unknown entitást jelez; ezekhez nincs teljes telepítés előtti összehasonlítás, így a jelentés nem állít teljes háztartási rendszerhibamentességet. Az öt irodai cél rendben elérhető.

Bizonyíték: telepítésellenőrzés (helyi, nem feltöltött forrás: `installation-verification.json`), előtte (helyi, nem feltöltött forrás: `before-install.json`), utána (helyi, nem feltöltött forrás: `after-install.json`), pipeline (helyi, nem feltöltött forrás: `installed-profile.json`), képernyőkép (helyi, nem feltöltött forrás: `installed-profile.png`). Az alábbi tervezett műveletek 1–4. pontja teljesült; a próbák külön jóváhagyásra várnak.

## Miért a B út?

Az élő Core 2026.10.1 RUNNING. Az `AiLICE assistant` profil (`01kc78e7c3516chem2y2151wmh`) a `conversation.openai_conversation` agentet használja, és `prefer_local_intents: true`. Magyar Cloud STT/TTS: `hu-HU`, hang: `NoemiNeural`. Az OpenAI Conversation modellje `gpt-4o-mini`, ajánlott beállításokkal, `[assist]` API-val és az alapértelmezett háromsoros utasítással. A jelenlegi agentet megtartjuk.

451 entitás van közösen kitéve a `conversation` asszisztensnek. Köztük `light.hue_color_spot_1/2/3`, `light.office_2`, `light.shellyrgbwbedroom`, `light.office_self_5`, `switch.officeswitch`, számos `scene.office_*` és más helyiségek vezérlői. Két megosztott script: `script.notify_pinter_cartridge_almost_empty`, `script.new_script`. A teljes név szerinti lista az `audit.json` fájlban van. A natív Assist API általános kapcsolási/jelenet-intentjei megkerülnék az új végrehajtót. A közös kitettség szűkítése a Home Assistant Cloud profilra, az általános AiLICE agentre és a meglévő Assist MCP Serverre is hatna. Ezért külön irodai API és külön profil készül, közös exposure-módosítás nélkül.

Az ATOM hiteles device ID-ja `564ea985ed3e46a3c36228492d08afa9`, area: `office` / Office. A pipeline-eszközlista is ehhez rendeli a fő választót. Az API a device/area/platform/context kötést minden hívásnál ellenőrzi. Ismeretlen vagy másik eszközről ez a pilot egyáltalán nem ad eszközt, akkor sem, ha a modell irodaazonosítót mond be. A valós ATOM-kérés device ID-jának továbbadása hangpróbával még igazolandó.

## Végrehajtó

Két nyilvános LLM-eszköz: `office_lighting_apply` és `office_lighting_status`. Az API ID `office_lighting`. Sem általános szolgáltatást, sem entitás-, szín- vagy százalékválasztót nem kínál.

Az apply bemenete pontosan `{"mode":"fokusz"}`, `pihenofeny`, `esti_hangulat` vagy `off`. Extra/hiányzó/hibás paramétert az eszköz séma és a futásidejű ellenőrzés is elutasít. A forráskorlátot szerveroldali device registry biztosítja. Az állapotművelethez nincs bemeneti mező.

A lámpaműveletek a HA saját `homeassistant.helpers.script.Script` motorjában futnak, négy privát, statikus szekvenciával. Három külön `scene.turn_on`, illetve az öt fix entitás `light.turn_off`. **A tervben javasolt publikus `script.jarvis_iroda_vilagitas` entitás helyett a B úton privát natív Script objektumok készülnek.** Így a végrehajtó az adapter előellenőrzése és forrásellenőrzése nélkül nem válik új, közvetlen Assist-eszközzé. `scripts.yaml` nem változik. Az LLM-eszköz strukturált válasza az adapterben készül a megvárt natív script és az öt lámpa ellenőrzése után.

Minden végrehajtás előtt az öt lámpa elérhetősége és a három betöltött HA-jelenet **teljes** konfigurációja ellenőrzött a rögzített szerződéshez képest. Eltérés esetén nincs részleges végrehajtás. Egyidejű kérésre az adapter `busy` választ ad, nem állítja sorba. Egy felhasználói kérésen belül az apply eszköz egyszer használható. Hiba vagy timeout után nincs automatikus újrapróba vagy visszaállítás.

Állapotellenőrzés: fényerő ±3, fehér ±150 K; színmód kötelező. HS-lámpán körkörös hue ±5°, telítettség ±5 pont; XY-lámpán a HA hivatalos HS→XY konverziója és legfeljebb 0,06 XY-távolság. Ez induló tolerancia, a Hue fizikai próbák során igazolandó/szükség esetén szűkítendő. A `stop_effect`/Hue `off` parancs után a null effektus elfogadott; aktív `colorloop`/más effektus elutasított. A lekérdezett TableLED kék XY-színe és null effektusa már megfelel az ellenőrzésnek.

Az állapotválasz és a siker/ellenőrzési timeout válasza az öt lámpa szűrt aktuális állapotát is tartalmazza. A script befejezésére legfeljebb 15 s, utána a kívánt állapotra legfeljebb 5 s jut. A teljes STT/OpenAI/TTS válaszidő nem garantált. Jelenetentitás időbélyegéből nem lesz siker vagy already_matches.

## Pontos élő diff

Az élő `Z:` meghajtó a `\\192.168.1.212\config` megosztás. `.HA_VERSION` 2026.10.1, a jelenetek pontosan egyeznek a mai REST-lekérdezéssel. A helyi munkamappa `.HA_VERSION` fájlja 2026.6.1, ezért abból nem szabad élő konfigurációt felülírni.

Öt új élő fájl:

1. `/config/custom_components/office_lighting/__init__.py`
2. `/config/custom_components/office_lighting/executor.py`
3. `/config/custom_components/office_lighting/policy.py`
4. `/config/custom_components/office_lighting/manifest.json`
5. `/config/packages/office_lighting.yaml`, tartalma: `office_lighting: {}`.

A meglévő `homeassistant.packages: !include_dir_named packages` tölti be a csomagot. `configuration.yaml`, `scripts.yaml` és a három jelenet nem változik. Az új integráció betöltéséhez **Core-újraindítás szükséges**, rövid Home Assistant-/automatizálási-/hangvezérlési kieséssel; OS reboot nem szükséges. Előtte `homeassistant.check_config`, utána RUNNING, API-regisztráció, értesítések és Repairs ellenőrzése. Sikertelen validáció esetén nincs restart.

Új OpenAI conversation albejegyzés a meglévő ChatGPT integráció (`01KC77WD6RXS769WWRMDBP7VXK`) alatt: **AiLICE Iroda**, `gpt-4o-mini`, ajánlott modellbeállításokkal. Utasítás: a mellékelt `instructions.txt`. Kizárólag `[office_lighting]` API; `[assist]` vagy más vezérlő API nem maradhat mellette. Az új agent entitásazonosítóját létrehozáskor kell rögzíteni; nincs előre kitalált ID. Nem olvasunk/mozgatunk kulcsot; a meglévő szolgáltatás saját hitelesítését használja.

Új hangprofil **AiLICE Iroda**, az új agenttel, magyar nyelvvel, `prefer_local_intents: false`; STT/TTS/hang a mai működő profilból: Cloud / `hu-HU` / `NoemiNeural`; pipeline wake-word mezők null. A fő ATOM-választó `select.m5stack_atom_echo_4d2060_asszisztens` állapota `AiLICE assistant` → `AiLICE Iroda`. A második `select.m5stack_atom_echo_4d2060_asszisztens_2` állapota `preferred` → `AiLICE Iroda`, hogy ne maradjon második ébresztéshez általános vezérlési kerülőút. A globális preferred pipeline marad a régi AiLICE assistant. Az eszközoldali ébresztést nem módosítjuk.

Exposure-diff: üres. Másik profil, régi agent, Alexa, Node-RED, HCL és SceneMaster nincs átírva. A statikus élő YAML-ellenőrzés nem talált közvetlen célhivatkozást automation/script definícióban. Dinamikus célok és Node-RED működése nincs teljes körűen bizonyítva; a következő automatizmus-ciklus alatti állapotpróba kötelező.

## Jóváhagyandó konfigurációs műveletsor

1. Friss read-only `audit.mjs` és `preflight.py`; öt új fájl célja/hiánya, release hash-ek és a live config/jelenethash ellenőrzése. Az `install.ps1` alapértelmezésben csak olvasó előnézet.
2. Kifejezett engedély után az öt új fájl mentése `install.ps1 -Apply`, mentésenként hash-ellenőrzéssel. A package fájl kerül utoljára az élő megosztásra. Érintett eredeti fájlt nem ír felül.
3. Jóváhagyott `homeassistant.check_config`, majd siker esetén jóváhagyott `homeassistant.restart`; a visszatérő Core/API/értesítések/Repairs és az öt lámpa ellenőrzése. Restart közben meglévő automatizmus hatása nem zárható ki.
4. A fenti új agent és hangprofil létrehozása a HA felületén, majd a két ATOM select pontos átállítása. Minden lépés után az érintett konfigurációt/entitást lekérdezni. A felületi mentések utáni integráció-újratöltések az új agent létrehozásának részei.
5. Állapotolvasás az új API-n; valós eszközkészlet ellenőrzése: pontosan a két office eszköz. Érvénytelen mód/extra mező/ismeretlen eszköz/tagadás/elutasítás próbáján nulla világítási hívás. Csak az elutasító mondatok futtatása engedélyezhető ebben a konfigurációs körben; a pozitív fizikai próbák külön körben következnek.

A konfigurációs jóváhagyás az 1–4. pontra vonatkozik; az 5. pont service/API-próbái külön bemutatás után kérnek engedélyt. Az integráció telepítésétől önmagában nincs közvetlen lámpakapcsolás.

## Fizikai és hangátvétel – még nem végrehajtva

Külön bemutatandó fizikai sorrend: **off → Fókusz → Pihenőfény → Esti hangulat → off**, minden lépés után mind az öt lámpa teljes ellenőrzésével. A kör végén mind az öt lámpa kikapcsolva marad; a kezdeti fények visszaállítása külön művelet.

A fő négy művelet és „túl sötét” legalább három helyes hangpróbája, a terv többi negatív/pontos/ellentmondó és kontextuspróbája, valamint a kézi eltérítés utáni helyes újraalkalmazás szükséges. Az emberi beszédet és az ATOM hangszórós visszajelzését Zoltán próbálja; nincs eszköz, amely ezt hallás alapján automatikusan igazolná. A késznek minősítéshez a terv teljes átvételi táblázatát rögzíteni kell, beleértve a felismert szöveget, eszközhívást, öt lámpaeredményt és késleltetést.

## Ellenőrzés és korlátok

10 offline viselkedési teszt átment `test_office.py` futtatásával. Valódi probatio séma és a 2026.10.1 hivatalos színkonverzió, szimulált HA I/O: hibás/extra bemenet, mind a négy statikus cél, foglaltság/sor hiánya, already_matches/eltérítés, hiányzó eszköz, megváltozott jelenet, API-hiba, timeout/ismétlés hiánya, hiteles forrás/area változása, egyszeri művelet/request, read-only állapot, szín/fényerő/effektus toleranciák. Python AST, JSON és YAML is olvasható; az élő jelenetkonfiguráció pontosan egyezik a rögzített szerződéssel.

Az offline teszt a HA Script motor I/O-ját és a teljes HA környezetet helyettesíti; nem igazol éles integrációbetöltést, a valódi `cv.SCRIPT_SCHEMA` validátort, OpenAI mondatértelmezést vagy hangátvételt. Ezek a telepítés után vizsgálandók. Új modell vagy új szolgáltató nincs bevezetve.

Az auditban 8 korábbi mellőzött Repairs-jelzés és 1 `http-login` értesítés látszik. Az utóbbit a saját, hitelesítés nélküli kapcsolatpróba GET-je okozta 21:02-kor; utána minden audit hitelesített. Nem lett eltüntetve. A korábbi nagy WebSocket-lista időtúllépését a Node beépített WebSocket-kliense okozta; a helyi `ws` könyvtárral a teljes felmérés sikerült. Ez nem Home Assistant-leállás bizonyítéka.

## Visszaállítás

Először a két ATOM selectet a mentett állapotra állítani: fő `AiLICE assistant`, második `preferred`. Ellenőrizni a működő eredeti profilt és az öt lámpát. A régi agent/utasítás/exposure eleve nem változik. Az új agent és profil maradhat leválasztva.

Az integráció kikapcsolása csak új, pontosan jóváhagyott változással: az új package fájlt a config betöltési útján kívülre mozgatni, konfigurációt ellenőrizni és Core-t újraindítani. Komponensfájlokat nem törlünk automatikusan. A három jelenet és a meglévő scriptek megmaradnak. Konfiguráció-visszaállítás nem állítja automatikusan vissza a próba előtti fényállapotot.

## Források és bizonyítékok

- `audit.json`: friss titokmentes pipeline/exposure/device/subentry/állapot/jelenet/értesítés felmérés.
- `previous-agent.json`: jelenlegi agentbeállítás titokmentes felületi másolata.
- `preflight.json`: élő config/jelenet hash-ek és statikus célhivatkozások eredménye.
- `release.json`: a jóváhagyandó csomag SHA-256 fájljegyzéke.
- [HA egyedi LLM API](https://developers.home-assistant.io/docs/core/llm/).
- [Célverzió LLM-forrás](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/helpers/llm.py).
- [Célverzió natív Script motor](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/helpers/script.py).
- [Célverzió scene-konfiguráció](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/homeassistant/scene.py).
- [OpenAI conversation albejegyzések](https://github.com/home-assistant/core/blob/2026.10.1/homeassistant/components/openai_conversation/config_flow.py).

A `reference`, `testdeps`, `node_modules`, audit és teszteszközök csak helyi segédanyagok; nem kerülnek a Home Assistantba.
