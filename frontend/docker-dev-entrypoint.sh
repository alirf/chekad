#!/bin/sh
# This file is bind-mounted into Linux; .gitattributes enforces LF endings.
set -eu

expected_lock_hash="$(sha256sum package-lock.json | cut -d ' ' -f 1)"
installed_lock_hash=""

if [ -f node_modules/.package-lock.sha256 ]; then
  installed_lock_hash="$(cat node_modules/.package-lock.sha256)"
fi

if [ "$expected_lock_hash" != "$installed_lock_hash" ]; then
  echo "package-lock.json changed; synchronizing frontend dependencies..."
  npm install --prefer-offline --no-audit --no-fund
  printf '%s\n' "$expected_lock_hash" > node_modules/.package-lock.sha256
fi

exec npm run dev -- --hostname 0.0.0.0
