#!/bin/bash
# Dishloopr: a signed Android App Bundle (.aab) for Google Play.
#
# Builds from the local clone ~/dishloopr-werk/android-build (never from the iCloud checkout:
# iCloud evicts files mid-build). Upload the .aab in Play Console > Testen of Productie >
# Nieuwe release maken.
#
# Upload key: ~/dishloopr-keys/dishloopr-upload.jks. The first run creates it (you choose the
# password). The password is asked on every run and never written to disk. Keep a backup of the
# .jks and the password; with Play App Signing a lost upload key can be reset via Play support.
#
# Run:  bash ~/dishloopr-werk/android-build/scripts/play-klaarzetten.sh [branch]   (default: main)

set -euo pipefail
WERK="$HOME/dishloopr-werk/android-build"
KEYS="$HOME/dishloopr-keys"
JKS="$KEYS/dishloopr-upload.jks"
ALIAS=upload
BRANCH="${1:-main}"
export JAVA_HOME=/opt/homebrew/opt/openjdk@21
export ANDROID_HOME="$HOME/Library/Android/sdk"
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

echo "=== Dishloopr: Google Play klaarzetten ($BRANCH) ==="

if [ ! -f "$JKS" ]; then
  echo "Nog geen upload-sleutel. Die maak ik nu aan in $JKS."
  echo "Kies een sterk wachtwoord (minstens 6 tekens) en bewaar het in je wachtwoordmanager."
  mkdir -p "$KEYS" && chmod 700 "$KEYS"
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$JKS" -alias "$ALIAS" -keyalg RSA -keysize 4096 \
    -validity 10000 -dname "CN=Dishloopr, O=Ayanne Investments B.V., C=NL"
  chmod 600 "$JKS"
fi

[ -d "$WERK/.git" ] || git clone https://github.com/Ginperneur/Dishloopr.git "$WERK"
cd "$WERK"
if [ -n "$(git status --porcelain=v1 --untracked-files=no)" ]; then
  git status --short --untracked-files=no
  echo "STOP: er staan nog wijzigingen open in $WERK."
  exit 1
fi
git fetch -q origin
git switch -q "$BRANCH"
git merge -q --ff-only "origin/$BRANCH"
echo "bouwt vanaf: $(git log -1 --format='%h | %ad | %s' --date=iso)"

echo "sdk.dir=$ANDROID_HOME" > android/local.properties
npm ci --no-audit --no-fund
rm -rf dist
npm run build
[ -f dist/index.html ] || { echo "STOP: bouwen mislukt, geen dist/index.html"; exit 1; }
npx cap sync android

read -r -s -p "Wachtwoord upload-sleutel: " PASS; echo
# versionCode = yymmddHH (Play allows at most 2100000000, so no minutes).
CODE=$(date +%y%m%d%H)
(cd android && ./gradlew -q bundleRelease -PversionCode="$CODE" \
  -Pandroid.injected.signing.store.file="$JKS" \
  -Pandroid.injected.signing.store.password="$PASS" \
  -Pandroid.injected.signing.key.alias="$ALIAS" \
  -Pandroid.injected.signing.key.password="$PASS")
unset PASS

AAB="$WERK/android/app/build/outputs/bundle/release/app-release.aab"
[ -f "$AAB" ] || { echo "STOP: geen $AAB"; exit 1; }
"$JAVA_HOME/bin/jarsigner" -verify "$AAB" >/dev/null || { echo "STOP: $AAB is niet ondertekend"; exit 1; }
echo
echo "Klaar: $AAB (versionCode $CODE)"
echo "Upload dit bestand in Play Console > Dishloopr > Testen > Interne tests > Nieuwe release maken."
open -R "$AAB"
