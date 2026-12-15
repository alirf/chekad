#!/bin/sh
# This file is bind-mounted into Linux; .gitattributes enforces LF endings.
set -eu

source_config="/etc/nginx/source/nginx.conf"
generated_config="/etc/nginx/nginx.conf"
: "${PUBLIC_SITE_ORIGIN:=http://localhost:8080}"

case "$PUBLIC_SITE_ORIGIN" in
  *[!A-Za-z0-9:/._-]*)
    echo "PUBLIC_SITE_ORIGIN contains unsupported characters." >&2
    exit 1
    ;;
esac

if ! grep -Fq 'server frontend:3000;' "$source_config"; then
  echo "Could not find the production frontend upstream in nginx.conf." >&2
  exit 1
fi

# Reuse the production routes and rate limits, changing only the frontend
# upstream. API Origin is normalized to the configured site origin so the
# backend's same-origin checks also work from the loopback-only dev URL.
awk -v origin="$PUBLIC_SITE_ORIGIN" '
  {
    if ($0 ~ /server frontend:3000;/) {
      sub(/server frontend:3000;/, "server frontend-dev:3000;")
    }
    print
    if ($0 ~ /proxy_set_header Host /) {
      print "      proxy_set_header Origin " origin ";"
    }
  }
' "$source_config" > "$generated_config"

if ! grep -Fq 'server frontend-dev:3000;' "$generated_config"; then
  echo "Failed to configure the development frontend upstream." >&2
  exit 1
fi

nginx -t
exec nginx -g 'daemon off;'
