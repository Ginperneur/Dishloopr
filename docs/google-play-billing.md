# Owner Pro via Google Play Billing (Android)

In the Android app Owner Pro is sold through Google Play, the twin of the Apple flow in the iOS app.

## How it works

- `android/app/src/main/java/com/dishloopr/app/ProStorePlugin.java` (Play Billing Library 9) exposes the same `ProStore` plugin as `ios/App/App/ProStorePlugin.swift`; `src/lib/storePro.ts` picks the store by platform.
- A purchase carries the Dishloopr user id as `obfuscatedAccountId`. The app sends only the purchase token to `google-pro-verify`.
- `supabase/functions/_shared/googlePro.ts` reads the token at the Play Developer API (`purchases.subscriptionsv2`), stores it in `owner_pro_subscriptions` with provider `google`, and acknowledges it. The device never acknowledges, so a purchase the server never saw is refunded by Google after 3 days.
- `google-pro-notifications` receives Real-time Developer Notifications (Pub/Sub push) and re-reads the token at Google; the message itself is never trusted.
- Plan changes link to the previous token (`linkedPurchaseToken`); that old row is set inactive.

## One-time setup

1. Play Console, app `com.dishloopr.app`: set up a payments profile (merchant account).
2. Monetize > Subscriptions: create `com.dishloopr.app.pro.monthly` and `com.dishloopr.app.pro.yearly`, each with one auto-renewing base plan (P1M / P1Y), Netherlands, prices incl. VAT, and activate them. Products can only be created after an APK/AAB with the BILLING permission has been uploaded to a test track.
3. Google Cloud: create a service account, create a JSON key, and enable the Google Play Android Developer API. In Play Console > Users and permissions, invite the service account's e-mail with "View financial data" and "Manage orders and subscriptions" for this app.
4. Supabase secret `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` = the whole JSON key.
5. Google Cloud Pub/Sub: create topic `play-rtdn`, grant `google-play-developer-notifications@system.gserviceaccount.com` the Publisher role, and add a push subscription to `https://<project>.supabase.co/functions/v1/google-pro-notifications`. In Play Console > Monetization setup, enter the topic and send a test notification.
6. Play Console > License testing: add the tester Google accounts, so test purchases are free and renew every few minutes.

Checks: `deno run -A --config supabase/tests/deno.json supabase/tests/google-pro.ts`.

## Release build

`bash ~/dishloopr-werk/android-build/scripts/play-klaarzetten.sh [branch]` builds a signed `.aab` with a fresh versionCode (yymmddHH). The first run creates the upload key in `~/dishloopr-keys/`; the password is asked on every run and never stored. Play Console only accepts the subscriptions in step 2 after a build with the BILLING permission is on a test track, so upload the first `.aab` to Internal testing.
