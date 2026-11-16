#!/bin/bash
# Starts everything for local development: emulators, demo data, API and the app.
# Usage: DEMO_PASSWORD=... npm run dev:all
set -e
cd "$(dirname "$0")/.."
: "${DEMO_PASSWORD:?Set DEMO_PASSWORD (the password for the four demo accounts).}"
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export GCLOUD_PROJECT=demo-prj497 APP_URL="http://localhost:${PORT:-5180}"
npx firebase emulators:exec --only auth,firestore --project demo-prj497 \
  "npx tsx scripts/seed.ts && (npx tsx watch server/dev.ts & npx vite --port ${PORT:-5180} --strictPort)"
