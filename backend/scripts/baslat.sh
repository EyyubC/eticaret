#!/usr/bin/env bash
# Medusa'yı izleyicisiz başlatır (Store API: http://localhost:9000).
cd "$(dirname "$0")/.."
export MEDUSA_DISABLE_TELEMETRY=true
exec npx medusa start
