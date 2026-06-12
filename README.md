# Warhammer 40K Victory Point Tracker

A responsive two-player victory point tracker with a simple PIN gate, gothic/faction-neutral icon picker, and real-time shared score sync through Firebase Firestore.

## What It Does

- Tracks exactly two players.
- Uses icon identity instead of player names.
- Lets each player edit Primary VP, Mission 1 VP, and Mission 2 VP.
- Calculates Secondary VP and Total VP automatically.
- Syncs all score and icon changes through one shared Firestore document: `scoreboards/default`.
- Keeps scores from going below zero.
- Confirms before resetting both players' editable scores.

The access PIN is hardcoded in the client as `6669`. This is only a convenience gate for a trusted group, not secure authentication.

## Basic Setup Order

1. Create a GitHub repository and push this app.
2. Create a Firebase project and enable Firestore.
3. Add your Firebase web app config to `.env.local`.
4. Test locally with two browser windows.
5. Import the GitHub repo into Vercel.
6. Add the same Firebase environment variables in Vercel.
7. Deploy.

## Install Dependencies

```bash
npm install
```

## Create Firebase Project

1. Go to the Firebase Console.
2. Create a new project.
3. Add a Web app to the project.
4. Copy the Firebase config values.
5. Go to Firestore Database.
6. Create a Firestore database.
7. Start in production or test mode, then replace the rules with the simple rules below.

## Firestore Rules

For the simplest trusted-group setup, allow reads and writes only to the shared scoreboard document:

```txt
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /scoreboards/default {
      allow read, write: if true;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Anyone who has your Firebase project details could theoretically write to this document. For a small trusted group, that may be acceptable. For stronger protection later, add Firebase Anonymous Auth and require `request.auth != null`.

## Environment Variables

Create `.env.local` in the project root:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

These values also need to be added to Vercel as project environment variables.

## Run Locally

```bash
npm run dev
```

Open the local URL shown in the terminal, usually:

```txt
http://localhost:3000
```

Enter PIN `6669`.

## Test Real-Time Updates

1. Open the app in two browser windows, or on two devices.
2. Enter the PIN in both.
3. Change a score or icon in one window.
4. Confirm the other window updates automatically.
5. Try pressing buttons quickly in both windows to confirm transaction-safe score updates.

## Deploy On Vercel

1. Push the app to GitHub.
2. In Vercel, choose Add New Project.
3. Import the GitHub repository.
4. Add every `NEXT_PUBLIC_FIREBASE_*` environment variable.
5. Deploy.
6. Open the deployed URL and test with two devices.

## Scripts

```bash
npm run dev
npm run build
npm run start
```
