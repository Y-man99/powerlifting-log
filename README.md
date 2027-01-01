# Powerlifting-logg

En träningslogg för styrkelyft som körs som webbapp (PWA) i mobilen. Den fungerar
offline, och all data sparas lokalt på telefonen. Det finns ingen inloggning, ingen
server och ingen spårning.

- Fungerar på iPhone och Android, och i datorns webbläsare.
- Läggs till på hemskärmen och öppnas då i helskärm som en vanlig app.
- Kräver inget Apple Developer-konto och har ingen utgångstid.

**Status:** Fas 1–3 är klara: övningar, pass, snabb setinmatning, historik,
export/import, träningsprogram och analys (e1RM, grafer, personliga rekord och CSV-export).

---

## Innehåll

1. [Köra appen under utveckling](#1-köra-appen-under-utveckling)
2. [Publicera på GitHub Pages](#2-publicera-på-github-pages)
3. [Installera på iPhone](#3-installera-på-iphone)
4. [Installera på Android](#4-installera-på-android)
5. [Flytta data mellan telefoner (export/import)](#5-flytta-data-mellan-telefoner-exportimport)
   - [Träningsprogram](#träningsprogram)
   - [Förra gången](#förra-gången)
   - [En övnings alla tillfällen](#en-övnings-alla-tillfällen)
   - [Ändra passets tid](#ändra-passets-tid)
   - [Planera fram till tävling](#planera-fram-till-tävling)
   - [Viktförslag från RPE](#viktförslag-från-rpe)
   - [Unilaterala övningar](#unilaterala-övningar)
   - [Analys](#analys)
   - [CSV till Excel](#csv-till-excel)
6. [Viktigt om din data](#6-viktigt-om-din-data)
7. [För utvecklaren: struktur, tester och migreringar](#7-för-utvecklaren)

---

## 1. Köra appen under utveckling

Du behöver [Node.js](https://nodejs.org/) version 22 eller senare (LTS-versionen rekommenderas).

```bash
npm install
npm run dev
```

Öppna sedan <http://localhost:5173> i datorns webbläsare. Ändringar i koden syns direkt.

### Testa på iPhonen under utveckling

1. Datorn och telefonen ska vara på samma wifi.
2. Starta servern så att den syns på nätverket:
   ```bash
   npm run dev -- --host
   ```
3. Terminalen visar en adress, till exempel `http://192.168.1.23:5173`. Öppna den i Safari på telefonen.
   Om Windows frågar om brandväggen, tillåt åtkomst för privata nätverk.

Det här är bara till för att testa. Data som du loggar via datorns adress hamnar på en
annan "plats" än den publicerade appen och följer inte med dit. Offline-läget fungerar
inte heller över `http://` med IP-adress. Använd den publicerade versionen (avsnitt 2)
för riktig träning.

### Kommandon

| Kommando | Vad det gör |
|---|---|
| `npm run dev` | Startar utvecklingsservern |
| `npm test` | Kör enhetstesterna (Vitest) |
| `npm run typecheck` | Kontrollerar typerna (`tsc --noEmit`) |
| `npm run lint` | Kör ESLint |
| `npm run build` | Typkontroll och produktionsbygge till `dist/` |
| `npm run preview` | Kör det färdiga bygget lokalt |
| `npm run icons` | Skapar om appikonerna i `public/` |

---

## 2. Publicera på GitHub Pages

Det är gratis. Med ett gratiskonto måste repot vara **publikt**. Koden syns då för alla,
men din träningsdata gör det inte, eftersom den bara finns i din telefon.

### Första gången

1. Skapa ett konto på <https://github.com> om du inte har ett.
2. Skapa ett nytt, publikt repository som heter `powerlifting-log`. Lägg inte till någon README.
3. Kör i projektmappen och byt `<användarnamn>` mot ditt GitHub-namn:
   ```bash
   git init
   git add .
   git commit -m "Fas 1: MVP"
   git branch -M main
   git remote add origin https://github.com/<användarnamn>/powerlifting-log.git
   git push -u origin main
   ```
4. På GitHub: gå till **Settings → Pages** och välj **GitHub Actions** under *Build and deployment → Source*.
5. Gå till fliken **Actions** och vänta tills körningen "Publicera på GitHub Pages" är grön.
   Om den hann starta innan du gjorde steg 4 kan du köra om den.

Appen ligger nu på:

```
https://<användarnamn>.github.io/powerlifting-log/
```

### Uppdateringar

Varje gång du gör `git push` till `main` bygger och publicerar GitHub appen automatiskt.
Innan något publiceras körs lint och tester. Om något går sönder publiceras ingenting.

Telefonen hämtar den nya versionen i bakgrunden nästa gång appen öppnas. Ibland behöver
du stänga och öppna appen en gång till innan ändringen syns.

---

## 3. Installera på iPhone

1. Öppna `https://<användarnamn>.github.io/powerlifting-log/` i **Safari**.
2. Tryck på **Dela** (fyrkanten med pil uppåt).
3. Välj **Lägg till på hemskärmen** och tryck **Lägg till**.
4. Öppna appen via ikonen på hemskärmen, inte via Safari. Då körs den i helskärm,
   fungerar offline och får behålla sin data.

## 4. Installera på Android

1. Öppna samma adress i **Chrome**.
2. Tryck på **⋮** och välj **Installera app** (eller **Lägg till på startskärmen**).
3. Öppna appen via ikonen.

---

## 5. Flytta data mellan telefoner (export/import)

Exportfilen är en vanlig JSON-fil som fungerar på alla plattformar. Du kan exportera från
iPhone och importera på Android, eller tvärtom.

**På den gamla telefonen:**

1. Öppna appen och välj **Mer → Export och import**.
2. Tryck **Dela / spara i Filer** och spara filen där du kommer åt den från den nya
   telefonen, till exempel iCloud Drive, Google Drive, mejl eller AirDrop.

**På den nya telefonen:**

1. Installera appen enligt avsnitt 3 eller 4.
2. Gå till **Mer → Export och import → Välj fil…** och välj exportfilen.
3. Appen kontrollerar filen och visar vad den innehåller. Tryck **Ersätt all data med filen**.

Vid import ersätts **all** data i appen med filens innehåll. Innan dess sparas
automatiskt en säkerhetskopia av den data som fanns. De fem senaste kopiorna finns under
*Automatiska säkerhetskopior* och kan återställas eller sparas som fil.

Filer som inte är giltiga exportfiler avvisas innan något skrivs till databasen.
Det gäller också filer som är trasiga eller kommer från en nyare version av appen.
Filer från äldre versioner av appen uppgraderas automatiskt vid import.

### Träningsprogram

Ett program är en följd av dagar: Dag 1, Dag 2, Dag 3 … En dag utan övningar är en
vilodag. När du aktiverar programmet väljer du vilket datum Dag 1 infaller, och sedan
hamnar varje dag på nästa datum. Bara ett program kan vara aktivt åt gången.

1. **Program → + Nytt.** Programmet får en tom vecka (dag 1–7).
2. Tryck på en dag och lägg till övningar. Varje övning har en eller flera rader, till
   exempel `1 × 1 @ RPE 8` och sedan `4 × 4 · −10 %`. Vikten kan vara tom, fast (kg),
   en procentsats (du bestämmer själv vad den är procent av) eller relativ till raden ovanför.
   Antal set och reps kan vara ett intervall: kryssa i **Intervall** för t.ex. `3–4 × 8–10`.
   När passet startar skapas det lägre antalet set (lägg till fler med **+ Set**) och det
   lägre antalet reps föreslås.
3. **Fler val → Duplicera vecka 1 …** och välj antal kopior, till exempel 3 för ett 4-veckorsblock.
   Ändra sedan det som skiljer sig mellan veckorna.
4. **Ändra en dag i alla veckor** visar till exempel dag 1 i vecka 1–4 under varandra. Tryck
   **Ändra i alla veckor** för att sätta `1 × 3` överallt på en gång, och använd −/+ på varje
   vecka för RPE, reps, set eller vikt. Bara det du ändrar kopieras mellan veckorna. Veckor där
   passet är gjort ändras inte.
5. **Ändra en övning över blocket** visar i stället alla pass med en övning, till exempel
   bänkpress dag 1, 3 och 5 i alla veckor. Växla mellan **Per dag** och **Per vecka**. Överst
   syns antal set och reps per vecka. Du kan också lägga till övningen på fler dagar eller ta
   bort den. Den hamnar sist på dagen, och övriga övningar behåller sin ordning.
6. **Aktivera programmet** och välj startdatum.

På **Träna** visas dagens pass med en startknapp, och pass som inte blev gjorda. Vilken dag
som helst kan startas från programmet, till exempel tisdagens pass på onsdagen. Schemat
flyttas inte.

När ett planerat pass startar fylls planen i som förslag. Under varje set visas vad planen
var. Ändrar du vikten på toppsetet räknas backoff-seten (relativ vikt) om automatiskt, så
länge de inte är avbockade.

Ordningen på övningarna ändrar du med **⋯ → ↕ Ändra ordning** på en övning, både på en programdag och
under ett pågående pass.

Nästa block gör du med **Fler val → Kopiera till nytt block …**. Hela programmet kopieras, och sedan
ändrar du det som ska vara annorlunda.

### Förra gången

I passet visar varje övning vad du gjorde förra gången, och nya set fylls i med de värdena.
Gör du samma övning flera dagar i veckan jämförs med **samma veckodag**: på en onsdag visas
förra onsdagen, inte gårdagens pass. Finns ingen sådan dag de senaste fyra veckorna används
det senaste passet. Stäng av det under **Mer → Inställningar → Jämför med samma veckodag**.

Gör du övningen flera dagar i veckan kan du trycka på raden **Förra** och välja dag (mån, tis,
ons …). Tryck på en dag för att se vad du gjorde senast den dagen. Valet ändrar bara vad som visas,
inte vikterna i dina set.

### En övnings alla tillfällen

Tryck på raden **Förra** på övningen i passet och sedan **Alla tillfällen**, eller öppna övningen under
**Mer → Övningar**. Där visas varje gång du har gjort övningen, med set, e1RM och volym.
Filtrera på veckodag, eller tryck **Jämför** på två tillfällen för att se dem sida vid sida.
Namn och andra val ändras med **Redigera**.

### Ändra passets tid

Glömde du att avsluta passet? Öppna det i **Historik** och tryck **Ändra tid**. Du kan ändra
start, slut eller längd. Ändrar du längden flyttas slutet. Slutade passet långt efter att sista
setet bockades av föreslår appen den tiden som sluttid.

### Planera fram till tävling

Under **Mer → Tävling** väljer du tävlingsdatum och ser hur många veckor det är kvar. Välj antal
block och veckor per block, och justera sedan varje block för sig. Blocken läggs baklänges från
tävlingen i hela veckor (måndag–söndag), och tävlingsveckan är sista veckan i sista blocket.
Nedräkningen visas på **Träna**. Planen är fristående och ändrar inte dina program.

### Viktförslag från RPE

Anger planen reps och RPE (eller RIR) men ingen vikt räknar appen ut vikten, till exempel
`1 × 3 @ RPE 8 ≈ 142,5 kg`. Den utgår från ditt bästa e1RM de senaste fyra veckorna och samma
RPE-tabell som i Analys. Förslaget visas i programmet och fylls i när passet startar. I setets
ändringsruta visas vilket set förslaget bygger på, och **Använd** tar vikten. Utan historik
eller RPE används vikten från förra gången. Stäng av det under **Mer → Inställningar**.

### Unilaterala övningar

Kryssa i **Unilateral** när du skapar en övning, eller ändra det senare under
**Mer → Övningar → Redigera**. I passet får övningen ett set för vänster och ett för höger: 1V, 1H, 2V, 2H.
Varje sida har egen vikt, reps, RPE och bock, och **+ Set** lägger till ett set per sida.

- I program gäller antalet set per sida: `3 × 10 · per sida` ger 3 set vänster och 3 set höger.
- Volym och antal set räknar båda sidorna. Rekord (**PR**) jämförs med samma sida.
- Valet gäller nya set. Redan loggade set ändras inte.

### Analys

Fliken **Analys** visar för en övning i taget:

- **e1RM per pass** (uppskattat 1RM). Det räknas med RPE-tabellen: reps + reps i reserv
  (RIR = 10 − RPE). 3 reps @ RPE 8 räknas alltså som 5 reps till failure. Set utan RPE
  räknas som RPE 10. Över 12 effektiva reps blir uppskattningen osäkrare.
- **Volym per vecka**, alltså vikt × reps för set som räknas i volym.
- **Personliga rekord**, alltså tyngsta vikt för minst 1, 2, 3 … 10 reps.

Bara avbockade set räknas. Under varje diagram finns **Visa som tabell**. I passet och i
historiken markeras set som slår rekord med **PR**, och i setets ändringsruta visas e1RM.

### CSV till Excel

Under **Mer → Export och import → Exportera set som CSV** sparas alla set som en tabell som
går att öppna i Excel eller Google Kalkylark. Filen använder semikolon och decimalkomma
som svenska Excel förväntar sig. CSV-filen går inte att importera tillbaka – använd
JSON-exporten som säkerhetskopia.

---

## 6. Viktigt om din data

- **Datan finns bara på telefonen.** Exportera regelbundet som säkerhetskopia, till exempel en gång i veckan.
- **Raderar du appikonen på iPhone raderas datan också.** Exportera först.
- **Datan hör till webbadressen.** Byter du namn på repot eller GitHub-konto, så att
  adressen ändras, följer datan inte med. Exportera från den gamla adressen och importera på den nya.
- Appen ber webbläsaren om *beständig lagring*, så att datan inte rensas vid platsbrist.
  Status syns under **Mer → Inställningar**. Appar som ligger på hemskärmen rensas inte
  automatiskt av iOS.

---

## 7. För utvecklaren

### Teknik

- **React + TypeScript** (strict) och **Vite**
- **React Router**, med hash-routing (`#/historik`) så att appen fungerar på GitHub Pages utan serverinställningar
- **Dexie** för den lokala databasen (IndexedDB), med versionerade migreringar
- **Zod** för validering av importerade filer. Datamodellens typer härleds också från Zod-schemana
- **vite-plugin-pwa** för offline och hemskärm
- **Recharts** för diagrammen (laddas först när fliken Analys öppnas)
- **Vitest** för tester och **ESLint** för kodkontroll

### Struktur

```
src/
  main.tsx              Startpunkt och alla routes
  domain/               Ren logik utan React och utan databas, med tester (*.test.ts)
    schemas.ts          Datamodellen (Zod) – här börjar du om du vill förstå datan
    types.ts            Typer härledda från schemana
    intensity.ts        RPE ↔ RIR
    volume.ts           Volymberäkning
    exportFormat.ts     Exportformatet: skapa, läsa, validera, versionera
    exercises.ts        Kategorier, sortering, förinstallerade övningar
    format.ts           Svensk formatering av tal, datum och tider
  db/
    db.ts               Databasschema och migreringar (Dexie)
    repositories/       All läsning/skrivning: workouts, exercises, settings, data
  components/           Återanvändbara komponenter (stegare, setrad, bottenark …)
  pages/                En fil per skärm
  hooks/                Små React-hooks
  styles/global.css     All CSS (mörkt tema som standard)
```

**Princip:** Databasen är "source of truth". Skärmarna läser via `useLiveQuery` och
uppdateras automatiskt. Varje tryck skrivs direkt till databasen. Därför försvinner ett
pågående pass aldrig, inte ens om appen stängs eller kraschar.

### Datamodell i korthet

| Tabell | Innehåll |
|---|---|
| `exercises` | Övningar (namn, anteckning) |
| `workouts` | Pass (start, slut, anteckningar, kroppsvikt). Saknas `endedAt` pågår passet |
| `workoutExercises` | Övningar i ett pass, i ordning |
| `sets` | Vikt, reps, RPE/RIR som du angav det, normaliserat RPE, "räknas i volym", avbockad |
| `programs`, `programDays`, `plannedExercises`, `plannedSetGroups` | Träningsprogram: dagar, planerade övningar och rader (set × reps, intensitet, vikt) |
| `settings` | Inställningar |
| `backups` | Automatiska säkerhetskopior (ingår inte i exporten) |

### Ändra databasschemat (migreringar)

Ändra **aldrig** en befintlig `this.version(...)` i `src/db/db.ts`. Lägg i stället till
en ny version. Exempel finns i kommentaren i filen. Dexie kör uppgraderingen
automatiskt när appen öppnas, och befintlig data följer med.

Nya **inställningar** behöver ingen migrering. Ge fältet ett standardvärde i
`appSettingsSchema`, så fylls det i automatiskt.

### Ändra exportformatet

Om exportformatet ändras:

1. Öka `CURRENT_EXPORT_VERSION` i `src/domain/exportFormat.ts`.
2. Lägg till en uppgraderingsfunktion i `UPGRADES`.

Då kan gamla exportfiler fortfarande importeras. Testerna i `exportFormat.test.ts`
kontrollerar att export följt av import ger exakt samma data.
