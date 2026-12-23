# Procats

**Plan your study week, run a timed session and revisit what you learned.** Procats runs on the web, Windows and Android. Try a guest workspace on one device or sign in to sync across devices.

[Open Procats](https://procats-ffba6.web.app) · [Release notes](CHANGELOG.md) · [Build locally](#build-locally)

![Procats study desk with a countdown, stopwatch and activity heatmap](docs/images/study-desk.jpg)

## What's new in 2.2.9

Choose what stays in your desktop sidebar and plan an extra review without changing your study schedule.

- Open **Settings → Workspace** to hide or restore shortcuts. Settings stays accessible even when all optional icons are hidden.
- The standard Review Plan now uses days **1, 3, 7, 14 and 30**, followed by 30-day intervals. Existing progress is preserved.
- Choose **Review tomorrow** for an extra session. If a regular review is already due tomorrow, the topic appears once.
- Restart one topic after confirming. Its first review is due tomorrow. Notes, photos and other topics stay intact. The mistake journal keeps its own schedule.

## A study day in Procats

| When | What you can do |
| --- | --- |
| Before class | Plan tasks by date, organize notes in Free Plan and set an exam countdown. |
| During a session | Run a focus timer, mark tasks as complete and track progress on the study desk. |
| After class | Save a definition in Knowledge Collection or turn a page of notes into a Review Plan topic. |
| On the go | Check the next task or today's progress from an Android home screen widget. |

![A weekly plan in a guest workspace](docs/images/planner.jpg)

## Study tools

- **Study Hub** brings together a mistake journal, session history and weekly reports. Press **Ctrl+K** to search the workspace.
- **Free Plan** supports links between notes, backlinks and inline math.
- **Review Plan** keeps original images for zooming and offers optional adaptive scheduling.
- **Journal** encrypts entries on your device. Keep the separate journal passphrase safe.
- **Study cycles** alternate timed focus sessions with automatic breaks.

## Build locally

Install Node.js 22 or later. From the repository root, run the following commands.

```sh
cd Procats
npm ci
npm test
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:4173) and choose guest mode. The repository includes example Firebase settings. To enable sync in your own build, copy `public/firebase-config.example.js` to `public/firebase-config.js`, fill in your project settings, enable email and password authentication and deploy the included Firestore rules to your project. Replace the example project and site addresses before publishing.

| Target | Build steps |
| --- | --- |
| Android | Install JDK 21 and the Android SDK. Run `npm run android:sync` in `Procats`, then run `./gradlew :app:assembleDebug` in `Procats/android`. On Windows use `gradlew.bat`. |
| Windows | Follow the [Electron build instructions](Windows/README.md) using the web build from `Procats/www`. |

Created by [Batu](https://github.com/batutombuloglu-maker).
