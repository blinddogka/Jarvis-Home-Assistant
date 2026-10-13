# Irodai fogyasztáslekérdezés és összehasonlítás – Jarvis / ATOM Echo

**Dátum:** 2026. október 12., Europe/Budapest.  
**Tulajdonos:** Zoltán, ZOLI_HOME.  
**Állapot:** elfogadott működési irány és Codexnek átadható építési terv; a fogyasztási hangképesség nincs megépítve vagy telepítve.  
**Első változat:** fogyasztás és összehasonlítás. Költségszámítás későbbi bővítés.  
**Ebben a munkamenetben:** helyi tervírás és csak olvasási HA-ellenőrzés. Élő fájlírás, service-hívás, profilváltás, konnektorkapcsolás vagy újraindítás nem történt.

## 1. Cél és rögzített felhasználói döntések

A meglévő ébresztés után Zoltán természetesen kérdezhet: „Mennyit fogyasztott ma az iroda?”, „És tegnap?”, „Ebben a hónapban?”, „Ma többet fogyasztott, mint tegnap?” A meglévő irodai ATOM Echo rövid magyar választ mond. Az OpenAI agent értelmezi a mondatot; a Home Assistant ellenőrzött adatból számolja az eredményt.

- A mérési cél az **Office Table irodai okoskonnektorra kötött fogyasztók**. Az „iroda”, „irodai konnektor” és „asztal” ehhez a mérőhöz rendelhető. Ez nem igazolja a teljes helyiség vagy a világítás fogyasztásának mérését.
- Első körben pillanatnyi teljesítmény, időszaki energia és összehasonlítás készül.
- Az elérhető régi adatokat is használjuk, de az elérhetőség és minőség alapján. Hiányzó múltat nem találunk ki.
- A meglévő irodai világítási hangvezérlés továbbra is működjön.
- A konnektort nem kapcsolgatjuk, és fogyasztási kérdés nem indíthat világítási műveletet.
- Költséghez már létezik `input_number.aram_ara_euro`; ezt az első változat nem használja számításra és nem módosítja.
- Az építést Codex végzi. Ez a terv nem élő telepítési jóváhagyás; a konkrét elkészült csomagot és műveletsort az építési beszélgetésben kell bemutatni és jóváhagyatni.

## 2. Meglévő rendszer és ellenőrzött adatok

| Tétel | Megállapítás | Bizonyítottság |
|---|---|---|
| Irodai hangeszköz | M5Stack ATOM Echo 4d2060, a meglévő AiLICE Iroda profil | Korábbi telepítési és felhasználói hangpróba-jegyzőkönyv; építéskor élőben újraellenőrizendő. |
| Conversation agent | `conversation.openai_conversation_2` / AiLICE Iroda | Korábbi jegyzőkönyv és az előző tervezési kör élő keresése. |
| Elkülönített API | `office_lighting`, jelenleg `office_lighting_apply` és `office_lighting_status` | Korábbi telepítési jegyzőkönyv és helyi implementáció. Az élő fájlverziót építés előtt össze kell hasonlítani. |
| Pillanatnyi teljesítmény | `sensor.smart_socket_2_power`, W, `device_class: power`, `state_class: measurement` | Most élőben ellenőrizve. 2026-10-12 22:38:42 budapesti szenzoridő: 20,2 W. Pillanatkép. |
| Energiaforrás-jelölt | `sensor.office_table_total_energy`, kWh, `device_class: energy`, `state_class: total_increasing` | Most élőben ellenőrizve. 22:32:46 budapesti szenzoridő: 0,03 kWh. A mérőhöz tartozás és az összesítés kezdete még nem igazolt. |
| Áramár-helper | `input_number.aram_ara_euro`, 0,16 €/kWh | Most élőben ellenőrizve; értéke később változhat. Nem rögzített tarifa a programban. |
| Régi Office Table entitások | `sensor.office_table_energy_meter`, `sensor.office_table_power_meter` | Az előző tervezési körben `unavailable`. Nem megbízható elsődleges források pusztán a nevük alapján. |
| PowUnifi | Másik mérő, a hálózati infrastruktúráé | Az irodai leltárban korábban helyesbített szerep. Nem helyettesítheti az irodai mérőt. |
| Előzmények és statisztika | A ténylegesen elérhető kezdődátum, időfelbontás, adathiány és forrásfolytonosság ismeretlen | A korábbi közvetlen WebSocket-felmérés időtúllépett; a jelen körben nincs új történeti felmérési eredmény. |

