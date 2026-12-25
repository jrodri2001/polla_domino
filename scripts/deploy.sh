#!/bin/bash
# Build and restart one site on this machine.
#
#   npm run deploy:dev    # builds the dev checkout as it is now
#   npm run deploy:live   # pulls main from GitHub, then builds the live checkout
#
# Finds each checkout by its branch (`dev` or `main`) with `git worktree list`.
# Backs up the database first. If the build or the health check fails, it puts
# the previous build back. It never restores the database by itself.
set -euo pipefail

fail() { echo "Deploy stopped: $*" >&2; exit 1; }

checkout_for() {
  git worktree list --porcelain | awk -v ref="refs/heads/$1" '
    /^worktree / { dir = substr($0, 10) }
    $1 == "branch" && $2 == ref { print dir }'
}

healthy() {
  local i
  for i in $(seq 1 30); do
    if curl -fsS -o /dev/null --max-time 5 "http://127.0.0.1:$1/login" 2>/dev/null; then return 0; fi
    sleep 1
  done
  return 1
}

main() {
  local target="${1:-}" branch app port config env_file db
  case "$target" in
    dev)  branch=dev;  app=polla-dev;    port=3001; config=ecosystem.dev.config.js; env_file=.env.development.local; db=data/dev.db ;;
    live) branch=main; app=polla-domino; port=3005; config=ecosystem.config.js;     env_file=.env.local;             db=data/polla.db ;;
    *) fail "say which site: dev or live" ;;
  esac

  local dir; dir="$(checkout_for "$branch")"
  [ -n "$dir" ] || fail "no checkout of the '$branch' branch on this machine"
  cd "$dir"

  local name
  for name in AUTH_SECRET DEFAULT_PLAYER_PASSWORD; do
    grep -Eq "^$name=.+" "$env_file" || fail "$name is not set in $dir/$env_file"
  done

  local before; before="$(git rev-parse HEAD)"
  if [ "$target" = live ]; then
    [ -z "$(git status --porcelain --untracked-files=no)" ] || fail "uncommitted changes in $dir"
    git fetch origin main
    git merge-base --is-ancestor HEAD origin/main || fail "local main has commits that are not on GitHub"
  fi

  if [ -f "$db" ]; then
    mkdir -p data/backups
    chmod 700 data/backups
    local backup; backup="data/backups/$(basename "$db" .db)-$(date +%Y%m%d-%H%M%S).db"
    ( umask 077; node -e '
      const Database = require("better-sqlite3");
      const db = new Database(process.argv[1], { readonly: true });
      db.backup(process.argv[2]).then(() => db.close());
    ' "$db" "$backup" )
    echo "Database backed up to $dir/$backup"
  fi

  if [ "$target" = live ]; then git merge --ff-only origin/main; fi

  rm -rf .next.previous
  if [ -d .next ]; then cp -Rp .next .next.previous; fi

  if npm ci && npm run build && pm2 startOrRestart "$config" && healthy "$port"; then
    rm -rf .next.previous
    echo "Deployed $target ($(git rev-parse --short HEAD)) on port $port"
    return 0
  fi

  echo "Deploy failed, putting the previous build back" >&2
  if [ "$target" = live ]; then git reset --keep "$before"; fi
  npm ci || true
  if [ -d .next.previous ]; then
    rm -rf .next
    mv .next.previous .next
    pm2 startOrRestart "$config"
    healthy "$port" || fail "the previous build is not responding either; check: pm2 logs $app"
  fi
  fail "$target is back on its previous build"
}

main "$@"
