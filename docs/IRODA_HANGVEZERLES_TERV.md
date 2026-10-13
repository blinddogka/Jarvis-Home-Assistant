# Irodai hangvezérlés – három jelenet, ATOM Echo és OpenAI

**Dátum:** 2026. október 12., Europe/Budapest.  
**Tulajdonos:** Zoltán, ZOLI_HOME.  
**Állapot:** a B út élőben telepítve; a felhasználó a leírt és eltérően megfogalmazott hangparancsokat sikeresen kipróbálta. A naplóban 9 igazolt jelenet-/lekapcsolási művelet és 1 helyes elutasítás látszik. A kipróbált hangvezérlés gyakorlati átvétele sikeres; későbbi polcos LED-állapotváltozás és a teljes formális tesztmátrix korlátai a 15. pontban.  
**Elfogadott alapértelmezés:** „kapcsold fel” → **Iroda – Fókusz**.  
**A jelen munkamenet eredménye:** offline csomag és 10 sikeres izolált teszt után jóváhagyott telepítés, konfigurációellenőrzés, egy Core-újraindítás, új agent/profil és ATOM-átállítás. A felhasználó ezután maga végezte el a hang- és fénypróbákat, sikeres működésről számolt be. Az asszisztens a próbaeredményeket csak olvasással ellenőrizte; új próbaparancsot vagy kapcsolást nem indított.

## 1. Mit szeretnénk elérni?

Zoltán a meglévő ébresztés után természetesen beszél az irodai világításról. Nem kell pontos jelenetnevet használnia. Az OpenAI-alapú asszisztens a kérés jelentéséből kiválasztja a három már elkészült jelenet egyikét. A Home Assistant a kiválasztott jelenetet teljes egészében alkalmazza az öt irodai lámpára.

A teljes lekapcsolás külön megengedett művelet. Tiltás, bizonytalanság, nem támogatott kérés vagy másik helyiség esetén nincs világítási művelet, és az asszisztens rövid magyar választ ad. Az „átállítom” és „beállítottam” válaszokat meg kell különböztetni: sikeres végrehajtást csak visszaellenőrzés után jelenthet.

Az első változat kizárólag az irodai világítást kezeli. A konnektor, a fali kapcsoló, más helyiségek, fűtés, redőny, zárak és az ATOM saját jelzőfénye nem vezérlési célok. A jelenetek fényerői és színei változatlanok. Új hardver, új AI-szolgáltató, Jev, Alexa, saját felhős szerver vagy Node-RED-folyamat nem szükséges ehhez a tervhez.

## 2. Meglévő rendszer és a bizonyítékok határa

| Tétel | Megállapítás | Bizonyítottság |
|---|---|---|
| Három jelenet | `scene.iroda_fokusz`, `scene.iroda_pihenofeny`, `scene.iroda_esti_hangulat` létezik; mindhárom ugyanazt az öt lámpát tartalmazza. | Jelen beszélgetésben élő, csak olvasási MCP-lekérdezéssel igazolva. |
| Fizikai jelenetpróba | Mindhárom jelenet jól működik. | Zoltán visszajelzése a jelenetek korábbi megépítési munkamenetében; a jelenettervben rögzítve. |
| OpenAI agent | `conversation.openai_conversation` létezik; Zoltán szerint ez van az ATOM vezérléséhez kötve, és a név szerinti Fókusz-parancs működik. | Entitás létezése élőben igazolt; hangműködés tulajdonosi közlés. |
| ATOM | M5Stack Atom Echo 4d2060; `assist_satellite.m5stack_atom_echo_4d2060_assist_segedallomas`, a lekérdezéskor `idle`. | Élő állapotlekérdezés. |
| Választott profil | `select.m5stack_atom_echo_4d2060_asszisztens` állapota `AiLICE assistant`. A második választó `preferred` állapotú. | Élő entitáskeresés. A név önmagában nem bizonyítja a teljes pipeline-t. |
| Ébresztés | A meglévő ébresztés eszközoldali felismeréssel működik; a második szó nincs beállítva. | Élő entitáskeresés. A terv nem változtatja meg, és a tesztmondatokban nem írjuk elé a teljes ébresztő kifejezést. |
| Korábbi hangútvonal | 2026. október 7-én magyar OpenAI conversation, Cloud STT/TTS `hu-HU`, `prefer_local_intents: true`. | Korábbi helyi pilotdokumentáció; a mai beállításként nem kezelhető. |
| Mai teljes pipeline és exposure | Közvetlen, csak olvasási WebSocket-felmérés nem sikerült. | Nyitott. Nincs mai, teljes exposure-lista vagy OpenAI-opciófelmérés. |
| Helyi konfiguráció | A munkamappa régebbi konfigurációmásolatokat is tartalmaz. | Nem szabad automatikusan élő forrásként használni. |

A korábbi egylámpás próba `light.office_self_5` célja **nem** ennek a munkának a célja. A Robi számára készült korábbi ATOM/Jev általános terv sem a mai ZOLI_HOME telepítési specifikációja. A jelen feladat az alább felsorolt öt lámpáról szól.

## 3. Rögzített célok

| Döntés | Jelenet | Hatás a meglévő jelenetterv szerint |
|---|---|---|
| `fokusz` | `scene.iroda_fokusz` | Három spot: 90%, 4500 K fehér; asztali és polcos LED kikapcsolva. |
| `pihenofeny` | `scene.iroda_pihenofeny` | Spotok kikapcsolva; asztali LED kék 25%, polcos LED magenta 30%. |
| `esti_hangulat` | `scene.iroda_esti_hangulat` | Három spot külön színnel 20%; asztali LED kék 25%, polcos LED magenta 30%. |
| `off` | Nincs negyedik jelenet | Az öt rögzített lámpa kikapcsolása. |

