#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Manuel Blasaditsch
# SPDX-License-Identifier: AGPL-3.0-or-later
# Submit all URLs from the OpenNews sitemap to IndexNow (Bing, DuckDuckGo, Yandex, AI crawlers).
set -euo pipefail

SITEMAP_SOURCE="${1:-https://opennews-app.pages.dev/sitemap.xml}"
HOST="${INDEXNOW_HOST:-opennews-app.pages.dev}"
KEY="${INDEXNOW_KEY:-060b1e7c93ef2fca3204fdaeacbf2ef5}"
KEY_LOCATION="https://${HOST}/${KEY}.txt"
ENDPOINT="https://api.indexnow.org/indexnow"

if [[ -f "$SITEMAP_SOURCE" ]]; then
  SITEMAP_XML="$(cat "$SITEMAP_SOURCE")"
else
  SITEMAP_XML="$(curl -fsSL "$SITEMAP_SOURCE")"
fi

PAYLOAD="$(SITEMAP_XML="$SITEMAP_XML" HOST="$HOST" KEY="$KEY" KEY_LOCATION="$KEY_LOCATION" node --input-type=module -e '
  const xml = process.env.SITEMAP_XML ?? "";
  const host = process.env.HOST;
  const key = process.env.KEY;
  const keyLocation = process.env.KEY_LOCATION;
  const urlList = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()))];
  if (urlList.length === 0) {
    console.error("Error: sitemap contains no <loc> URLs.");
    process.exit(1);
  }
  console.log(JSON.stringify({ host, key, keyLocation, urlList }));
')"

URL_COUNT="$(node --input-type=module -e 'console.log(JSON.parse(process.argv[1]).urlList.length)' "$PAYLOAD")"
echo "Sending ${URL_COUNT} URLs for ${HOST} to ${ENDPOINT} ..."

TMP_RESP="$(mktemp)"
trap 'rm -f "$TMP_RESP"' EXIT

HTTP_STATUS="$(curl -sS -o "$TMP_RESP" -w "%{http_code}" \
  -X POST "$ENDPOINT" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "$PAYLOAD")"

echo "IndexNow HTTP status: ${HTTP_STATUS}"
if [[ -s "$TMP_RESP" ]]; then
  cat "$TMP_RESP"
  echo ""
fi

if [[ "$HTTP_STATUS" != "200" && "$HTTP_STATUS" != "202" ]]; then
  exit 1
fi