A 0,03 kWh **nem mai fogyasztási eredmény**: jelenlegi összesített szenzorállapot, ismeretlen kezdettel. Entitásnév vagy egy kis összesített érték alapján nem állapítható meg a fizikai mérő, a telepítés dátuma vagy az adatok teljessége.

Kapcsolódó dokumentumok: [irodai hangvezérlés és átvétel](IRODA_HANGVEZERLES_TERV.md), [telepített csomag jegyzőkönyve](iroda-voice-build/README.md), [irodai eszközleltár](IRODA_ESZKOZLISTA.md).

## 3. Kérdések és időszakok

| Kérés | Elvárt jelentés |
|---|---|
| „Mennyit fogyaszt most az iroda?” | Friss pillanatnyi teljesítmény W-ban. |
| „Mennyit fogyasztott ma?” | Helyi éjféltől a lekérdezés időpontjáig, kWh-ban; „ma eddig”. |
| „És tegnap?” / „Tegnapelőtt?” | A megjelölt teljes naptári nap. |
| „Ezen a héten?” | Helyi hétfő 00:00-tól mostanáig. |
| „Múlt héten?” | Előző hétfő 00:00-tól az aktuális hétfő 00:00-ig. |
| „Ebben a hónapban?” | Helyi hónapkezdet és most közötti időszak. |
| „Múlt hónapban?” | Az előző teljes naptári hónap. |
| „Idén?” / „Tavaly?” | Az adott naptári év, a jelen évnél mostanáig. |
| „Az elmúlt hét napban?” / „Az elmúlt 30 napban?” | Gördülő utolsó 168 / 720 óra; nem azonos a naptári héttel/hónappal. |
| „Október ötödikén?” | Konkrét naptári nap. Év nélkül a legutóbbi, nem jövőbeli előfordulás; a választott dátum szerepeljen a válaszban. |
| „Október 1-től 5-ig?” | Mindkét említett naptári napot beleértve; backendben október 1. 00:00–október 6. 00:00. |
| „Mennyi adatunk van?” | A támogatott források és ténylegesen elérhető időszakok, ismert hiányokkal. |
| „És tegnap?” egy irodai fogyasztási kérdés után | Az iroda és az energia-lekérdezés megmarad a friss beszélgetési kontextusban. |

Minden naptári határ `Europe/Budapest` időzónában értendő; az adatlekéréshez alakítsuk UTC-re. Fél-nyílt intervallumokat használjunk: `[kezdőidő, záróidő)`. A téli/nyári időszámítás miatt egy naptári nap lehet 23 vagy 25 órás. A backend adja a hiteles jelenlegi időt és az értelmezett határokat; az AI ne a saját órájából induljon ki.

Fordított intervallum, bizonytalan dátum vagy tisztázatlan viszonyítás esetén rövid visszakérdezés kell. Jövőbeli időszakra nincs mért fogyasztás; nincs automatikus előrejelzés. A napi/heti/havi alapkérdésekhez ne kérjen feleslegesen pontosítást.

## 4. Összehasonlítás

- **Kifejezett időszakok:** mindkét időszak saját fogyasztása, különbség kWh-ban, és ha értelmezhető, százalékos eltérés. A backend számol: `A - B`, illetve `(A - B) / B * 100`.
- **„Ma több, mint tegnap?”:** alapból ma eddig kontra teljes tegnapi nap. A válasz ezt kimondja, nem nevezi azonos hosszúságú összehasonlításnak. Példa: „Ma eddig kevesebb fogyott, mint tegnap egész nap.”
- **„Tegnap ilyenkorig?”:** tegnap éjféltől az azonos helyi időpontig. Az időátállítási eltérést a backend kezelje; nem létező/kétszer előforduló helyi időre dokumentált szabály vagy pontosítás kell.
- **„Ezt a hónapot a múlt hónappal”**: jelen hónap eddig és előző teljes hónap; a folyamatban lévő hónap megjelölése kötelező. Az „azonos időszakban” kiegészítésnél az előző hónap azonos napjáig/időpontjáig, szükség esetén a rövidebb hónap végéig számoljon, és mondja meg a határokat.
- Ha a viszonyítási érték nulla, százalékot ne adjon; az abszolút eltérést és a nulla kiindulást mondja el. Mindkettő nulla: nincs eltérés.
- Hiányos időszakokat ne rangsoroljon feltétel nélkül. Az elérhető részösszegeket megadhatja, de a teljes időszakok összehasonlítását utasítsa el vagy külön kérésre egy közös, igazoltan lefedett intervallumra szűkítse.

