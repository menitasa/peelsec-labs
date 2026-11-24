#!/bin/bash
# E29 lab: starts and stops the stand-in app (127.0.0.1:18080) and the lab's own nginx (127.0.0.1:19443), run from
# work/ with -p and -c, so your system's nginx config is never touched. -e logs/error.log too: without it, nginx
# opens its default error log (the path in nginx -V) before it reads the lab's config.
#   ./nginx.sh start           the app, then nginx in the state switch.sh last set (plain after setup.sh)
#   ./nginx.sh stop            both
#   ./nginx.sh reset [state]   state plain (or the one named), nginx reloaded, then both logs emptied
#                              (E31's refusals start from "reset on": the check on, the logs empty)
set -euo pipefail
work="$(cd "$(dirname "$0")" && pwd)/work"
[ -d "$work" ] || { echo "no work/: run setup.sh first" >&2; exit 1; }
cd "$work"
ngx() { nginx -p "$work/" -c nginx.conf -e logs/error.log "$@"; }
case ${1:-} in
  start)
    if ! { [ -f logs/app.pid ] && kill -0 "$(cat logs/app.pid)" 2>/dev/null; }; then
      nohup python3 -I ../app.py >/dev/null 2>&1 &
      echo $! > logs/app.pid
    fi
    if [ -f logs/nginx.pid ] && kill -0 "$(cat logs/nginx.pid)" 2>/dev/null; then ngx -s reload; else ngx; fi
    for i in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null http://127.0.0.1:18080/ && break; sleep 0.3; done
    echo "running: nginx on https://e29.localhost:19443/ (state $(cat .state)), app on 127.0.0.1:18080"
    ;;
  stop)
    if [ -f logs/nginx.pid ] && kill -0 "$(cat logs/nginx.pid)" 2>/dev/null; then ngx -s stop; fi
    for i in 1 2 3 4 5 6 7 8 9 10; do [ -f logs/nginx.pid ] || break; sleep 0.2; done
    if [ -f logs/app.pid ]; then kill "$(cat logs/app.pid)" 2>/dev/null || true; rm -f logs/app.pid; fi
    echo "stopped"
    ;;
  reset)
    ./switch.sh "${2:-plain}" >/dev/null
    if [ -f logs/nginx.pid ] && kill -0 "$(cat logs/nginx.pid)" 2>/dev/null; then ngx -s reload; sleep 1; fi
    : > logs/error.log; : > logs/access.log
    echo "reset: state ${2:-plain}, logs empty"
    ;;
  *) echo "usage: nginx.sh start|stop|reset" >&2; exit 2 ;;
esac
