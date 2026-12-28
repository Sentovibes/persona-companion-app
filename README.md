<p align="center">
  <img src="https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExbWlpYTNqYzZra2cwc3oxM2czMjMxaXoyajY1YXkxcG45OHRkdDluOSZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/raGZMvPBIKclfNP4t0/giphy.gif" width="800" alt="Persona Series Transition" />
</p>

# Persona Companion App v9.7.0

[![Status](https://img.shields.io/badge/Status-Active-brightgreen.svg)]()
[![Google Play](https://img.shields.io/badge/Google_Play-Persona_Companion-green?logo=google-play&logoColor=white)](https://play.google.com/store/apps/details?id=com.persona.companion)
[![Version](https://img.shields.io/badge/Version-9.7.0-blue.svg)]()
[![License](https://img.shields.io/badge/License-MIT-orange.svg)](LICENSE)
[![Support](https://img.shields.io/badge/Support-Ko--fi-red.svg)](https://ko-fi.com/sentovibes)

> The comprehensive reference companion and fusion calculator for the Persona series.

The Persona Companion App is a high-performance, native Android application built with Jetpack Compose and Material 3, alongside a companion Web PWA. It serves as an authoritative reference toolkit for mainline Persona titles, providing detailed data on Personas, Enemies, Social Links, Quests, Items, Skills, and Classroom solutions.

---

## Supported Titles

| Game | Features | Theme Accent |
| :--- | :--- | :--- |
| Persona 3 Reload | Full Compendium, Episode Aigis, 101 Elizabeth Requests, Monad Doors | Indigo Blue |
| Persona 5 / 5 Royal | Confidants, Itemization, DLC, 43 Quests, Palace Strategies, Crosswords | Rebellion Red |
| Persona 4 / 4 Golden | Quests, Social Links, Fusion, Shuffle Time, Classroom, Daidara Trades | Investigation Yellow |
| Persona 3 FES / Portable | Both MC Routes (Elizabeth & Theodore), 80/99 Requests | Sea Blue |
| Persona 4 Revival | Announced release dates, platforms, editions, and battle features (sourced facts) | Investigation Yellow |

---

<p align="center">
  <img src="https://media1.tenor.com/m/zsjPmz0e7QwAAAAC/persona-5-take-your-heart.gif" width="600" alt="Take Your Heart" />
</p>

## v9.7.0: Your Stats, Endings, Fusion Shopping List, Help Page & Fixes

**New**
- **Glass look (Android)**: See-through bars and cards in each game's color, and a lens on the tabs that you can hold and drag. Settings has three strengths, and a Normal look with solid bars and cards.
- **Your stats**: Save your Charm, Courage, Guts and the rest at the top of the Social Links or Confidants list. Every link then shows what it still needs, such as "Needs Charm 6, you have 3", and so does Today. Each playthrough has its own stats, and backups and Cloud Sync carry them. Thanks to the Play Store reviewer who asked for it.
- **Pick an ending**: Choose the ending you want and Today shows the link ranks it needs, the date for each one, and the choices to make on the day. The Route Planner and time warnings work towards it too. Names that give the story away stay hidden in No Spoilers Mode.
- **Customize Today**: Switch off the parts of Today you don't use, and pick links to finish or a romance to put first. Each game has its own settings, and backups include them.
- **New Game+ asks what to carry over**: Choose whether your social stats and registered Personas come along, and from which playthrough. "Add" can start a New Game+ too, so your old save stays as it is.
- **Fusion shopping list**: Pick up to 8 Personas and get one plan for all of them: what to get first and where, then every fusion in order, using what you already registered. It shows the cost, the level and stock room you need, and you tick steps off as you go. An ingredient two of them share is fused once. In the Fusion Calculator, where the fusion tree was; tap a Persona on the list to see its tree.
- **Help & questions**: 29 answers at the top of Settings, including how to raise Charm, Courage, Guts and the other stats in each game, and what to do about a lost Sync Key.
- **Confidant and Social Link pictures**: See who each link is with, in the list, on their page and on Today, in every game. Links that No Spoilers Mode hides stay hidden.
- **Pictures like the website's**: On Android, lists show the level on the corner of the round picture, a Persona's page shows its full artwork, and enemies and bosses get a large picture at the top. Persona 5's regular enemies now use their own artwork instead of the Persona's.

**Changed**
- **Cloud Sync carries un-ticks**: Un-ticks, lowered ranks and a date you set back reach your other devices too. Only the settings you changed are sent, so a device you haven't used for a while no longer puts old settings back.
- The Route Planner sits inside the Calendar. Requests can hide what is done, and Settings and Search are one tap away inside a game.
- The daily fusion puzzle is removed.

**Fixed**
- Link schedules follow the calendar: who is around in summer break, on holidays and late in the year was corrected from first-hand day logs (Kawakami on Wednesdays, Yoshida on holidays, Maya on summer weekdays in FES and Portable, Mamoru every day in FES, Akechi, Sumire, Maruki, Yosuke, Chie and more). Today, the Route Planner and AI assistants all use it.
- The original Persona 5 no longer shows Akechi's Royal hangouts, or plans days for them. Haru's Proficiency requirement is at rank 2 there and rank 4 in Royal. Dojima's Expression requirement in Persona 4 moved to rank 5, and Nozomi's Charm requirement in FES is level 2.
- Quest guides and the request checklist share their ticks: tick Elizabeth's, Inaba's or a Mementos quest in one and it is done in the other. Android's quest guides can now be ticked too.
- All 59 Mementos targets have their own fight tip (level, HP, weakness, what it blocks, what it attacks with), and 107 of Elizabeth's and Theodore's quests say where to find the item or what the target is weak to. Android's request list shows a target's weakness, and the website no longer says every target can be confused for money.
- Search forgives accents, punctuation and word order, and also finds class answers, boss guides, dungeons and quest guides, opening the exact entry.
- Persona 5 has its own negotiation list instead of Royal's, and 19 Royal shadows had the wrong personality. Persona 4 Personas no longer show a Light and Dark resistance they don't have.
- Website: the offline download includes Persona 4 and 5 links, short links open the right game, quest ticks no longer tick another giver's quest, and Back closes a Persona on the Fusion page.
- Lists on Android no longer flash "nothing found" while they load.
- Persona 3's Maya link is listed as just Maya, so the list no longer gives away who that is.
- Website: the Escape key closes the filter and Cloud Sync windows.

---

## v9.5.0: Planners, Cloud Sync, a Simpler Menu & Rechecked Data

Everything since v9.0.0 (the planned v9.1.0 is folded into this release).

**New planners**
- **Persona Build Planner**: Plan a Persona's 8 skills for damage, healing or support at your level, see where each skill comes from (level-up, inheritance or skill card), and send the inherited ones to the Skill Planner.
- **Party guide**: Each teammate's Personas, weaknesses, a suggested 8-skill build and ways to boost them (bike rides in P4G, Theurgies and incense in P3R, Jazz Jin in P5R, and more). Pick any boss or dungeon to see who to bring and the skills each teammate has by then.
- **Boss Team Planner**: Every boss guide gets a "Plan my team" section: set your level and see what to hit, what to guard against, your best registered Personas for the fight, and what to fuse next with the cheapest recipe you can make.
- **Whole-game Calendar**: Every month at once, filtered by deadlines, exams, unlocks, story days or answers, with what is left from your current day.
- **Route Planner**: Suggests who to see on every remaining day, day and evening, from your own ranks, with a relaxed or full pace, dungeon days, and links you want to skip. It knows start dates, deadlines, holidays and ranks that wait for the story, and says which links won't fit. Names only, no answers or story.

**New things to do**
- **Daily fusion puzzle**: A new puzzle every day for each game. You get a few Personas and a target to fuse in as few steps as you can, with stars, a streak and a result to share. The same puzzle for everyone, on Android and the website.
- **Recap card**: Turn any playthrough into a picture to share, with Personas registered, links maxed, requests, days and your strongest Persona. Open a game, Playthroughs, then Recap card.

**Guides**
- **Dungeon guides**: A walkthrough to follow and tick off for every Palace, Mementos, TV dungeon and Tartarus block. Each area lists what to do, its puzzles, fights, treasure and rest points. Before you go, see what to bring and which Personas and teammates fit. Late dungeons stay hidden in No Spoilers Mode until they open.
- **Day-by-day guide rewritten**: Almost every day in all seven games now has its own advice (class answers, who to see, weather and rainy-day options, deadlines) instead of a generic line. Links you can't start yet no longer show on Today.
- **Daytime and evening kept apart**: A story scene by day no longer hides everyone you could see that evening, and the other way round. Today says which half is free, and the Calendar's free days count both.
- **Boss guides rechecked**: Over 300 corrections, 87 missing fights added (Black Mask Akechi, Chidori, the missing P3 guardians, P4G Hollow Forest and more), fake fights removed, and every guide has a prep checklist.
- **Persona 5 TV Quiz**: Answers for all 11 Leblanc TV quiz shows (Knowledge +1), on the Today card and next to the classroom answers.
- **Episode Aigis trades**: With Episode Aigis on in Persona 3 Reload, Items shows the confirmed Mayoido Antiques trades for that story (partial list).

**Easier to use**
- **Five buttons instead of ten**: Each game's menu groups screens under Today & Links, Personas & Fusion, Requests & Quests, Battle and Items, with a bar to switch between them. The web app uses the same groups.
- **Spoilers stay revealed**: In No Spoilers Mode, a boss, link or answer you tap to reveal stays revealed. Settings has "Hide revealed spoilers again" to undo it. Thanks to the Play Store reviewer who suggested it. Dungeon bosses now unlock when the dungeon opens, not on its deadline.

- **Back and search**: Lists keep your search and filters when you come back, and on the website the phone's Back button returns to the list. Website addresses open any enemy, skill, item or link directly.

**Fixed**
- A crash when a search found several enemies with the same name. Recently viewed enemies now show up. Fusion results show the right resistances in every game. Persona 5 negotiation cards show the right neutral and worst answers. Shuffle Time follows each game's own rules. Linking a second device to Cloud Sync no longer replaces the first one's settings.

**Cloud Sync**
- **Cloud Sync on Android**: Keep progress in step with the web app, other devices and AI assistants through one private `pc_...` Sync Key. Merges both ways, can be turned off, and you can delete your cloud data at any time. Separate playthroughs, New Game+ runs, saved builds and both Persona 3 Portable routes stay separate. Off by default; see the [Privacy Policy](PRIVACY_POLICY.md).

**Corrected data**
- Every game's skills (costs, power, hit and ailment rates, unique skills), enemies, social link rewards, skill cards, negotiation answers, Shuffle Time, requests and teammate data were checked against game data and guide sites, with hundreds of fixes. Vanilla Persona 5 now shows its own Twins requests instead of Royal's.

**AI assistants (MCP server and Open API)**
- **Boss helper** (`prepare_for_boss`, `GET /api/v1/{game}/boss-prep/{name}`): weaknesses, party, strategy, your best counters, what to fuse next and a level check, spoiler-safe.
- **Artwork links** for Personas, enemies and bosses, only for images that exist.
- Latest protocol, usage instructions for assistants, game name suggestions, recoverable errors, and local servers accept only local connections.

**For testers**
- A `preview` build type makes shrunk test APKs (about 20 MB) that install alongside the Play Store app.

## v9.0.0: Playthroughs, Skill Planner & Corrected Data

- **Playthroughs**: Keep several playthroughs per game, start New Game+ and undo a reset. Backups include them.
- **Skill Planner**: Find fusion routes for up to four skills, ranked by the Personas you own and your level, following each game's inheritance rules.
- **Today Planner**: Set your in-game date for answers, deadlines and available links, with warnings when links run out of time. Android adds a home screen widget and a daily reminder.
- **Spoilers by Date**: Boss and link names stay concealed until your in-game date reaches them.
- **Episode Aigis**: Persona 3 Reload has its own Episode Aigis Persona list and fusion calculator.
- **Shops and Trades**: Every game's weapon shop or trade, such as Daidara Metalworks, with the materials each item needs and what each material unlocks.
- **Filters**: Find Personas by affinity or skill type, enemies by affinity, and items by who can equip them and how to get them.
- **Skills and Items Screens**: Grouped lists with full details, skill card sources, and direct links to the Skill Planner.
- **Persona 4 Revival**: Announced facts and sourced updates in the app and on the web.
- **Corrected Data**: Fusion, enemies, bosses, items, skills and classroom answers were rechecked for all seven games.
- **Accessibility**: Better screen reader, keyboard, large text, contrast and TV remote support.

## v8.2.0: In-Game Affinity Matrix, Compendium Checklist & QoL

- **In-Game Elemental Affinity Matrix**: Persona and Enemy detail screens now show the full element table (`Wk`, `Rs`, `Nu`, `Rp`, `Dr`, `-`) in each game's canonical element order, paired with complete element VectorDrawable icons (`Slash`, `Gun`/`Pierce`, `Passive`, `Light`, `Dark`, `Nuke`, `Almighty`, and more) and element chips on Boss guides.
- **Compendium Ownership Checklist**: Mark Personas as Registered from the list or detail screen, track completion progress (`X / Y Registered`), filter fusion recipes to **Owned Only** ingredients, and sync registration via JSON backups.
- **Cross-Screen Deep Linking**: Jump from a Persona straight to its Reverse Lookup fusion recipes (`Fuse`), tap Skill learners or recipe ingredients to open Persona details, and expand Skills inline for element, cost, and effect.
- **Classroom Search & Home Resume**: Filter classroom and exam answers by keyword, month, or exam type, and resume your last viewed Persona or Enemy from the Home `CONTINUE` card with live Favorites/Recent counts.

## v8.1: Built-in WebP Artworks, Pinned Confidants & Universal Backup

- **v8.1.1 Hotfix**: Removed stale P3 FES compendium merge from Persona 3 Reload and added unique index-qualified list keys to prevent Compose duplicate-key crashes when Episode Aigis is enabled.
- **Built-in WebP Compendium**: Migrated all 962 Persona & Enemy visuals to a compact 14.1 MB WebP catalog bundled directly offline inside the app (zero external 1 GB download required).
- **Pinned & Maxed Confidants**: Pin active Social Links and Confidants to the top for instant hangout answers, and mark completed ones as Maxed across Android and Web PWA.
- **Universal JSON Backup & Restore**: Export and import favorites, completed quests, pinned/maxed confidants, and settings seamlessly between Android and the Web PWA.
- **Skill Inheritance Rules**: Inspect incompatible affinities and inherited skill slot formulas directly on Persona detail cards.
- **UI & Android 15 Hardening**: Refreshed tactile dark-mode card styling, non-destructive Room migrations, foreground Cast service compliance, and full Android 15 edge-to-edge system insets.

---

## v8.0: Global Search, No Spoilers Mode & 100% Franchise Bestiary

The v8.0 milestone introduces major utility, visual completion, and privacy tools:

- **Unified Global Search**: Instant cross-database search across Personas, Skills, Enemies, Bosses, Quests, Items, Social Links, and Guides from any screen with live debounced indexing.
- **No Spoilers Mode**: Social Link optimal dialogue answers and late-game boss encounters are concealed behind tap-to-reveal toggles.
- **100% Franchise Bestiary Visuals (874 / 874 Enemies)**: Full artwork coverage across all 874 enemies and 320 Personas in Persona 3 Reload, Persona 4 Golden, and Persona 5 Royal, including Episode Aigis superbosses, Monad passages, and authentic boss fallbacks.
- **Preferred Game Launchers**: Configure your default game per series or select "None" to choose freely on each session.
- **In-App What's New Dialog**: Interactive popup on first launch highlighting new features, accessible anytime from Settings.
- **Android 15 Certified**: 100% compliant with 16 KB native memory page sizes and low-latency navigation.

---

## Core Features

### Multi-Device Support
- Phone Mode: Touch-optimized, compact layouts for mobile use.
- Tablet Mode: Dual-pane navigation for large-screen efficiency.
- Android TV: D-pad optimized navigation with scaled text and visuals.
- Cast Mode: Direct data streaming to compatible TV displays.

### Comprehensive Databases
- Persona Compendium: Full base stats, skillsets, and cheapest fusion recipes sorted by Yen (¥) summoning costs.
- Enemy Bestiary: Elemental weaknesses, resistances, locations, and drop data.
- Social Link Guides: Best dialogue choices and rank-up schedules.
- Classroom Answers: Verified answers for all supported games and exam dates.

### Quality of Life
- Favorites and History: Quick-access pins for Personas and Shadows.
- OLED Dark Mode: True midnight black theme for night gaming sessions.
- Smart Filtering: Search and filter by Arcana, Level, DLC, or Element.
- In-App Update Checker: Direct APK update notifications for GitHub/sideload builds (Google Play installs update through Google Play only).

### Web Experience
- **Universal Access**: Run the companion on any desktop or mobile browser, backed by 1,392 static reference pages.
- **Responsive Layout**: Supports adaptive rail navigation and compact views.
- **Quest Tracking**: Mark requests as completed directly in the web UI with local persistence.
- **Offline Ready**: Local-first data architecture with one-tap persistent offline download (~28 MB) for all data and artwork.

---

## Installation

### Google Play Store (Official)
The app is available on the Google Play Store:

[![Get it on Google Play](https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png)](https://play.google.com/store/apps/details?id=com.persona.companion)

Or open the store page directly: **[Persona Companion on Google Play](https://play.google.com/store/apps/details?id=com.persona.companion)**

### Android APK (Direct Download)
1. Download the latest release APK from the GitHub Releases tab.
2. Install the APK on an Android device (Android 8.0+ required) with the full WebP artwork catalog bundled offline.

---

## Web Version (Live Site)

The companion includes a fully featured web application, ideal for having the compendium open on a second monitor or tablet while playing.

### Use Online
Access the live web version immediately without installation:  
**[Persona Companion Web](https://sentovibes.github.io/persona-companion-app/)**

### Launching Locally
1. Clone the repository or download the source code.
2. Navigate to the `docs/` directory.
3. Serve the directory using a simple local HTTP server (for example, `npx http-server docs` or VS Code Live Server).
4. No heavy backend required: fast, local-first Single Page Application.

---

## Building and Development

```bash
# Clone the repository
git clone https://github.com/Sentovibes/persona-companion-app.git

# Build the Android debug APK
./gradlew assembleDebug

# Build a shrunk test APK that installs alongside the Play Store app (~20 MB)
./gradlew assemblePreview

# Run Android unit tests
./gradlew :app:testDebugUnitTest

# Run web, data, and fusion tests
node --test tests/*.test.mjs
```

---

## Open Platform: MCP Server, Cloud Progress Vault & Open API

Persona Companion ships a runtime-agnostic open platform under `platform/` so **AI assistants** (Gemini, ChatGPT, Cursor, Antigravity) can query all 7 games with 100% verified math and **save day-by-day playthrough progress** using the exact same backup format as the Android app and Web PWA.

- **Live Remote Stateless MCP (Streamable HTTP):** `https://persona-companion-api.sentovibes.workers.dev/mcp`
- **Live OpenAPI 3.1 Spec (ChatGPT Actions / Gemini / Devs):** `https://persona-companion-api.sentovibes.workers.dev/openapi.json`
- **What assistants can do (server 1.6.0):** 21 tools for fusion, builds, bosses, daily plans, links, answers, shops and requests. New: `get_dungeon_or_ending` walks you through any Palace, TV dungeon or Tartarus block area by area and tells you how to get each ending, and assistants can save your social stats and finished dungeon areas. No Spoilers Mode hides later dungeons and ending choices until you ask for them.
- **Local Zero-Limit stdio MCP (`platform/mcp/`):** Runs 100% offline with compressed `.json.gz` datasets (~1.3 MB) and local vault persistence (`~/.persona-companion/vault.json`).
- **Cloud Progress Vault (Cloudflare D1):** Mint a private `pc_...` Sync Key via `POST /api/v1/vault`, **Android → Settings → Cloud Sync** (v9.5.0) or **Web PWA → Settings → Cloud Sync Code** (supports atomic batch updates, merges that carry un-ticks between devices, date-based No Spoilers Mode, instant key rotation via `POST /api/v1/vault/rotate-key`, and permanent deletion via `DELETE /api/v1/vault`).

```bash
# Run platform tests (core, stdio MCP, Worker & D1 vault)
node platform/mcp/scripts/pack-data.mjs && node --test platform/core/test/*.test.mjs platform/mcp/test/*.test.mjs platform/worker/test/*.test.mjs
```

---

## Roadmap: What is Next?

**Shipped**
- [x] **Universal JSON Backup & Restore**: Move favorites, quest checkmarks and progress between Android and the web app.
- [x] **Skill Inheritance Rules Matrix**: Incompatible elements and inheritance slot caps in the compendium.
- [x] **Playthroughs & New Game+** (v9.0.0): Several playthroughs per game, with undo for resets.
- [x] **Skill Planner** (v9.0.0): Fusion routes for up to four skills, ranked by the Personas you own.
- [x] **Mayoido Antiques for Persona 3 Reload** (v9.0.0): Every trade with its materials, plus weapon fusion lookups for AI assistants.
- [x] **AI Assistant Platform**: MCP server, Open API and Cloud Progress Vault.
- [x] **Persona Build Planner**, **Party guide**, **Boss Team Planner**, **Whole-game Calendar** and **Route Planner** (v9.5.0).
- [x] **Dungeon guides**, a **daily fusion puzzle** and a **playthrough recap card** (v9.5.0).
- [x] **Cloud Sync on Android** (v9.5.0), with delete-anytime cloud data.
- [x] **Persona 5 TV Quiz**, **five-button game menu** and **spoilers that stay revealed** (v9.5.0).
- [x] **Mayoido Antiques for Episode Aigis** (v9.5.0, partial list).
- [x] **Boss Helper** for AI assistants (`prepare_for_boss`) (v9.5.0).

**Next**
- [ ] **Persona 4 Revival compendium**: Personas, fusion and Shadow weaknesses once the game is out and the data is published.

---

## Support the Project
If this app helped you save a Social Link or find that one rare drop, consider supporting development:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/sentovibes)

---

## Data sources

Item, enemy and skill data draws on these projects. They are not affiliated with this app and do not endorse it.

- [Megami Tensei Wiki](https://megamitensei.fandom.com/) on Fandom: enemy, item and skill data. Some descriptions and tables are adapted from its pages: shortened, reformatted or corrected. Wiki text, including the adapted versions here, is under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- [megaten-fusion-tool](https://github.com/aqiu384/megaten-fusion-tool) and [megaten-database](https://github.com/aqiu384/megaten-database) by aqiu384: fusion, Persona, enemy and skill data.
- [Amicitia](https://amicitia.miraheze.org/): game file tables for enemies, items and skills.
- Compendium art: [persona-5-fusions](https://github.com/busydayhuh/persona-5-fusions) by busydayhuh (MIT), [persona3reload_compendium](https://github.com/boundlessend/persona3reload_compendium) by boundlessend, and [persona-4-game-script](https://github.com/jwayn/persona-4-game-script) by jwayn (MIT). The characters and original art belong to Atlus and SEGA.
- Character pictures of the Social Links and Confidants: cropped from official art hosted on the [Megami Tensei Wiki](https://megamitensei.fandom.com/). The characters and original art belong to Atlus and SEGA.

## Legal
This is a fan-made project and is **not** affiliated with, endorsed by, or connected to **Atlus** or **SEGA**. Made with care for the Persona community.
