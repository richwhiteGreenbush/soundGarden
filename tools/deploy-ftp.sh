#!/usr/bin/env bash
# Deploy Sound Garden to the live server (https://inventoriumlabs.com/soundgarden/) over encrypted FTP.
# Same Pair shared-hosting account and pattern as VisualHedy's scripts/deploy-ftp.sh.
#
#   npm run deploy                 build + upload site and API + remove stale bundles + verify
#   SKIP_BUILD=1 npm run deploy    upload the dist/ that is already built
#
# Nothing about the account is stored in this repo:
# - FTP_USER, FTP_IP and SOUNDGARDEN_SALT come from the environment or the git-ignored deploy/ftp.env
#   (KEY=value lines). Keep SOUNDGARDEN_SALT the same between deploys: it salts the hashed visitor ids
#   that count plays and hearts once per day.
# - The password comes from $FTP_PASSWORD, or else the macOS login keychain entry of the shared
#   inventoriumlabs.com account (service "vhedy-ftp", set FTP_KEYCHAIN_SERVICE to use another).
#
# The live database (api/db/soundgarden.sqlite) is uploaded only when the server has none, so a deploy
# never wipes real plays, hearts or shared songs.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f deploy/ftp.env ]]; then
  while IFS='=' read -r key value || [[ -n "$key" ]]; do
    key="${key#export }"
    [[ "$key" == "FTP_USER" || "$key" == "FTP_IP" || "$key" == "SOUNDGARDEN_SALT" ]] || continue
    value="${value%$'\r'}"; value="${value%\"}"; value="${value#\"}"; value="${value%\'}"; value="${value#\'}"
    [[ -z "${!key:-}" ]] && printf -v "$key" '%s' "$value"
  done < deploy/ftp.env
fi
for v in FTP_USER FTP_IP SOUNDGARDEN_SALT; do
  if [[ -z "${!v:-}" ]]; then
    echo "Missing $v: set it in the environment or in deploy/ftp.env (see the top of this script)." >&2
    exit 1
  fi
done
if [[ -z "${FTP_PASSWORD:-}" ]]; then
  FTP_PASSWORD="$(security find-generic-password -s "${FTP_KEYCHAIN_SERVICE:-vhedy-ftp}" -a "$FTP_USER" -w 2>/dev/null || true)"
fi
if [[ -z "${FTP_PASSWORD:-}" ]]; then
  echo "No FTP password: set FTP_PASSWORD or add it to the keychain (see the top of this script)." >&2
  exit 1
fi

# Pair's TLS certificate is *.pairserver.com: connect to the site's IP but verify against that name.
FTP_TLS_NAME="${FTP_TLS_NAME:-ftp.pairserver.com}"
REMOTE_DIR="${REMOTE_DIR:-public_html/inventoriumlabs.com/soundgarden}"
SITE_URL="${SITE_URL:-https://inventoriumlabs.com/soundgarden/}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
NETRC="$TMP/netrc"
( umask 077; printf 'machine %s login %s password %s\n' "$FTP_TLS_NAME" "$FTP_USER" "$FTP_PASSWORD" > "$NETRC" )

ftp() {
  curl -sS --ssl-reqd --netrc-file "$NETRC" --retry 3 --max-time 120 \
    --connect-to "$FTP_TLS_NAME:21:$FTP_IP:21" "$@"
}
URL="ftp://$FTP_TLS_NAME/$REMOTE_DIR"
put() { ftp --ftp-create-dirs -T "$1" "$URL/$2"; }

if [[ -z "${SKIP_BUILD:-}" ]]; then
  echo "==> Building"
  npm run build
fi
[[ -f dist/index.html && -f dist/play.html ]] || { echo "dist/ is missing; run the build first." >&2; exit 1; }
[[ -f api/vendor/autoload.php ]] || { echo "api/vendor is missing; run composer install in api/." >&2; exit 1; }
[[ -f api/db/soundgarden.sqlite ]] || { echo "api/db/soundgarden.sqlite is missing; run npm run db:init." >&2; exit 1; }

# Files to send, as "local<TAB>remote". The two HTML pages go last so a visitor never gets a page that
# points at bundles that aren't uploaded yet.
LIST="$TMP/files"
: > "$LIST"
( cd dist && find . -type f ! -name '*.map' ! -name 'index.html' ! -name 'play.html' | sort ) | while IFS= read -r f; do
  f="${f#./}"; printf 'dist/%s\t%s\n' "$f" "$f" >> "$LIST"