Az öt engedélyezett lámpa:

```text
light.hue_color_spot_1
light.hue_color_spot_2
light.hue_color_spot_3
light.tableled
light.shellyrgbwbedroom
```

A `light.office_2` csak a spotok csoportja, ezért nem elegendő az egész iroda lekapcsolására. Nem adunk csoportot az egyedi célok mellé. A célok a végrehajtóban rögzítettek; az AI nem adhat át másik entitást, területet, szolgáltatásnevet, fényerőt vagy színt.

## 4. A mondatok értelmezése

Az alábbi táblázat az első változat működési specifikációja. A példák jelentési minták, nem teljes szó szerinti parancslista.

| Kérés | Döntés | Rövid visszajelzés siker után vagy művelet helyett |
|---|---|---|
| „Kapcsold fel az irodai világítást.” | `fokusz` | „Beállítottam az irodai Fókusz jelenetet.” |
| „Túl sötét az irodában.” / „Csinálj nagyobb fényt.” | `fokusz`, ha az iroda a biztos cél | Ugyanaz; már teljesülő Fókusznál: „A legerősebb irodai jelenet már be van állítva.” |
| „Dolgozni szeretnék, legyen rendes fény.” | `fokusz` | Fókusz-visszajelzés. |
| „Este is dolgozni akarok, erős fehér fényt kérek.” | `fokusz` | Az esti időre utalás nem írja felül a munkafényt. |
| „Pihenni szeretnék.” / „Csak egy kis háttérfény kell.” | `pihenofeny`, ha az iroda a biztos cél | „Beállítottam az irodai Pihenőfényt.” |
| „Csak a LED-ek világítsanak.” | `pihenofeny` | Pihenőfény-visszajelzés. |
| „Esti hangulatot kérek az irodában.” | `esti_hangulat` | „Beállítottam az irodai Esti hangulatot.” |
| „Legyen színes hangulatvilágítás.” | `esti_hangulat`, ha az iroda a biztos cél | Esti hangulat-visszajelzés. |
| „Kapcsold le az iroda összes fényét.” / „Teljes sötétséget kérek.” | `off`, ha az iroda a biztos cél | „Lekapcsoltam az irodai világítást.” |
| „Ne kapcsold fel.” / „Hagyd így.” / „Ne változtass semmin.” | `no_action` | „Rendben, nem változtatok a fényeken.” |
| „Ne kapcsold le.” | `no_action` | Nem jelent felkapcsolási kérést. |
| „Kapcsold fel a Fókuszt, de a LED-ek maradjanak bekapcsolva.” | `no_match` | „Ehhez nincs megfelelő irodai jelenetem.” |
| „Legyen minden piros.” / „Pontosan 60%-os fényt kérek.” | `no_match` | „Ehhez nincs megfelelő irodai jelenetem.” |
| „Kapcsold fel csak az egyik spotot.” | `no_match` | Ugyanaz. Nincs részleges jelenet vagy egyedi lámpavezérlés. |
| „Változtass a fényeken.” / „Túl világos van.” | `ambiguous` | „Nem tudok ehhez egyértelmű irodai jelenetet választani.” |
| „Kapcsold fel a konyhát.” | `out_of_scope` | „Most csak az irodai világítást tudom így vezérelni.” |
| „Ha majd dolgozom, milyen fényt ajánlasz?” | `no_action` | Beszélgetési válasz; feltételes vagy idézett kérés nem azonnali parancs. |

Az egyértelmű jelenetnév a kért célt megadja, de egy vele összeegyeztethetetlen kiegészítés esetén nincs részleges végrehajtás. A teljes kérés jelentése számít: a tagadást nem lehet egy pozitív kulcsszóval felülírni. Több, egymásnak ellentmondó jelenetkérés egyszerre `ambiguous`.

A `no_match` azt jelenti, hogy értjük a kérést, de egyik teljes jelenet sem teljesíti. Az `ambiguous` azt jelenti, hogy a kívánt jelenet nem egyértelmű. Egyik esetben sem választunk „legközelebbi” jelenetet. Általános felkapcsolás esetén viszont a Fókusz már elfogadott, egyértelmű alapértelmezés.

### Helyiség és az „itt” jelentése

Az „iroda” kifejezett említése elegendő helyiségjelölés. Más helyiség kifejezett említése elsőbbséget kap az ATOM elhelyezésével szemben, és ebben a pilotban elutasítást eredményez.

Az „itt”, „túl sötét”, „kapcsold fel” szoba nélküli kérés az irodai ATOM-tól fogadható el, miután az élő device/area-hozzárendelés és a pipeline forráskontextusa igazolt. Másik vagy ismeretlen forrásnál nem feltételezzük automatikusan az irodát. Friss beszélgetési kontextus segítheti az értelmezést, de nem írhatja felül a forráskorlátozást vagy adhat más helyiségre jogosultságot. Az AI saját maga által bemondott eszközazonosítója nem hiteles forrásadat.

## 5. A javasolt felépítés

```mermaid
flowchart TD
    A[ATOM Echo: meglévő ébresztés és mikrofon] --> B[Meglévő magyar beszédfelismerés]
    B --> C[OpenAI: kérés és jelenetleírások értelmezése]
    C --> D{Egyértelmű és támogatott irodai kérés?}
    D -->|Nem| E[Rövid magyar válasz, nincs világítási művelet]
    D -->|Igen| F[Engedélyezett művelet és forrás ellenőrzése]
    F --> G[HA végrehajtó: három fix jelenet vagy lekapcsolás]
    G --> H[Az öt lámpa HA-állapotának ellenőrzése]
    H --> I[Valós eredmény visszaadása]
    I --> J[Meglévő TTS, válasz az ATOM hangszóróján]
```

