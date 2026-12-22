# Privacy Policy for Persona Companion

**Effective Date:** December 22, 2026  
**Applies to:** Persona Companion (Android App & Web App)  
**Developer:** Sentovibes  
**Hosted URL:** [https://sentovibes.github.io/persona-companion-app/privacy.html](https://sentovibes.github.io/persona-companion-app/privacy.html)

## 1. Scope
Persona Companion is an offline reference guide for Persona 3, Persona 4, and Persona 5. This policy covers the Android application and the companion Web App hosted at `sentovibes.github.io/persona-companion-app`. Both work offline without an account or login, and neither collects, stores, sells, or shares personal information. The optional Cloud Sync described in section 5 stores your game progress on a server only if you turn it on.

## 2. Data We Do Not Collect
Persona Companion does not ask for or gather names, email addresses, phone numbers, account credentials, payment details, GPS location, advertising IDs, or cross-app browsing history. There is no user registration and no user profile. The only data that ever leaves your device for our server is the game progress you choose to sync with Cloud Sync (section 5). Pictures from the enemy scanner stay on your device (section 6).

## 3. Android Permissions
All persona and enemy artwork ships inside the app package. The Android build requests only the permissions below:

| Permission | Purpose |
| --- | --- |
| `INTERNET` | Runs the optional local Wi-Fi Cast server (HTTP/WebSocket on your local network to view guides on a TV or second screen), checks the public GitHub Releases API for a newer version, sends your game progress to the Cloud Sync server if you turn Cloud Sync on (section 5), and opens external links you tap (GitHub or Ko-fi). The update check runs when the app opens, if the last successful check was at least 24 hours ago, and when you tap "Check for Updates" in Settings. The app adds no personal data to the request, but GitHub receives standard connection data such as your IP address. |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE`, `POST_NOTIFICATIONS` | Keeps the local Wi-Fi Cast server active while the app is backgrounded and shows an ongoing notification so you can see and stop the active session. |
| `WAKE_LOCK` | Prevents the device from suspending the local Wi-Fi Cast server while a casting session is running. |
| `CAMERA` | Used only by the enemy scanner, and only if you allow it when you open the scanner. The camera picture is read on your phone to find an enemy's name. It is never saved or uploaded. You can use the rest of the app, and scan a screenshot you pick yourself, without this permission. |

## 4. Local Storage & Backups
Saved favorites, compendium checklists, completed requests, Social Link progress, recent history, and settings stay on your device.

| Platform | How data is stored and removed |
| --- | --- |
| Android App | Stored locally in Android Room Database and SharedPreferences. You can export or restore a `persona_companion_backup.json` file through Android's system file picker. Standard Android system backup (`allowBackup`) may back up local data if enabled in your device settings. To erase everything, clear storage in Android Settings or uninstall the app. |
| Web App | Stored in your browser's `localStorage`, with static files cached offline via a Service Worker. Supports JSON backup export and import compatible with the Android app, plus an optional user-configured connection to a local Velvet Hook server on your own machine or LAN. Clearing site data in your browser removes all stored state. |

## 5. Optional Cloud Sync
Cloud Sync is **off by default**. It keeps your progress in step between the Android app, the Web App and AI assistants you connect yourself. Nothing is uploaded unless you turn it on (Android: Settings → Sync & Backup; Web App: Settings → Cloud Sync).

| Topic | Details |
| --- | --- |
| What is sent | The same game data as the backup file: favorites, recently viewed entries, completed requests, Social Link ranks and pinned/maxed links, registered Personas, finished days and dungeon areas, current in-game dates, playthrough slots, and app settings (No Spoilers Mode, DLC, default games, P3P protagonist). No name, email address, phone number, device ID, advertising ID or location is sent. |
| Where it is stored | A Cloudflare Worker (`persona-companion-api.sentovibes.workers.dev`) stores it in a Cloudflare D1 database. Cloudflare processes standard connection data such as your IP address to deliver requests and to rate-limit the creation of new vaults; the app does not store your IP address with your progress. |
| How it is protected | Your vault is opened by a private Sync Key (`pc_...`). The server keeps only a SHA-256 hash of the key, never the key itself. The key is kept in the app's private storage on Android and in `localStorage` in the Web App. Anyone who has your key can read and change your synced progress, so keep it private; you can issue a new key at any time, which stops the old one working everywhere. |
| When it syncs | When you turn it on, link a key or tap Sync now. On Android it also syncs quietly when the app opens, at most every 6 hours, unless you turn off "Sync automatically". |
| AI assistants | If you give your Sync Key to an AI assistant through the Persona Companion MCP server, that assistant can read and update your synced progress. Only do this with assistants you trust. |
| Keeping and deleting | Synced progress is kept until you delete it. **Delete cloud data** (Android Settings, or the Web App's Cloud Sync dialog) erases the vault and everything linked to it from the server immediately, and the key stops working. **Disconnect** only removes the key from that device. Progress saved on your device is not affected by either. |

## 6. Third-Party Services & Analytics

| Platform | Ads, analytics, and external requests |
| --- | --- |
| Android App | No ads, no crash-reporting SDKs, no third-party trackers, and no analytics of our own. Checks the GitHub Releases API (`api.github.com`) for updates as described in section 3, and contacts Cloudflare only when Cloud Sync is on (section 5). The enemy scanner uses Google's ML Kit text reader, which Google Play services downloads the first time you open the scanner. Pictures and the text in them are processed on your phone and are not sent to Google. ML Kit does send Google usage and performance data over an encrypted connection: device model and Android version, this app's name and version, an identifier for the installation, speed, picture size and error codes. Google uses it to maintain and improve ML Kit. If you never open the scanner, ML Kit does not start. |
| Web App | No ads. Uses Umami Cloud (`cloud.umami.is`) for cookieless aggregate page-view counts without personal data or cross-site tracking, and loads web fonts from Google Fonts (`fonts.googleapis.com`). Contacts Cloudflare only when you use Cloud Sync (section 5). |

## 7. Children's Privacy
Persona Companion does not knowingly collect personal information from children under 13. The optional Cloud Sync stores only game progress, never personal information. Because the app does not collect personal data, it complies with COPPA and Google Play Families Policy requirements.

## 8. Disclaimer, Changes & Contact
Persona Companion is a fan-made reference tool and is not affiliated with, endorsed by, or sponsored by ATLUS or SEGA. Persona, Persona 3, Persona 4, and Persona 5 are trademarks of ATLUS Co., Ltd. and SEGA Corporation.

If this policy changes in a future release, the updated version will be published here with a new effective date. For questions or privacy requests, open an issue on GitHub (never post your Sync Key there; use Delete cloud data to erase a vault yourself) at [github.com/Sentovibes/persona-companion-app](https://github.com/Sentovibes/persona-companion-app).