done
for f in api/index.php api/.htaccess; do printf '%s\t%s\n' "$f" "$f" >> "$LIST"; done
find api/src api/vendor -type f | sort | while IFS= read -r f; do printf '%s\t%s\n' "$f" "$f" >> "$LIST"; done

# Server-only settings, and a second lock on the database folder (api/.htaccess already forbids it).
printf "<?php\nreturn ['SOUNDGARDEN_SALT' => %s];\n" "$(php -r 'echo var_export($argv[1], true);' "$SOUNDGARDEN_SALT")" > "$TMP/config.local.php"
printf 'Require all denied\n' > "$TMP/db.htaccess"
printf '%s\t%s\n' "$TMP/config.local.php" api/config.local.php "$TMP/db.htaccess" api/db/.htaccess >> "$LIST"

echo "==> Checking for a live database"
remote_db="$(ftp --list-only "$URL/api/db/" 2>/dev/null || true)"
if grep -qx 'soundgarden.sqlite' <<< "${remote_db//$'\r'/}"; then
  echo "    live database found: leaving it as it is"
else
  echo "    none yet: uploading the seeded database"
  printf '%s\t%s\n' api/db/soundgarden.sqlite api/db/soundgarden.sqlite >> "$LIST"
fi
printf 'dist/index.html\tindex.html\ndist/play.html\tplay.html\n' >> "$LIST"

# iCloud Drive (this repo is on ~/Desktop) can leave sync-conflict copies like "index 2.html": never upload one.
if cut -f2 "$LIST" | grep -Eq '[[:space:]][0-9]+(\.[^/]*)?(/|$)'; then
  echo "Files named like iCloud sync-conflict copies; nothing was uploaded:" >&2
  cut -f2 "$LIST" | grep -E '[[:space:]][0-9]+(\.[^/]*)?(/|$)' | head -20 >&2
  exit 1
fi

total="$(wc -l < "$LIST" | tr -d ' ')"
echo "==> Uploading $total files to $REMOTE_DIR"
n=0
while IFS=$'\t' read -r local remote; do
  put "$local" "$remote"
  n=$((n + 1))
  (( n % 50 == 0 )) && echo "    $n/$total"
done < "$LIST"
echo "    $n/$total uploaded"

echo "==> Removing stale bundles from assets/"
remote_assets="$(ftp --list-only "$URL/assets/" || true)"
while IFS= read -r rf; do
  rf="${rf%$'\r'}"
  [[ -z "$rf" || "$rf" == "." || "$rf" == ".." ]] && continue
  if [[ ! -e "dist/assets/$rf" ]]; then
    ftp -o /dev/null -Q "DELE $REMOTE_DIR/assets/$rf" "ftp://$FTP_TLS_NAME/" && echo "    deleted assets/$rf"
  fi
done <<< "$remote_assets"

echo "==> Verifying $SITE_URL"
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 60 "$1"; }
bundle="$(grep -o 'assets/play-[^"]*\.js' dist/play.html | head -1)"
live_bundle="$(curl -fsS --max-time 30 "${SITE_URL}play.html" | grep -o 'assets/play-[^"]*\.js' | head -1 || true)"
featured="$(curl -sS --max-time 30 "${SITE_URL}api/sounds/featured" || true)"
c_index="$(code "$SITE_URL")"; c_play="$(code "${SITE_URL}play.html")"; c_js="$(code "$SITE_URL$bundle")"
c_songs="$(code "${SITE_URL}songs/curated.json")"; c_db="$(code "${SITE_URL}api/db/soundgarden.sqlite")"
c_cfg="$(code "${SITE_URL}api/config.local.php")"; c_vendor="$(code "${SITE_URL}api/vendor/autoload.php")"
echo "    index $c_index, play.html $c_play, $bundle $c_js (live page uses $live_bundle), songs/curated.json $c_songs"
echo "    private: api/db $c_db, api/config.local.php $c_cfg, api/vendor $c_vendor (all should be 403)"
echo "    api/sounds/featured: ${featured:0:120}"
fail=0
[[ "$c_index" == 200 && "$c_play" == 200 && "$c_js" == 200 && "$c_songs" == 200 && "$live_bundle" == "$bundle" ]] || fail=1
[[ "$c_db" == 403 && "$c_cfg" == 403 && "$c_vendor" == 403 ]] || fail=1
[[ "$featured" == '{"items":['* ]] || fail=1
if (( fail )); then
  echo "Verification FAILED" >&2
  exit 1
fi
echo "==> Live: $SITE_URL"