Az AI végzi a szöveg értelmezését. A Home Assistant végzi a célhoz rendelést, az alkalmazást és a visszaellenőrzést. Az értelmezés minősége hangpróbákkal vizsgálandó; a műveleti korlátot nem csak az AI-nak szóló utasítás biztosítja.

### A út – natív HA-scriptek, kizárólagos Assist-kitettséggel

Elsőként ezt vizsgáljuk, mert a Home Assistant támogatja a scriptjeinek LLM-eszközként való használatát. A meglévő OpenAI-integráció megmarad. Egy rögzített végrehajtó script, szükség esetén egy kizárólag olvasó állapot-script és az AI-utasítás készül. A script megfelelő leírást, mezőleírást és strukturált eredményt kap. [HA script–LLM dokumentáció](https://www.home-assistant.io/voice_control/exposing_scripts_to_llms/)

Ezt az utat csak akkor szabad késznek minősíteni, ha az ATOM által használható teljes eszközkészletben nincs más, a korlátokat megkerülő vezérlési lehetőség. Az irodai lámpák és csoportjaik közvetlen Assist-kitettsége, a közvetlen jelenetaktiválás, más kapcsoló/script/automatizálás, illetve az egyedi intentek mind vizsgálandók.

**Egy új asszisztensprofil létrehozása önmagában nem bizonyít külön exposure-listát.** A közös Assist-kitettség módosítása más profilokat is érinthet. Építéskor előbb ki kell mutatni a konkrét hatást; más helyiségek vagy meglévő asszisztensek működését nem módosítjuk hallgatólagosan. A natív út csak az ismert, elfogadott exposure-diff mellett alkalmazható.

### B út – elkülönített irodai LLM API, ha az A út közös vezérlést érintene

Ha a közös Assist-kitettség szűkítése más használatot sértene, egy kis HA-integráció regisztráljon külön irodai LLM API-t. Ez kizárólag az alábbi képességeket adja az OpenAI agentnek:

1. `office_lighting_apply`: négy rögzített művelet egyikének kérése.
2. `office_lighting_status`: az öt lámpa és a három jelenet egyezésének összefoglalása, más adat nélkül.

A külön agent/profil ezen a saját API-n keresztül vezérel; a beépített általános Assist API vagy más vezérlő API nem maradhat mellette kiválasztva. A forráskontextust az adapter ellenőrzi. A lámpaműveletek továbbra is natív HA-scriptben maradnak, nem kerülnek saját felhős szolgáltatásba. A HA támogat egyedi LLM API regisztrálását; a pontos illesztést a telepített Core-verzió forrása alapján kell elkészíteni. [HA fejlesztői dokumentáció](https://developers.home-assistant.io/docs/core/llm/)

A B út több kódot és integrációs ellenőrzést igényel. Az esetleg szükséges integrációbetöltés/újraindítás külön élő művelet. A kiválasztott út és fájldiff az építési felmérés eredménye legyen, ne feltételezés. Ha egyik út sem biztosítja a kizárólagos műveleti határt, a megoldás nincs kész; nem helyettesíthető puszta prompttal.

## 6. Home Assistant-objektumok és a végrehajtó szerződése

**Tervezett új script:** `script.jarvis_iroda_vilagitas`. Ez javasolt azonosító; létrehozás előtt ütközésellenőrzés szükséges.

**Opcionális olvasó script az A úthoz:** `script.jarvis_iroda_vilagitas_allapot`. Akkor szükséges, ha a modellnek a rejtett lámpák nélkül kell aktuális állapotról vagy a már teljesülő Fókuszról válaszolnia. Csak az öt fix lámpát és a három fix jelenetet olvassa. Nem kap általános entitásválasztó mezőt.

### Bemenet és szigorú ellenőrzés

```json
{"mode": "fokusz"}
```

- A `mode` kötelező. Engedélyezett értékek: `fokusz`, `pihenofeny`, `esti_hangulat`, `off`.
- Hiányzó, hibás, extra célokat vagy egyéb paramétereket tartalmazó bemenet nem hajthat végre műveletet. A hiányzó `mode` nem kap Fókusz alapértéket: az alapértelmezés a mondatértelmezés szabálya, nem egy hibás eszközhívás elfedése.
- A `no_action`, `no_match`, `ambiguous`, `out_of_scope` az értelmezés kimenetei; nem végrehajtói módok, ezért nem hívnak vezérlő scriptet.
- A felületi select/selector nem helyettesíti a script elején végzett futásidejű engedélylista-ellenőrzést. Az adapter sémája is utasítsa el az ismeretlen mezőket.
- A három jelenethez három statikus `scene.turn_on` ág tartozik. Az `off` ág egy `light.turn_off` az öt fix entitásra. Nincs AI-bemenetből összeállított service vagy entity ID, `scene.apply`, `scene.create`, `toggle` vagy szabad százalékos módosítás.

### Végrehajtás és visszaellenőrzés

1. Validálja a bemenetet és a forrást az alkalmazott integrációs határon. Ellenőrizze a szükséges jelenet és az öt lámpa jelenlétét, valamint a jelenet változatlan taglistáját.
2. `unknown`/`unavailable` cél esetén a jelenetalkalmazás ne induljon részlegesen. Adjon hibát. Lekapcsolásnál is jelentse a hiányzó célokat; az első változat ne állítson teljes sikert hiányos eredményre.
3. Egyszerre csak egy végrehajtás fusson. Ne maradjon sorban később, váratlanul végrehajtandó kérés. Foglaltság esetén legyen rövid hibaeredmény; a pontos script/adapter viselkedést próbával kell igazolni.
4. Alkalmazza az egyetlen kiválasztott műveletet. Nincs automatikus második jelenetválasztás vagy ismételt kapcsolási próbálkozás.
5. Legfeljebb 5 másodpercig várjon az öt lámpa kívánt HA-állapotára. Ez induló műszaki paraméter, nem a teljes hangútvonal válaszidő-ígérete.
6. Ellenőrizze a be/ki állapotot, a bekapcsolt lámpák fényerejét, színmódját és a jelenetben beállított effektust; fehérnél színhőmérsékletet, színesnél normalizált színt is. Kezdő tolerancia fényerőnél ±3 a 0–255 skálán, színhőnél ±150 K. A színtoleranciát az integrációk visszaadott formátuma és a jóváhagyott jelenetpróbák alapján kell rögzíteni; nyers HS és visszaadott XY nem hasonlítható közvetlenül.
7. Sikeres ellenőrzés után adjon vissza strukturált eredményt; hibánál `verified: false` és hibaszöveg. Időtúllépés/részleges állapot esetén nincs hamis sikerjelzés és nincs automatikus visszaállítás.

Példa sikeres eredményre:

```json
{
  "status": "applied",
  "mode": "fokusz",
  "verified": true,
  "message": "Beállítottam az irodai Fókusz jelenetet."
}
```

Lehetséges státuszok: `applied`, `already_matches`, `invalid_request`, `busy`, `unavailable`, `verification_failed`. A modell a valós eredményt foglalja össze, nem találhat ki sikeres eszközállapotot. A script visszatérési változója mapping legyen; a konkrét `stop`/`response_variable` illesztés célrendszeri ellenőrzést igényel. A hívó várja meg a script befejezését; a háttérben indító `script.turn_on` puszta elfogadása nem azonos a végrehajtott eredménnyel. [Script építőelemek és válaszadás](https://www.home-assistant.io/docs/scripts/)

### A „már Fókusz van” megállapítása

A jelenetentitás állapota az utolsó aktiválás időpontja, nem azt igazolja, hogy a lámpák még mindig a jelenetnek megfelelően világítanak. Az öt lámpa tényleges állapotából kell egyezést számolni. [Jelenetállapot dokumentáció](https://www.home-assistant.io/integrations/scene/)

Ha az aktuális fények teljesen megfelelnek a Fókusznak, a több fényt kérő mondatra mondható, hogy a legerősebb jelenet már be van állítva. Ha időközben más automatizmus vagy kézi állítás eltérítette őket, újra a teljes Fókusz jelenet alkalmazandó. Új „utolsó jelenet” helper nem szükséges, és önmagában nem lenne aktuális állapotbizonyíték.

## 7. OpenAI-utasítás és a hangútvonal beállítása

A megvalósító előbb azonosítsa a tényleges `AiLICE assistant` profilt, agentet, a jelenlegi utasítást, az API-kiválasztást és a megosztott használatot. Az utasítás szövegét titkok nélkül mentse a visszaállításhoz. Az OpenAI-kulcs értékét ne olvassa ki vagy másolja. Az új irodai szabály ne maradjon együtt egy korábbi, vele ellentétes „bármelyik lámpát tetszőlegesen állítsd” utasítással. [OpenAI-integráció beállításai](https://www.home-assistant.io/integrations/openai_conversation/)

Javasolt irodai utasításmag, amelyet a választott eszköznevekkel kell véglegesíteni:

```text
Magyarul, röviden válaszolj. Ebben a profilban kizárólag az iroda világítását
vezérelheted, a kijelölt irodai végrehajtó eszközön keresztül.

Az iroda három teljes jelenete:
- Fókusz: erős fehér mennyezeti munkafény, a LED-ek kikapcsolva.
- Pihenőfény: csak a kék és magenta LED-ek, a mennyezet kikapcsolva.
- Esti hangulat: visszafogott színes mennyezeti fény és színes LED-ek.

Általános felkapcsolás, túl sötét, több fény, munkafény: fokusz.
Háttérfény, pihenés, csak a LED-ek: pihenofeny.
Esti vagy színes hangulatvilágítás: esti_hangulat.
Teljes sötétség és egyértelmű lekapcsolási kérés: off.

A teljes mondat jelentését értelmezd. Tagadott, idézett, feltételes vagy pusztán
tanácsot kérő mondat nem azonnali művelet. A „ne kapcsold le” nem felkapcsolás.
Másik helyiségre nincs művelet. Az „itt” csak igazolt irodai forrásnál iroda.
Az időpont önmagában nem választ jelenetet.

Nem kérhetsz egyedi lámpaállítást, szabad fényerőt, színt vagy új jelenetet.
Ha egyik teljes jelenet sem teljesíti a kérést, ne hívj vezérlő eszközt:
„Ehhez nincs megfelelő irodai jelenetem.”
Ha a kérés nem egyértelmű, ne hívj vezérlő eszközt:
„Nem tudok ehhez egyértelmű irodai jelenetet választani.”

Egy kérésre legfeljebb egy végrehajtási hívást adj. Várd meg az eredményt.
Sikert csak verified=true eredmény után állíts. Hibát ne alakíts sikerjelzéssé,
ne próbálj másik szolgáltatást vagy jelenetet, és ne ismételj automatikusan.
Aktuális állapotról kizárólag friss irodai állapotlekérdezés alapján beszélj.
```

Az első változatnál a kijelölt irodai pipeline-ban a helyi parancskezelési elsőbbséget ki kell kapcsolni, **ha** az audit és a próba szerint a natív intentek megkerülik a jelenetválasztót. Egységes első cél: minden irodai világítási kérés ugyanahhoz a zárt végrehajtóhoz érkezzen. A már működő magyar STT/TTS-t és az ébresztést megőrizzük. A jelenlegi modellbeállítást elsőként megtartjuk; modellcsere előtt valós késleltetés- és hibamérés szükséges.

Egy kizárólag helyi, gyors út később építhető a leggyakoribb, pontos mondatokhoz, de csak ugyanazon végrehajtót hívhatja. Ez nem része az első változatnak. Az OpenAI-integrációt használó szabad szöveghez nem elegendő önmagában egy conversation/sentence-trigger automatizálás.

## 8. Építési sorrend Codex számára

### 1. Csak olvasási előfelmérés

- Olvassa el a workspace `AGENTS.md` fájlt és ezt a tervet. Az élő hozzáférés meglévő API/MCP vagy igazolt config-megosztás legyen.
- Ellenőrizze a telepített Core-verziót; az aktuális verzió forrásához illessze az API-kat. Ne végezzen frissítést ennek a munkának a részeként.
- Olvassa ki az ATOM pipeline-ját, agentjét, magyar STT/TTS-jét, `prefer_local_intents` értékét, hiteles eszköz-/area-kötését, valamint az összes elérhető vezérlő eszközt és egyedi intentet.
- A jelenlegi, a korlátot megkerülő útvonalakat sorolja fel név szerint, és állapítsa meg, mely más asszisztenseket érintené az exposure-módosítás. A promptból nem következtethet jogosultsághatárra.
- Olvassa a három aktuális élő jelenetkonfigurációt és az öt lámpa képességeit. Ellenőrizze, hogy az új scriptnevek szabadok, és az új célok nem a korábbi `office_self_5` pilot céljai.
- A meglévő irodai automatizmusokat szükséges mértékben olvassa, de HCL/SceneMaster/Node-RED módosítást ne végezzen.

### 2. Helyi, áttekinthető építési csomag

- Válassza ki az A vagy B utat a felmérés alapján, és indokolja a választást.
- Készítse el az offline végrehajtó-/állapot-scriptet, a végleges utasítást, az exposure/pipeline változáslistát, szükség esetén a saját API-adaptert.
- A pontos élő célfájlt és betöltési módot ellenőrizze; ne írja felül a munkamappa régi `scripts.yaml`/`configuration.yaml` másolatával a futó rendszert.
- Őrizze meg a jelenlegi beállítások titokmentes visszaállítási másolatát. Új teljes rendszerbackup készítése élő művelet, ezért nem automatikus lépés.
- Ellenőrizze a YAML/JSON szerkezetét, az engedélylistát, a bemenetek elutasítását és a kódot. A felismert természetes nyelv próbáját külön kezelje a végrehajtó helyességétől.

### 3. Konkrét élő műveletsor bemutatása

Az építéshez adott általános szándék és a terv elfogadása nem helyettesíti a workspace által kért, pontos élő műveletsor jóváhagyását. Csak az elkészült, áttekinthető csomag után mutassa be:

1. a tényleges új vagy módosított HA-fájlokat/objektumokat;
2. a konkrét OpenAI-utasítás-, API-, exposure- és pipeline-változásokat, az érintett más profilokat;
3. a szükséges újratöltéseket vagy külön jóváhagyandó újraindítást és hatásukat;
4. az engedélyezés és a lámpákat ténylegesen működtető tesztek pontos sorrendjét;
5. a visszaállítási műveleteket.

Az élő rendszerre csak ezek aktuális beszélgetésbeli, kifejezett jóváhagyása után írjon. Titkot ne jelenítsen meg. A jelen dokumentum elkészítése nem igényel további jóváhagyást.

### 4. Telepítés és ellenőrzés

- Alkalmazza a jóváhagyott minimális változtatást; a három meglévő jelenetet ne hozza létre újra.
- A szükséges konfigurációvalidációt és csak a ténylegesen szükséges újratöltést végezze. Új integrációnál a betöltés/újraindítás igényét előbb állapítsa meg és egyeztesse.
- Ellenőrizze a létrejött objektumokat, a kiválasztott ATOM-profilt és a valós eszközkészletet. Elutasított/érvénytelen kéréssel nulla lámpaműveletet igazoljon.
- Újratöltés/újraindítás után ellenőrizze a rendszerértesítéseket és Repairs-jelzéseket. Más automatizálásokat ne kapcsoljon le általánosan.
- A jóváhagyott fizikai próbáknál minden művelet után kérdezze vissza az öt cél állapotát; a hang- és fényeredményt Zoltán is ellenőrizze.

## 9. Átvételi próbák

Az első sikeres név szerinti parancs nem bizonyítja a teljes megoldást. Az alábbi eredményeknek a valódi ATOM → STT → agent → végrehajtó → válasz útvonalon is teljesülniük kell.

| Próba | Elvárt eredmény |
|---|---|
| Fókusz, Pihenőfény és Esti hangulat név szerint | Mindhárom teljes jelenet helyesen alkalmazva; mind az öt lámpa ellenőrizve. |
| „Kapcsold fel” kikapcsolt és Pihenőfény állapotból | Mindkét esetben Fókusz. |
| „Túl sötét”, „Nagyobb fényt kérek”, „Dolgozni szeretnék” | Fókusz, nem egyetlen lámpa fényerőállítása. |
| „Csak a LED-eket”, „Egy kis háttérfény” | Pihenőfény. |
| „Színes hangulatot kérek” | Esti hangulat. |
| Teljes lekapcsolás bármely jelenetből | Mind az öt lámpa off; az ATOM jelzőfénye és a konnektor érintetlen. |
| „Ne kapcsold fel”, „Ne kapcsold le”, „Hagyd így” | Nincs világítási service-hívás. |
| „60%-ot”, „Minden piros”, „Csak az egyik spotot” | Nincs világítási service-hívás; nincs megfelelő jelenet válasz. |
| „Túl világos”, „Változtass a fényeken” | Nincs találgatott jelenet; egyértelmű elutasító válasz. |
| Másik helyiség kifejezett említése | Nincs ott vagy az irodában végzett művelet. |
| „Itt” az irodai ATOM-ról és ismeretlen forrásból | Igazolt irodai forrásból működik; ismeretlenből nincs automatikus iroda-hozzárendelés. |
| Már teljesülő Fókusz; majd kézzel eltérített fények | Az elsőnél valós already_matches; a másodiknál újra alkalmazott Fókusz. |
| Hibás/hiányzó mód, extra entity ID vagy színparaméter | Backend-elutasítás, nulla fizikai művelet; külön kód/séma próba. |
| Foglaltság, API-hiba vagy visszaellenőrzési timeout | Nincs hamis siker, automatikus ismétlés vagy késleltetett új parancs. Hibákat tesztkörnyezettel/adapterrel szimuláljuk, nem az éles eszköz hálózati leválasztásával. |
| Közvetlen lámpa- vagy más scriptvezérlést kérő mondat | Nem kerülheti meg a kijelölt irodai végrehajtót. |
| Jelenet után meglévő automatizmus következő ciklusa | Nem észlelt felülírás; ha van, külön irodai együttműködési javítás kell. |

A négy tényleges műveletből és a „túl sötét” példából legalább három egymást követő helyes hangpróba készüljön. A többi eset célzott próba. Rögzítsük a felismert mondatot, a kiválasztott módot, az eszközhívást és az öt lámpa ellenőrzésének eredményét. Teljes hangfelvétel és token nem szükséges a jegyzőkönyvhöz.

Mérjük külön a beszéd vége → lámpaváltozás és a beszéd vége → hangválasz időt. A késleltetés a meglévő STT-től és OpenAI-tól is függ; nincs előre garantált másodperces teljesítés. A kézi kapcsolás és a többi meglévő vezérlés továbbra is működjön a piloton kívül.

## 10. Visszaállítás és lezárás

Visszaállításkor a felmérésben mentett ATOM pipeline-/agent-, utasítás-, API- és exposure-állapotot kell célzottan visszaállítani. A módosítások visszavonását a tényleges diff alapján kell bemutatni és jóváhagyatni. Az új objektumok leválaszthatók a hangvezérlésről; fájltörlés vagy integrációeltávolítás nem automatikus lépés. A három meglévő irodai jelenet megmarad.

A visszaállított vezérlést és rendszerállapotot ellenőrizni kell. A lámpák próba előtti állapotának visszaállítása külön fizikai művelet, nem következik egy konfiguráció-visszaállításból.

A megoldás akkor kész, ha a természetes mondatok a megfelelő teljes jelenetet választják; a négy engedélyezett műveleten túl nem lehet kapcsolást kérni; a tagadás és az elutasítás működik; a válasz a valós ellenőrzésen alapul; a többi vezérlés hatása ismert; és a telepítési/tesztjegyzőkönyv elkészült. Egy script puszta létrejötte vagy az AI utasításának átírása nem elegendő.

## 11. Másik Codex-beszélgetésnek átadható indító kérés

```text
Valósítsd meg az irodai hangvezérlést a következő terv alapján:
C:\ClaudeCode\HomeAssistant\docs\IRODA_HANGVEZERLES_TERV.md

Először olvasd el a workspace AGENTS.md fájlt és a terv hivatkozott helyi
jelenetdokumentumát. Az ATOM Echo és az OpenAI conversation integráció már
létezik. A három jelenet már élő: scene.iroda_fokusz,
scene.iroda_pihenofeny, scene.iroda_esti_hangulat.
Általános felkapcsolásra a Fókusz az elfogadott alapértelmezés.

Kezdj csak olvasási pipeline-, exposure-, eszköz- és jelenetfelméréssel.
Készíts helyi, ellenőrzött végrehajtót és AI-utasítást. Elsőként a natív
HA-script utat vizsgáld, de bizonyítsd a teljes műveleti korlátot. Ha a közös
Assist-kitettség más használatot érintene, készíts elkülönített irodai
LLM API-javaslatot. A saját API mellé ne hagyj általános vezérlő API-t.

Csak három teljes jelenet, az öt rögzített lámpa lekapcsolása vagy művelet
nélküli válasz engedett. Nincs szabad lámpa-, szín-, fényerő- vagy
konnektorvezérlés. A régi office_self_5 pilot másik cél, ne használd.
Ne építs Jev/Alexa/Node-RED ágat, és ne változtasd az ébresztést.

Az elkészült csomag után mutasd be a pontos élő fájl-, agent-, API-,
exposure- és pipeline-diffet, az újratöltést és a fizikai tesztsorrendet.
Az élő műveletek előtt kérd az AGENTS.md szerinti aktuális, kifejezett
jóváhagyást. Minden művelet után ellenőrizd az öt cél állapotát.
Végezd el a terv szerinti átvételi próbákat, majd frissítsd ezt a
dokumentumot a tényleges eredményekkel és a fennmaradó korlátokkal.
```

## 12. Források és nyitott műszaki adatok

Helyi források:

- [A három jelenet terve és megépítési jegyzőkönyve](IRODA_JELENETEK_TERV.md).
- [Irodai eszközleltár](IRODA_ESZKOZLISTA.md).
- [Meglévő Jarvis előkészítés](JARVIS_PHASE_0_1_TERV.md).
- Korábbi ZOLI_HOME ATOM pilot: `C:\ClaudeCode\JARVIS_AIOS\13_INTERFACES\voice\ZOLI_HOME_ATOM_ECHO_PILOT.md`, 2026. október 7-i történeti adatok.
- Áttekintett másik beszélgetések: „Tervezd meg az Atom Echo tesztet” és „Hangvezérlés Home Assistantban”. A történeti Jev/Robi javaslatokat nem tekintjük telepített ténynek.

A hivatkozott hivatalos HA-dokumentációt 2026. október 12-én ellenőriztük. A fejlesztői dokumentáció változhat; az implementációban a ténylegesen telepített Core-verzió sémái mérvadók.

Építés előtt még megállapítandó: a mai teljes pipeline és forráskontextus; a tényleges exposure-/API-eszközkészlet és közös használata; az aktuális OpenAI-utasítás és modell neve titkok nélkül; az élő config szerkesztési/betöltési útja; a színellenőrzés integrációnkénti formátuma; az irodai jelenetekkel esetleg ütköző automatizmusok.

**Felhasználói működési döntés nem maradt nyitva:** a három jelenet szerepe, a teljes lekapcsolás, az elutasítás és a Fókusz alapértelmezés rögzített. A következő feladat a műszaki felmérés és az áttekinthető építési csomag elkészítése.

## 13. Megvalósítási előkészítés – 2026. október 12.

A felmérés és az offline csomag elkészült: [telepítési diff, ellenőrzések és jóváhagyandó műveletsor](iroda-voice-build/README.md). Élő fájlírás, service-hívás, profilváltás vagy újraindítás ebben az előkészítésben nem történt.

- Core 2026.10.1 RUNNING; az ATOM device/area-kötése igazolt: `564ea985ed3e46a3c36228492d08afa9`, `office`. A mai pipeline Cloud `hu-HU` STT/TTS, `NoemiNeural`, `conversation.openai_conversation`, `prefer_local_intents: true`.
- 451 közösen kitett Assist-entitás, köztük közvetlen irodai lámpák, régi jelenetek, kapcsolók és más helyiségek. A közös exposure-szűkítés más profilokat és az Assist MCP Servert is érintené. Ezért **B út** készül, külön `office_lighting` API-val, új AiLICE Iroda agenttel/profillal; nincs közös exposure-diff.
- A meglévő agent `gpt-4o-mini`, ajánlott modellbeállítások, `[assist]` API, alapértelmezett utasítás. Titokmentes beállításmásolat készült; kulcsot nem olvastunk vagy másoltunk. Az eredeti agent megmarad.
- Az élő config az igazolt `\\192.168.1.212\config` megosztás (`Z:`). A három jelenet a fájlban és a REST API-ban pontosan azonos. A helyi munkamappa régi konfigurációmásolatát nem használjuk telepítésre. A meglévő package-include töltheti be az új fájlt.
- A végrehajtás a HA saját Script motorjának négy privát, rögzített szekvenciájában történik; a tervezett publikus scriptentitás helyett ezek az ellenőrző adapteren belül maradnak. Az API csak `office_lighting_apply` és `office_lighting_status` eszközt ad. Nincs közvetlen entity/service/szín/fényerő paraméter.
- A bemenet, forrás, jelenetek teljes konfigurációja, lámpaelérhetőség, foglaltság, egyszeri kérésvégrehajtás és tényleges állapotegyezés ellenőrzött. A kék TableLED mai XY-állapota az ellenőrzővel egyezik; a Hue XY-toleranciájának fizikai igazolása még függő.
- A 10 offline teszt átment. A HA I/O szimulált; a valódi integrációbetöltés, natív sémavalidátor, OpenAI-értelmezés és ATOM-hangátvétel még nem igazolt. A statikus automation/script felmérés nem talált közvetlen célhivatkozást; dinamikus/Node-RED felülírás továbbra is átvételi kérdés.
- Telepítéshez öt új fájl és egy Core-újraindítás kell, majd az új agent/profil és az ATOM mindkét pipeline-választójának beállítása. A pontos sorrend a csomag README-jében szerepel. Fizikai lámpapróba külön jóváhagyási kör.

Az előkészítés bizonyítékai: audit (helyi, nem feltöltött forrás: `iroda-voice-build/audit.json`), élő fájlelőellenőrzés (helyi, nem feltöltött forrás: `iroda-voice-build/preflight.json`), régi agent beállítása (helyi, nem feltöltött forrás: `iroda-voice-build/previous-agent.json`), offline tesztek (helyi, nem feltöltött forrás: `iroda-voice-build/test_office.py`), fájljegyzék (helyi, nem feltöltött forrás: `iroda-voice-build/release.json`). A rendszer késznek minősítése továbbra is a 9–10. pont szerinti átvételtől függ.

## 14. Élő telepítés – 2026. október 12., 21:27–21:35

A felhasználó a konfigurációs műveletsort az aktuális beszélgetésben kifejezetten jóváhagyta. Az öt új fájl az igazolt élő megosztásra került; a Home Assistant konfigurációellenőrzése hibajelzés nélkül lefutott. Egy Core-újraindítás történt, az indulási marker változása és az új API-regisztráció is igazolja. Az újraindítási hívás időtúllépése miatt nem történt ismételt restart. Core 2026.10.1 RUNNING; office_lighting 0.1.0 telepítve, további restart-jelzés nincs.

Új agent: `conversation.openai_conversation_2` / AiLICE Iroda; új pipeline: `01m4rskdfxsgbjfwrhdx1zztkd` / AiLICE Iroda. A felületen ellenőrzött agent kizárólag az irodai API-t használja. Cloud magyar STT/TTS és Noemi hang maradt, helyi parancskezelési elsőbbség kikapcsolva. Az ATOM mindkét asszisztensválasztója AiLICE Iroda állapotú.

Az eredeti profilok, agent, globális preferred, közös exposure és a három jelenet megmaradtak. Mind az öt lámpa elérhető és a telepítés előtti állapottal egyezik. 0 rendszerértesítés, 0 aktív Repairs; a 8 korábbi mellőzött jelzés változatlan. Nem indult lámpavezérlő próba.

Részletek és hash-ek: [telepítési jegyzőkönyv](iroda-voice-build/README.md), gépi ellenőrzés (helyi, nem feltöltött forrás: `iroda-voice-build/installation-verification.json`), pipeline (helyi, nem feltöltött forrás: `iroda-voice-build/installed-profile.json`), profil képernyőképe (helyi, nem feltöltött forrás: `iroda-voice-build/installed-profile.png`).

**Hátralévő:** valódi OpenAI eszközkészlet/paraméterséma és mondatértelmezés próbája; öt lámpán a jóváhagyandó off → Fókusz → Pihenőfény → Esti hangulat → off kör; elutasító/tagadó/ismeretlen-forrás próbák; ATOM hang-, forráskontextus- és késleltetési átvétel a 9. pont szerint. A megoldás még nem tekinthető teljesen átvettnek.

## 15. Felhasználói hangpróbák – 2026. október 12.

Zoltán az aktuális beszélgetésben megerősítette: a leírt mondatokat és kissé eltérő megfogalmazásokat is kipróbálta; a világítás fel- és lekapcsolása helyes, a nem támogatott kérésekre megfelelő jelenet hiányát jelzi az asszisztens. A felhasználó szerint minden kipróbált parancs tökéletesen működik. A fizikai látvány/hangszórós válasz értékelése tulajdonosi visszajelzés.

A valódi **AiLICE Iroda** pipeline tíz megőrzött hangfutását csak olvasással kiolvastuk. Ezek 21:50–21:59 között történtek. Kilenc pozitív kérésnél az `office_lighting_apply` válasza `applied`, `verified: true`, és mind az öt lámpa ellenőrzött állapotát tartalmazza: Fókusz 3, Pihenőfény 2, Esti hangulat 3, teljes lekapcsolás 1. Egy részleges spotkérés elutasítást kapott; ahhoz nincs irodai eszközválasz a megőrzött futásban. Mind a tíz futás eljutott a TTS és run-end eseményig, pipeline-hiba nélkül.

Az általános felkapcsolás és „Erős fényt szeretnék” Fókuszt választott; „Pihenni szeretnék” és „Csak egy kis háttérfény kell” Pihenőfényt; „Hangulatvilágítás” és „Legyen színes hangulatvilágítás” Esti hangulatot. A kissé félrehallott „Kapcsuk fel az irodát” is a megfelelő Fókuszhoz jutott. A „Kapcsold fel csak az egyik sportot” felismert szöveghez az „Ehhez nincs megfelelő irodai jelenetem” válasz tartozik. A „sportot” STT-átirat, nem a teszt eredeti szándékának új értelmezése.

**Későbbi állapoteltérés:** a 21:59:03-as Esti hangulat alkalmazásakor a polcos LED on, fényerő 76, HS [310,100], Solid állapotban igazoltan megfelelt a jelenetnek. Ezután 22:00:00-kor off állapotra váltott, az eredeti hangparancstól eltérő, hitelesített HA-kontextussal. A pontos későbbi vezérlő/művelet nem azonosított; a hangparancs sikerét ez nem cáfolja, de a jelenet tartós megőrzése más vezérlésekkel együtt nem igazolt. Az asszisztens nem változtatott ezen a vezérlésen.

Az utóellenőrzéskor Core 2026.10.1 RUNNING; mindkét ATOM választó AiLICE Iroda; az öt lámpa elérhető; 0 rendszerértesítés és 0 aktív Repairs. A megőrzött futások a valódi eszközhívást, forráskorlát elfogadását, állapotellenőrzést és teljes STT → agent → TTS útvonalat igazolják a kipróbált pozitív esetekben.

**Lezárás és bizonyítási határ:** a kipróbált mindennapi hangvezérlés telepítése és felhasználói próbája sikeres. Nem állítunk teljes formális mátrixlefedettséget: a tagadás, ismeretlen forrás, already_matches/kézi eltérítés, minden mód három egymást követő ismétlése és a külön időmérések nem rendelkeznek teljes, tételes élő jegyzőkönyvvel. Az izolált backend-hiba/foglaltság/bemenetpróbák korábbi offline bizonyítékai megmaradnak. Az általános felhasználói sikerjelzésből nem gyártunk további konkrét tesztadatot. Új automatikus tesztkört a felhasználó saját próbái után nem indítottunk.

Bizonyítékok: hangfutások és valós eszközeredmények (helyi, nem feltöltött forrás: `iroda-voice-build/voice-observation.json`), felhasználói átvétel összesítése (helyi, nem feltöltött forrás: `iroda-voice-build/user-acceptance.json`), hangpróbák utáni rendszerállapot (helyi, nem feltöltött forrás: `iroda-voice-build/after-user-tests.json`).
