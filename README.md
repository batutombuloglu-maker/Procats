# Procats

**Plan your study week, run a timed session and revisit what you learned.** Procats runs on the web, Windows and Android. Try a guest workspace on one device or sign in to sync across devices.

[Open Procats](https://procats-ffba6.web.app) · [Release notes](CHANGELOG.md) · [Build locally](#build-locally)

![Procats study desk with a countdown, stopwatch and activity heatmap](docs/images/study-desk.jpg)

## What's new in 2.2.0

Keep several pages of handwritten work together under one topic.

- Attach multiple photos and open a larger preview without leaving the review.
- The home screen draws from 97 reflections, including 47 new entries. Each launch shows an unseen one until the set is exhausted.
- Switching languages or returning to the same window keeps the current reflection.

## A study day in Procats

| When | What you can do |
| --- | --- |
| Before class | Plan tasks by date, organize notes in Free Plan and set an exam countdown. |
| During a session | Run a focus timer, mark tasks as complete and track progress on the study desk. |
| After class | Save a definition in Knowledge Collection or turn a page of notes into a Review Plan topic. |
| On the go | Check the next task or today's progress from an Android home screen widget. |

![A weekly plan in a guest workspace](docs/images/planner.jpg)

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