## 5. Kötelező felmérés az építés elején

1. Olvasd el az `AGENTS.md` és a Home Assistant Operator skill szabályait. Használd a meglévő titokforrást, titkok kiírása vagy másolása nélkül.
2. Ellenőrizd az élő agentet, pipeline-t, ATOM device/area-kötést, API-eszközkészletet és aktuális utasítást. Az előző világítási siker nem bizonyítja a mai teljes konfigurációt.
3. Élő entity/device registry és integrációadat alapján igazold a `sensor.smart_socket_2_power` és az energiaforrás-jelölt fizikai mérőhöz tartozását. Azonos név nem elég; régi vagy párhuzamos integrációból származó mérők összekeverése tilos.
4. Az energiaforrásnál mérd fel a forrástípust: eszköz saját számlálója vagy HA által számított integrál; reset-viselkedés, felbontás, frissítési gyakoriság, visszaállítás és elérhetőség. A 0,01 kWh lépcsőjű adatból ne ígérj ennél finomabb mérési pontosságot.
5. Lekérdezhető history, rövid és hosszú távú Recorder-statisztika, meglévő Utility Meter és – ha releváns és hozzáférhető – korábbi InfluxDB-adat felmérése. Adatbázis-hitelesítést ne írj ki. Más tároló használata csak igazolt mérőazonosság és időbélyeg-kezelés mellett.
6. Készíts titokmentes adatlefedettségi jelentést: első/utolsó használható időpont, felbontás, teljes naptári időszakok, hiányok, resetek, forrásváltások. A nyers előzmények megőrzése és a hosszú távú statisztika elérhetősége külön adat.
7. Ha az elsődleges kWh-forrás nem igazolható vagy hibás, ne használd úgy, mintha működne. Készíts konkrét alternatívát a wattos forrásból, a korábbi adatok korlátaival.

A felmérés eredménye zárja le a forrásválasztást és a támogatható dátumtartományt. Nem kell újra megkérdezni Zoltántól a már elfogadott működési döntéseket.

## 6. Javasolt adatkezelés

**Elsődleges út:** igazolt, helyes összesített kWh-forrás + Recorder-statisztika. Az időszaki fogyasztást a HA reseteket kezelő felhalmozott statisztikai értékeiből vagy ellenőrzött számlálóváltozásaiból számoljuk. A pillanatnyi `total_increasing` állapot nem egyenlő a Recorder `sum` értékével; reseten át a két végpont nyers kivonása hibás lehet. A határminták, bucketek és a jelenlegi még nyitott statisztikai időszak kezelését a tényleges Core API-val kell igazolni.

