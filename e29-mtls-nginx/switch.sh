#!/bin/bash
# E29 lab: sets nginx up for one demo, then prints only the lines that changed, as "+ ..." (added) or "- ..." (taken out),
# so the viewer sees the same edit the slide shows. The reload is run on screen after it.
#   switch.sh plain       TLS only, no client check
#   switch.sh on          + ssl_client_certificate, ssl_verify_client on
#   switch.sh info        on, and the error log at info, the access log with $ssl_client_verify
#   switch.sh errorpage   info, and error_page 495/496 with the lab's two pages
#   switch.sh crl         info, and ssl_crl crl/ca.crl.pem
#   switch.sh trusted     on, with ssl_trusted_certificate instead of ssl_client_certificate (a check, no demo)
# Writes work/server.conf (from conf/<state>.conf) and work/nginx.conf (from the lab's nginx.conf). Runs from lab/ or work/.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
if [ -d "$here/conf" ]; then lab=$here; work=$here/work; else lab=$(dirname "$here"); work=$here; fi
state=${1:-}
[ -f "$lab/conf/$state.conf" ] || { echo "usage: switch.sh plain|on|info|errorpage|crl|trusted" >&2; exit 2; }
case $state in info|errorpage|crl) logs=info ;; *) logs=error ;; esac
new_server=$(cat "$lab/conf/$state.conf")
if [ $logs = info ]; then
  new_main=$(awk '
    /^error_log logs\/error.log error;$/ { print "error_log logs/error.log info;"; next }
    /^    access_log logs\/access.log;$/ {
      print "    log_format mtls '\''$remote_addr \"$request\" $status verify=\"$ssl_client_verify\" s_dn=\"$ssl_client_s_dn\"'\'';"
      print "    access_log logs/access.log mtls;"; next }
    { print }' "$lab/nginx.conf")
else
  new_main=$(cat "$lab/nginx.conf")
fi
# The lines that changed, without their indent.
show() { diff <(printf '%s\n' "$1") <(printf '%s\n' "$2") | sed -n -e 's/^> *\(.*[^ ]\)/+ \1/p' -e 's/^< *\(.*[^ ]\)/- \1/p' || true; }
old_main=$(cat "$work/nginx.conf" 2>/dev/null || true)
old_server=$(cat "$work/server.conf" 2>/dev/null || true)
show "$old_main" "$new_main" | grep -v '^- ' || true
show "$old_server" "$new_server" | grep -v '^- ' || true
show "$old_main" "$new_main" | grep '^- ' | grep -v 'error_log\|access_log' || true
show "$old_server" "$new_server" | grep '^- ' || true
printf '%s\n' "$new_main" > "$work/nginx.conf"
printf '%s\n' "$new_server" > "$work/server.conf"
echo "$state" > "$work/.state"
