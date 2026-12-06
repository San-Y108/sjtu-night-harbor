#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/web"
echo "Deploying minimal sleep support app (/sleep) to Vercel..."
DEPLOY_URL=$(vercel deploy --prod --yes)
echo "Deployed: $DEPLOY_URL"

ALIAS_DOMAIN="sjtu-sleep-app.vercel.app"
if ! vercel alias set "$DEPLOY_URL" "$ALIAS_DOMAIN"; then
  ALIAS_DOMAIN="wanan-sjtu.vercel.app"
  vercel alias set "$DEPLOY_URL" "$ALIAS_DOMAIN"
fi

echo ""
echo "Live URLs:"
echo "  - Sleep App Direct: https://${ALIAS_DOMAIN}"
echo "  - Production Route: https://web-inky-eta-97.vercel.app/sleep"
