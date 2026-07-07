#!/usr/bin/env bash
# One-command setup: checks & installs prerequisites (asks first),
# then runs install → onboarding → password → daemon.
#   ./bootstrap.sh            interactive
#   ./bootstrap.sh --yes      auto-approve prerequisite installs
set -euo pipefail
G='\033[0;32m'; Y='\033[1;33m'; B='\033[0;34m'; N='\033[0m'
YES="${1:-}"
ok(){ echo -e "${G}✓${N} $1"; }
ask(){ [ "$YES" = "--yes" ] && return 0; read -rp "$1 [Y/n] " a; [ -z "$a" ] || [[ "$a" =~ ^[Yy] ]]; }
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; cd "$DIR"

echo -e "${B}personalised-ai-os — bootstrap${N}\n"

# 1/3 git + python3 (Xcode Command Line Tools on macOS)
if command -v git >/dev/null && command -v python3 >/dev/null; then
  ok "git + python3"
elif [ "$(uname)" = "Darwin" ]; then
  echo -e "${Y}git/python3 missing — they come with Xcode Command Line Tools.${N}"
  ask "Install Command Line Tools now?" && xcode-select --install || exit 1
  echo "Finish the CLT installer window, then wait here…"
  until command -v git >/dev/null && command -v python3 >/dev/null; do sleep 10; done
  ok "Command Line Tools installed"
else
  echo "Install git and python3 with your package manager, then re-run."; exit 1
fi

# 2/3 Node ≥ 20 (via nvm; leaves any existing Node setup alone)
node_ok(){ command -v node >/dev/null && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ]; }
if node_ok; then ok "Node $(node -v)"
else
  echo -e "${Y}Node ≥22 not found (Claude Code requires ≥22).${N}"
  ask "Install Node 22 via nvm (user-local, no sudo)?" || exit 1
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] || curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
  . "$NVM_DIR/nvm.sh"
  nvm install 22 >/dev/null && nvm alias default 22 >/dev/null
  node_ok && ok "Node $(node -v) (nvm)" || { echo "Node install failed"; exit 1; }
fi

# 3/3 install + onboard + auth — the fast path to working
echo
node packages/cli/src/index.js init --recommended --yes
echo
if [ "$YES" != "--yes" ]; then
  echo -e "${B}Onboarding — tell it about you and your projects once:${N}"
  node packages/cli/src/index.js onboard
  echo
  node packages/cli/src/index.js passwd || true
fi
node packages/cli/src/index.js doctor
node packages/cli/src/index.js models
if [ "$YES" != "--yes" ] && [ "$(uname)" = "Darwin" ]; then
  echo
  ask "Check your dev environment (IDEs) too?" && node packages/cli/src/index.js devtools || true
fi
echo
ok "Ready. Start your assistant:  npm run daemon  →  http://localhost:4747"
[ "$YES" = "--yes" ] || { ask "Start the daemon now?" && exec npm run daemon; }
