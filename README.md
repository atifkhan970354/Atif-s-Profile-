# Ultra Pro Max Gaming Profile — Firebase edition

A responsive, blue cyber-gaming profile website with:
- Central circular profile picture and gallery upload
- Static image or animated GIF background upload
- Editable profile, gaming experience, social IDs and headline cards
- Firebase Authentication, Firestore live sync and Firebase Storage
- One-time first-admin bootstrap protected by a server-side secret
- Lightweight CSS motion, reduced-motion support, responsive layout and image compression

## Important: online hosting needs Firebase setup

This project is deploy-ready source, but it cannot sync online until you create/configure a Firebase project. Do not publish the site with placeholder Firebase values.

### 1. Create Firebase project
1. Create a project at https://console.firebase.google.com/
2. Add a Web App and copy its config into `index.html` where `firebaseConfig` is defined.
3. Enable **Authentication → Email/Password**.
4. Create a **Firestore Database**.
5. Enable **Storage**.
6. Enable **App Check** (reCAPTCHA Enterprise or an appropriate supported provider) and register your web app.

### 2. Install tools and deploy
Install Node.js 20+ and Firebase CLI, then from this folder run:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
cd functions && npm install && cd ..
firebase functions:secrets:set BOOTSTRAP_CODE
```

When prompted, enter a long random one-time setup secret. Keep it private. Then deploy:

```bash
firebase deploy --only firestore:rules,storage,functions,hosting
```

If App Check is not yet configured, finish App Check registration before invoking first-admin bootstrap. Do not disable the server-side secret protection to make setup easier.

### 3. Create the first administrator
1. Open your hosted website and choose **ADMIN ACCESS**.
2. Enter the email and a strong password (12+ characters), plus the one-time bootstrap code.
3. Press **Create first admin**.
4. Sign in with the same email/password. The bootstrap code is only for the one-time first-admin creation.
5. Store the password and bootstrap code securely. Do not share them.

The Cloud Function uses a Firestore transaction to make the initial admin claim one-time and race-safe. Admin permissions are stored as Firebase Auth custom claims and enforced by Firestore/Storage rules. The website checks the admin claim before showing the control panel.

## Performance notes
- CSS-only ambient animation; no canvas particle engine or video background.
- `prefers-reduced-motion` is respected; admins can toggle motion in the panel.
- GIFs are supported, but use small optimized GIF files (the uploader limits GIFs to 5 MB).
- Static images are resized and converted to WebP before upload.
- For a low-end phone, choose a modest image and a short, low-resolution GIF.

## Customize your profile
The initial public profile contains sample placeholders and the supplied YouTube channel link. Sign in as admin to replace the display name, bio, gaming experience, Discord ID, YouTube ID/link, other social IDs, headlines and media.

## Security reminders
- Never put service-account keys or the bootstrap secret in `index.html`.
- Keep Firestore and Storage rules as supplied.
- Enable Firebase App Check and consider adding Firebase Authentication email verification / MFA for the admin.
- Anyone can view the public profile and media; only the admin claim can write.


## Viewer counter
The profile displays a public total-view counter. A Firebase callable function records one view per browser installation (using a random local browser ID hashed on the server). Clearing browser storage or using another browser/device can count as a new visitor. Firebase App Check must be configured for the callable function. The public counter document is read-only to browsers; only the Cloud Function can increment it.
