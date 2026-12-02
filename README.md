# Procats

A study planner for web, Windows, and Android. Plan the week, time a practice exam, or turn a word you just learned into a card you can review later.

![The Procats study desk with a countdown, stopwatch and focus heatmap](docs/images/study-desk.jpg)

Created by [Batu](https://github.com/batutombuloglu-maker).

## Inside the workspace

- **Daily planner** — Schedule tasks, mark what you finished, and review progress by day.
- **Study desk** — Set a countdown to an exam, time a session, and see the past month of activity. The event countdown updates every second. A different Turkish reflection appears each day, cycling through 50 entries.
- **Free Plan** — Search titles and text across all notes, switch to the folder tree, or move an open note to another folder. The phone layout switches between browsing and writing.
- **Knowledge Collection** — Save a question and answer, group cards into collections, and revisit them.
- **Android home screen widgets** — Check the next task or today's progress directly from your home screen.

![The weekly planner in a fresh guest workspace](docs/images/planner.jpg)

## Version 2.1.6

Open settings directly from the sidebar or use the globe to select one of 23 interface languages. The focus heatmap now shows seven levels of completed tasks. Encrypted backups also preserve the event countdown and daily reflection history.

## Use Procats

Open the [web app](https://procats-ffba6.web.app) to start planning. The same workspace runs on Android and Windows. Guest mode keeps a workspace on the device. Sign in to sync your workspace across devices. Settings includes password reset, account deletion, and backup controls.

## Build locally

Use Node.js 22 or later. In `Procats`, run `npm ci`, `npm test`, `npm run build`, then `npm run preview`. Select guest mode to explore locally. For cloud sync, copy `public/firebase-config.example.js` to `public/firebase-config.js` and supply your own Firebase web settings. Enable email/password authentication and deploy the included Firestore rules to your project.

For Android, install JDK 21 and the Android SDK, run `npm run android:sync`, then run `gradlew.bat :app:assembleDebug` from `Procats/android` on Windows. For the desktop build, follow the [Windows instructions](Windows/README.md). The web interface is shared by the Capacitor phone client and Electron desktop app.
