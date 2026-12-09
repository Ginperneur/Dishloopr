#!/bin/bash
# Checks the account deletion migration on a throwaway local Postgres (brew install postgresql@17).
# Usage from the repo root: bash supabase/tests/account-deletion-sql.sh
set -e
export LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8
S=$(mktemp -d)
rm -rf $S; mkdir -p $S
initdb -D $S/data -U postgres >/dev/null 2>&1
pg_ctl -D $S/data -o "-p 55432 -k $S -c listen_addresses=''" -l $S/log start >/dev/null
trap 'pg_ctl -D $S/data stop >/dev/null; rm -rf $S' EXIT
P() { psql -h $S -p 55432 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
P <<'EOF'
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TYPE public.restaurant_claim_status AS ENUM ('unclaimed','claimed','locked');
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE);
CREATE TABLE public.reviews (id serial, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE);
CREATE TABLE public.user_stats (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE);
CREATE TABLE public.restaurants (id uuid PRIMARY KEY, claimed_by_owner_id uuid REFERENCES auth.users(id), claim_status restaurant_claim_status NOT NULL DEFAULT 'unclaimed', owner_tier text NOT NULL DEFAULT 'basic');
CREATE TABLE public.newsletter_placements (id serial, user_id uuid NOT NULL REFERENCES auth.users(id), title text);
CREATE TABLE public.claim_requests (id serial, reviewed_by uuid REFERENCES auth.users(id));
CREATE TABLE public.owner_pro_subscriptions (user_id uuid NOT NULL, status text, provider text);
CREATE TABLE public.restaurant_managers (restaurant_id uuid, user_id uuid NOT NULL, accepted_at timestamptz);
CREATE TABLE public.restaurant_claims (restaurant_id uuid, user_id uuid NOT NULL, phone_number text);
CREATE FUNCTION public.is_owner_pro(_u uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM owner_pro_subscriptions WHERE user_id=_u AND status='active') $$;
CREATE FUNCTION public.sync_owner_pro_restaurants(_user_id uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN UPDATE restaurants r SET owner_tier = CASE WHEN is_owner_pro(_user_id) THEN 'pro' ELSE 'basic' END
 WHERE r.id IN (SELECT restaurant_id FROM restaurant_managers WHERE user_id=_user_id AND accepted_at IS NOT NULL); END $$;
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b');
INSERT INTO profiles VALUES ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b');
INSERT INTO reviews(user_id) VALUES ('00000000-0000-0000-0000-00000000000a');
INSERT INTO user_stats VALUES ('00000000-0000-0000-0000-00000000000a');
INSERT INTO restaurants VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','claimed','pro'),('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a','claimed','pro');
INSERT INTO restaurant_managers VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',now()),('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a',now()),('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000b',now());
INSERT INTO restaurant_claims VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','0612345678');
INSERT INTO newsletter_placements(user_id,title) VALUES ('00000000-0000-0000-0000-00000000000a','promo');
INSERT INTO claim_requests(reviewed_by) VALUES ('00000000-0000-0000-0000-00000000000a');
INSERT INTO owner_pro_subscriptions VALUES ('00000000-0000-0000-0000-00000000000a','active','google'),('00000000-0000-0000-0000-00000000000b','active','stripe');
EOF
M=${1:-supabase/migrations/20261209100000_account_deletion.sql}
P -f $M; P -f $M; echo "migration twice: OK"
P -c "SELECT prepare_account_deletion('00000000-0000-0000-0000-00000000000a')" -c "DELETE FROM auth.users WHERE id='00000000-0000-0000-0000-00000000000a'"
P -A -t -c "SELECT 'restaurant', right(id::text,1), claim_status, coalesce(claimed_by_owner_id::text,'null'), owner_tier FROM restaurants ORDER BY id" \
  -c "SELECT 'counts profiles,reviews,stats,claims,managers,pro', (SELECT count(*) FROM profiles), (SELECT count(*) FROM reviews), (SELECT count(*) FROM user_stats), (SELECT count(*) FROM restaurant_claims), (SELECT count(*) FROM restaurant_managers), (SELECT count(*) FROM owner_pro_subscriptions)" \
  -c "SELECT 'placement kept', coalesce(user_id::text,'null'), title FROM newsletter_placements" \
  -c "SELECT 'claim_request kept', coalesce(reviewed_by::text,'null') FROM claim_requests" \
  -c "SELECT 'anon can execute', has_function_privilege('authenticated','public.prepare_account_deletion(uuid)','EXECUTE')"