**Jövőbeni kényelmes összesítés:** szükség esetén napi, heti, havi és éves Utility Meter az igazolt energiaforrásból; meglévő megfelelő helper újrafelhasználható. Javasolt, ütközésellenőrzés utáni nevek: `sensor.iroda_fogyasztas_napi`, `_heti`, `_havi`, `_eves`. Az előző lezárt ciklus értéke használható a tegnapi/előző időszaki kérdésekhez, ha teljes ciklus igazolt. Az első ciklus részleges; egy frissen létrehozott helper nem tölti vissza automatikusan a múltat. [Utility Meter](https://www.home-assistant.io/integrations/utility_meter/)

**Tartalék út:** ha nincs megfelelő energiaforrás, a `sensor.smart_socket_2_power` adataiból Integral helper számíthat kWh-t. A módszert a mintaadási és fogyasztási viselkedés alapján válasszuk; ritkán frissülő, tartósan állandó teljesítménynél vizsgálandó a `left` módszer és például 5 perces `max_sub_interval`. A beállítás végleges értéke az audit és offline próba eredménye legyen. Ez számított energia, a mintavételezés miatt becslési hibával. [Integral](https://www.home-assistant.io/integrations/integration/)

Meglévő wattos history-ból visszamenőleges integrálás csak elegendő mintával, határadatokkal és dokumentált hiánykezeléssel készülhet; az eredmény becslés. Órás átlagteljesítményből számolt energia nem válik eszköz által közvetlenül mért kWh-adattá. Új helper jelenlegi értékét ne kalibráljuk egy kitalált múltra; nincs első változatos Recorder-import vagy régi statisztika átírása.

**Adatminőség:** külön mező legyen a kért időszak lezártsága, az adatlefedettség és a mérési/számítási módszer. „Ma eddig” lehet teljesen lefedett aktuális időszak; ez nem adathiány. Az `unknown` / `unavailable` nem nulla. Eszközoldali folytonos számlálónál egy kommunikációs kiesés után az összesített növekmény visszanyerhető lehet, de a kiesésen belüli napi/időszaki eloszlás nem feltétlenül. A két esetet külön kezeljük.

Válaszminőségek: `complete`, `partial`, `no_data`, `unavailable`; mellettük módszer: `device_energy` vagy `power_integral` / `historical_estimate`. Részleges eredménynél kötelező az igazolt részintervallum vagy részek és az ismert hiány megadása. Érvénytelen kérés és backendhiba külön státusz. Lefedettségi százalék csak számítható, igazolt szabályból adható.

Az érvényes nulla megkülönböztethető legyen a hiányzó adattól. Kerekítés csak a végén; számítás belső pontossággal. Pillanatnyi teljesítmény frissességét ne kizárólag `last_changed` alapján állapítsuk meg: az állandó fogyasztás is lehet érvényes. Forráselérhetőség és igazolt jelentési gyakoriság alapján jelöljük az elavult adatot.

## 7. Illesztés a meglévő irodai asszisztenshez

A telepített, elkülönített irodai API kapjon fogyasztási olvasó eszközöket. A meglévő világítási műveleti és forráskorlát maradjon érvényben. Nem szükséges új Alexa-, Jev- vagy Node-RED-ág, általános Assist API vagy közös exposure-bővítés. A Home Assistant támogat saját LLM API-eszközöket. [HA LLM API](https://developers.home-assistant.io/docs/core/llm/)

Javasolt eszközök, véglegesítés a telepített Core sémájához:

| Eszköz | Feladat és bemenet |
|---|---|
| `office_energy_status` | Paraméter nélkül: friss W, hiteles idő, energiaforrás és adatelérhetőség. |
| `office_energy_query` | Egy rögzített időszakkulcs vagy ellenőrzött dátumtartomány fogyasztása. |
| `office_energy_compare` | Két ellenőrzött időszak és opcionális, rögzített összehasonlítási mód; backend számolja az eltérést. |

Az időszakséma kezelje a 3. pontban felsorolt neveket és dátumokat, de ne engedjen tetszőleges entity ID-t, SQL-t, fájlutat, service-nevet vagy forrásválasztást. Ismeretlen/extra mező, nem véges szám és hibás dátum elutasítandó. A két leírásmód – időszakkulcs és dátumtartomány – legyen egyértelmű, ne ütközhessen. A jelenlegi ATOM-forrásellenőrzés és a read-only tool-annotáció is maradjon meg.

A lekérdezések aszinkron, dokumentált HA API-val fussanak; ne blokkolják az event loopot és ne írjanak az adatbázisba. Hosszú időszaknál összesített lekérés és korlátozott darabolás kell, dokumentált timeouttal. Az AI csak az összefoglaló eredményt kapja, nyers többéves mintasort nem. A tényleges legrégebbi adatig lehessen kérdezni; a terhelési korlátot ne rejtsük el hamis „nincs adat” válasszal.

Az eszközeredmény legalább: mérési cél, státusz, W vagy kWh érték, kérés és tényleges lefedettség időhatárai, időzóna, módszer, forrás, lekérdezés/frissesség időpontja, rövid magyar üzenet. Összehasonlításnál mindkét alapérték és minőség, különbség, nullable százalék és az eltérő időhossz figyelmeztetése is legyen benne. A backend állítsa elő a számszerű magyar üzenetet, az AI ne találjon ki számot vagy végezzen külön számítást.

Az agent utasítása és az API promptja a „kizárólag világítás” megfogalmazás helyett tegye lehetővé az irodai fogyasztás olvasását is. A meglévő világítási kérések jelentését és engedélylistáját ne módosítsa. Más helyiség vagy konnektorkapcsolási kérés továbbra sem válik engedett műveletté. Egy tisztán fogyasztási kérdéshez nulla `office_lighting_apply` hívás tartozzon.

A beszélgetési folytatás az aktuális conversation ID-n belül használható. ATOM-on valódi hangpróba kell annak igazolására, hogy az „És tegnap?” ugyanahhoz a beszélgetéshez jut-e. Ha a hangeszköz minden ébresztéskor új beszélgetést kezd, az új kérdésben szereplő „tegnap” az irodai profilban önálló energia-lekérdezésként értelmezhető; kétértelmű „És ahhoz képest?” esetén visszakérdezés kell. Ne ígérj igazolatlan többmenetes hangmemóriát.

## 8. Hangválaszok

Alapból egy-két rövid mondat, magyar szám- és mértékegység-kiejtéssel. A bizonytalanságot ne rejtse el. Az alábbi számok **szemléltető példák, nem élő mérési eredmények**:

- „Az irodai konnektor most 42 wattot vesz fel.”
- „Az irodai konnektor ma eddig 0,84 kilowattórát fogyasztott.”
- „Tegnap 1,12 kilowattóra fogyott, 0,28-cal több, mint ma eddig. A mai nap még tart.”
- „Ebből a hónapból csak október 12-től van adat; azóta 0,84 kilowattóra fogyott.”
- „Erre a napra nincs fogyasztási adatom.”
- „Ez a teljesítményadatokból számított becslés.”
- „Az időszakok adatai hiányosak, ezért nem tudom megbízhatóan összehasonlítani őket.”

A válasz ne mondja az egész iroda teljes fogyasztását mérő eredménynek azt, ami csak az asztali konnektor adata. €/kWh, euróösszeg és megtakarítási jóslat nem kerül az első változat válaszaiba.

## 9. Későbbi költségbővítés

Forrás: **`input_number.aram_ara_euro`**. Most igazolt egység: €/kWh, pillanatnyi érték: 0,16. Későbbi számításban a friss helperértéket kell olvasni, nem a 0,16-ot beégetni. Képlet: igazolt kWh × €/kWh. Az AI nem módosíthatja az árat.

A mai helperérték nem bizonyít korábbi tarifát. Ha nincs tarifatörténet, a későbbi régi időszaki költség csak „a most beállított árral számolva” becslés lehet. A helper validálása, tarifatörténet és költséghangkérdések külön bővítési feladatok; ebben az első csomagban nem készülnek el.

## 10. Codex építési és telepítési sorrend

1. Végezd el az 5. pont szerinti csak olvasási felmérést. Rögzítsd a választott forrást, adathorizontot, minőségi és összehasonlítási szabályokat.
2. Készíts a workspace-ben külön, offline csomagot, például `docs/iroda-energy-build/` alatt: adatkezelő modul, meglévő API-hoz szükséges célzott diff, frissített agent-utasítás, esetleges helper/package-javaslat, telepítési README és tesztek. A korábbi telepített release és bizonyítékai ne íródjanak felül.
3. Végezz a következő pont szerinti érdemi számítási és integrációs teszteket; ellenőrizd a tényleges Core-verzió API-jait. A helyi régi konfigurációmásolat nem automatikusan élő telepítési forrás.
4. Mutasd be a konkrét élő fájl-/helper-/agent-/API-diffet, a forrás-hozzárendelést, az adatkorlátokat, a betöltési módot és várható kiesést. Anyagi konfigurációmódosításhoz legyen visszaállítható mentés. Az API ID átnevezése ne legyen szükségtelen alapértelmezés, mert profilhivatkozást törhet.
5. Kérd a konkrét műveletsor aktuális, kifejezett jóváhagyását az `AGENTS.md` szerint. Konfigurációellenőrzési service-hívás és teszt-conversation-hívás is előre szerepeljen a jóváhagyandó listán. A terv elfogadása és a korábbi világítási telepítés jóváhagyása nem helyettesíti ezt.
6. Csak jóváhagyás után telepíts, ellenőrizz, és végezd el az előre egyeztetett reloadot vagy Core-újraindítást. Újraindítás nélkül ne állítsd aktívnak a még be nem töltött kódot. OS-reboot nem automatikus része a munkának.
7. Utána ellenőrizd: HA RUNNING, új eszközök regisztráltak, agent megfelelő API-val működik, helperszenzorok a jó forrásból számolnak, rendszerértesítések és Repairs, szükséges további restart. A fogyasztási kérdések nem okoznak kapcsolást.
8. Végezd el a jóváhagyott funkcionális próbákat és a felhasználói ATOM-hangátvételt. A világítás regressziós kapcsolási próbája külön, megnevezett fizikai műveletsor és jóváhagyás; offline regresszió korábban elvégezhető.
9. Frissítsd ezt a tervet a tényleges forrásokkal, létrejött azonosítókkal, lefedettséggel, telepítési és próbajegyzőkönyvvel, fennmaradó korlátokkal. Ne minősítsd átvettnek pusztán az új eszközök létezése alapján.

Visszaállítás: a mentett konkrét fájlok és agent-utasítás célzott visszaállítása; az eredeti világítási csomag és API-kontraktus megőrzése. Új helper vagy statisztikai adat törlése nem automatikus visszaállítási lépés. A visszaállítás és esetleges reload/restart külön élő műveletként jóváhagyandó és ellenőrizendő.

## 11. Ellenőrzés és átvétel

| Próba | Elvárt eredmény |
|---|---|
| Most, ma, tegnap, tegnapelőtt, hét, hónap, év, gördülő időszak és konkrét dátum | Helyes forrás, W/kWh, időhatár és folyamatban lévő időszak megjelölése. |
| Hónap-/évhatár, szökőnap, 23/25 órás nap, inkluzív dátumtartomány | Nincs elcsúszott nap, duplázott bucket vagy elveszett napvégi fogyasztás. |
| Összesített számláló resetje, forrásváltás, hiányzó határminta, kerekítési lépcső | Nincs negatív fogyasztás vagy hamis teljes lefedettség; megfelelő hiba/részleges/becsült eredmény. |
| Mai nyitott statisztikai bucket és utility meter első ciklusa | A friss fogyasztás nem vész el és az első részidőszak nem válik teljes nappá/hónappá. |
| Azonos időpontig összehasonlítás, eltérő hónaphossz | Hiteles, kimondott összehasonlítási határok. |
| Nulla, nullás viszonyítás, hiányzó adat, unavailable, timeout | Nulla és adatnélküliség külön; nincs nullával osztás, kitalált eredmény vagy végtelen várakozás. |
| Minden támogatott fogyasztási mondat és „És tegnap?” ATOM-on | Helyes felismerés/eszközhívás/hangválasz, dokumentált beszélgetési kontextus. |
| Fogyasztási kérdés mellett lámpák és konnektor | Nincs apply/service kapcsolási hívás a kérdés hatására. A megfigyelt külső automatizálási változást ne minősítsük önmagában a kérdés mellékhatásának. |
| Más mérő, extra paraméter, tetszőleges entity/service/SQL kérés, ismeretlen forrás | Rögzített mérő és forráskorlát nem kerülhető meg. |
| Meglévő világítási funkció | Offline regresszió sikeres; jóváhagyott valódi hangpróba eredménye rögzített. |

A számításokat kézzel meghatározott, független tesztmintákkal ellenőrizd, ne a megvalósítás visszamásolásával. Élő eredménynél ugyanazon időhatárokra és mértékegységre hasonlítsd a HA history/statisztika felületet és az eszközeredményt. A kerekítési és mintavételi tolerancia legyen dokumentált. Hibákat offline szimulálj; ne kapcsold le tesztként a konnektort vagy a hálózatot.

Hangpróba-jegyzőkönyv: felismert szöveg, kiválasztott időszakok, eszközhívás és eredmény, bemondott válasz, beszéd vége → válasz késleltetés. Teljes hangfelvétel vagy titok nem szükséges. Az eszközhívás és a tényleges ATOM-hangválasz külön bizonyítási lépés.

Késznek akkor minősíthető, ha a támogatott kérdések és összehasonlítások ellenőrzött adatra épülnek; a múlt elérhetősége ismert; hiány/becslés korrektül elhangzik; a fogyasztási kérdések nem kapcsolnak; a meglévő világítás megmarad; a telepítés és a felhasználói hangpróba igazolt. Adathiány mellett a működés átvehető korrekt „nincs/részleges adat” válasszal, de a hiányzó múlt nem jelenthető elkészült mérési képességként.

## 12. Másik Codex-beszélgetésnek átadható indító kérés

```text
Valósítsd meg a Jarvis irodai fogyasztáslekérdezését és összehasonlítását
a következő terv alapján:
C:\ClaudeCode\HomeAssistant\docs\IRODA_FOGYASZTAS_HANGVEZERLES_TERV.md

Először olvasd el az AGENTS.md fájlt, a Home Assistant Operator skillt,
valamint az irodai hangvezérlés telepítési és átvételi dokumentumait.
A meglévő ATOM Echo / AiLICE Iroda és az elkülönített office_lighting API
maradjon a hangútvonal. A világítás működését őrizd meg.

Kezdj csak olvasási élő felméréssel. Igazold, melyik kWh-forrás tartozik
a sensor.smart_socket_2_power irodai konnektorhoz, és meddig vannak
használható előzmények/statisztikák. A sensor.office_table_total_energy
csak jelölt, amíg ezt nem bizonyítottad. PowUnifi másik mérő.

Készíts offline, ellenőrzött építési csomagot és érdemi számítási teszteket.
Támogasd a terv időszakait, a dátumokat, az összehasonlítást és a rövid
magyar hangválaszt. A számítást a backend végezze. Az adathiányt,
becslést, első részleges ciklust és eltérő hosszúságú időszakokat jelezd.
Fogyasztási kérdés nem indíthat kapcsolást.

Első körben nincs költségszámítás. A meglévő
input_number.aram_ara_euro helper későbbi bővítéshez rendelkezésre áll;
most ne módosítsd, és ne égess be áramárat.

Az elkészült csomag és tesztek után mutasd be a konkrét élő diffet,
mentést, ellenőrzési, betöltési és próbamenetet. Az élő fájlírás,
service-hívás, agentmódosítás és reload/restart előtt kérd a jelen
beszélgetésben az AGENTS.md szerinti pontos jóváhagyást.
Utána telepíts és ellenőrizz; a valódi ATOM-hangpróbát a felhasználóval
végezd el, majd frissítsd a tervet a bizonyítékokkal és korlátokkal.
```

## 13. Források és változásnapló

A jelen terv helyi tényállításainak forrásai az élő csak olvasási entitáslekérdezések és a külön megjelölt korábbi telepítési dokumentumok. A hivatalos forrásokat 2026. október 12-én ellenőriztük; építéskor a tényleges Core-verzió implementációja és sémái mérvadók.

- [Home Assistant Utility Meter](https://www.home-assistant.io/integrations/utility_meter/) – ciklusok, előző ciklus, első részleges időszak.
- [Home Assistant Integral](https://www.home-assistant.io/integrations/integration/) – W-ból számított kWh és mintavételi korlátok.
- [Home Assistant Recorder](https://www.home-assistant.io/integrations/recorder/) – history és statisztikai tárolás.
- [Home Assistant LLM API](https://developers.home-assistant.io/docs/core/llm/) – elkülönített agent-eszközök.

| Dátum | Változás |
|---|---|
| 2026-10-12 | Zoltán döntése alapján első kör: fogyasztás és összehasonlítás; áramár-helper feljegyezve későbbre. Élő W-/kWh-jelölt-/árhelper-ellenőrzés, működési és Codex építési terv elkészítve. Élő telepítés nem történt. |

**Nyitott műszaki adatok:** kWh-jelölt mérőazonossága és számlálótípusa, legrégebbi használható adatok és hiányok, tényleges Core/API-verzió, aktuális agent-utasítás és eszközkészlet, ATOM többmenetes beszélgetési viselkedése. Ezeket a következő építési felmérés zárja le.

## 14. Offline megvalósítás és felmérés – 2026. október 13.

**Az offline csomag elkészült; élő telepítés és fogyasztási hangátvétel még nem történt.** Részletes csomag, korlátok és pontos jóváhagyandó műveletsor: [iroda-energy-build/README.md](iroda-energy-build/README.md). Az új komponens tervezett verziója 0.2.0; az élő világítási csomag továbbra is 0.1.0.

- A két elsődleges szenzor ugyanahhoz a Tuya SP112 konnektorhoz tartozik, azonos device/config-entry és Tuya eszközazonosító alapján. A SmartThings Office Table külön bejegyzés, nem kerül összevonásra.
- A kWh-jelölt növekményes Tuya-adat helyi összesítése, újratöltéskor nullázódhat. Recorder-sum alapján számolunk, nem nyers számlálóvégek kivonásával. 2025 novemberétől vannak energiastatisztikák, de a régi adatok között jelentős eltérés és 2026 júliusában befagyás is látszott.
- Órás teljesítményadat 2023-03-30 14:00-tól, energiaadat 2025-11-15 19:00-tól érhető el budapesti időben. A 2026-10-13 01:59-es audit 19 teljesítmény- és 4 energiastatisztikai kiesést rögzít; a részletes időhatárok a csomag audit.json fájljában vannak.
- Zoltán a felmérés után megerősítette: régi/megbízhatatlan kWh-időszakhoz kimondott wattos becslés kell; mostanáig tartó kérdésekhez szintén friss, kimondott becslés. Lezárt, órára illeszkedő időszakra 2026-04-01-től napi minőségi ellenőrzés után használható energiaadat. Küszöb: max(0,03 kWh; wattos becslés 15%-a), teljes napnyi szükséges bucketekkel. Ez nem mérőhitelesítési pontosság.
- Új energy status/query/compare eszközök, szigorú időszak-/dátumséma, reset/adathiány-kezelés, magyar backendüzenet, azonos helyi időpontig összehasonlítás, per-request kapcsolási tiltás és Recorder-executor készültek. API ID és hangútvonal változatlan. Az eredeti executor.py és policy.py byteazonos.
- **38 offline teszt sikeres**, benne 10 világítási regresszió, 23/25 órás nap, időátállítási pontosítás, nullázódás, befagyás, hiányzó határadat, valódi nulla, régi becslés, nyers/stat. dupla számítás kizárása, injekció, forráshamisítás, chatlog-illesztés, frissesség és időtúllépés utáni terheléskorlát. HA I/O szimulált; ez nem élő integrációbetöltési vagy ATOM-átvételi bizonyíték.
- A csak olvasással mentett napi mintán az offline adapter eredménye a független Recorder-sum különbséggel egyezett. A konkrét mérési minták helyben maradnak; az ellenőrzés nem igazolja a fizikai mérés pontosságát.
- A telepítő csak olvasó előnézete sikeres: két meglévő fájl cseréje és négy új modul kerülne a live custom_components/office_lighting alá. A régi végrehajtó, policy és package fájl megmarad; nincs új helper vagy költségszámítás.
- Mai eltérés a történeti dokumentumhoz képest: HA-időzóna Europe/Vienna; a globális preferred már AiLICE Iroda. Ezeket nem írjuk át. Két rövid egymást követő ATOM-futás közös conversation ID-t használt, de a fogyasztási „És tegnap?” valódi hangpróbája még függő.

Hátralévő, külön aktuális jóváhagyás után: a hat fájl célzott mentése/telepítése, homeassistant.check_config, egyszeri homeassistant.restart, betöltés és Repairs/értesítések/restartigény ellenőrzése, AiLICE Iroda promptcsere, három csak fogyasztási conversation.process funkcionális próba, majd tulajdonosi ATOM-hangátvétel. Fizikai világítási regresszió külön jóváhagyási kör. A jelen munkában élő service-hívás, konfigurációírás, agentmódosítás vagy újraindítás nem történt.

## 15. Élő telepítés és funkcionális próbák – 2026. október 13.

**Telepítve és aktív: office_lighting 0.2.0. Tulajdonosi ATOM-hangátvétel még szükséges.**

Zoltán a jelen beszélgetésben jóváhagyta a pontos telepítési műveletsort, majd az automatikus ellenőrzés kezdeti adatküldési elutasítása után külön engedélyezte a fogyasztási tesztadatok meglévő OpenAI szolgáltatáshoz küldését. A hat fájl mentéssel és hash-ellenőrzéssel települt; a konfigurációellenőrzés után egy Core-restart történt. A restart-hívás időtúllépése miatt nem ismételtük: a változó indulási marker és az aktív 0.2.0 runtime igazolja a sikert. Core 2026.10.1 RUNNING.

A HA hivatalos konfigurációs flow-jával frissült az AiLICE Iroda prompt; végső szövegegyezése visszaolvasott. API ID office_lighting, modell gpt-4o-mini, hangprofil és ATOM-választók változatlanok. A próba az összehasonlítás hangszövegéből kihagyott minősítést tárt fel; a prompt pontosítása után kötelező compare-hívás és a teljes backend message szó szerinti visszamondása igazolt.

Három elfogadott funkcionális kérdés: pillanatnyi teljesítmény, teljes tegnapi fogyasztás és ma eddig kontra teljes tegnap összehasonlítás. A végső válasz a becslést és az eltérő időhosszt jelölte. A közvetlen energiaérték és a wattos becslés eltérhet; ez dokumentált működés. A tényleges mérési értékek helyben maradnak.

Nulla lighting apply a fogyasztási próbákban. Az öt lámpa és a két konnektorkapcsoló állapota/attribútumai megmaradtak. 0 értesítés, 0 aktív Repairs; a 8 korábbi mellőzött jelzés változatlan. A Core-felületeken nincs további restartjelzés; OS-reboot nem történt. A közvetlen Supervisor info olvasása nem elérhető, ezért teljes Supervisor-/OS-egészség nem igazolt ebben a körben.

Részletes jegyzőkönyv és mentési hely: [telepítési csomag](iroda-energy-build/README.md). Gépi bizonyíték: telepítési összesítés (helyi, nem feltöltött forrás: `iroda-energy-build/deployment-summary.json`), funkcionális ellenőrzés (helyi, nem feltöltött forrás: `iroda-energy-build/functional-verification.json`). **Hátralévő:** a tulajdonos valódi ATOM-hangpróbája (felismerés, hangszórós válasz, „És tegnap?”), majd a felhasználói átvétel rögzítése. Fizikai világítási regressziós kapcsolás nem történt.
