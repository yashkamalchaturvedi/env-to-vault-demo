# ------------------------------------------------------------------
# env-to-vault-demo -- NON-SECRET configuration.
#
# There is no .env file in this project. The API key lives in a 1Claw
# vault; this file only tells the app which vault to open and how to
# authenticate to it.
#
#   cp env.example.sh ~/.env-to-vault-demo.env
#   $EDITOR ~/.env-to-vault-demo.env
#   source ~/.env-to-vault-demo.env && npx netlify-cli dev
# ------------------------------------------------------------------

# Which vault, and which secret inside it (neither is sensitive).
export ONECLAW_VAULT_ID=""
export ONECLAW_SECRET_PATH="demo/acme-api-key"

# The agent key ("ocv_...") that unlocks the vault. This is the one
# credential that cannot live in the vault, so keep it out of the repo.
# Store it in the macOS Keychain once:
#
#   security add-generic-password -a "$USER" -s env-to-vault-demo-1claw -w
#   (paste the ocv_... key, then press Return)
#
export ONECLAW_AGENT_API_KEY="$(security find-generic-password -a "$USER" -s env-to-vault-demo-1claw -w 2>/dev/null)"
#
# On Netlify, set ONECLAW_AGENT_API_KEY and ONECLAW_VAULT_ID as site
# environment variables instead and delete the lines above.

# export ONECLAW_BASE_URL="https://api.1claw.co"   # optional, this is the default
