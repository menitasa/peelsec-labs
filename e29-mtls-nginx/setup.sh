#!/bin/bash
# The lab for two PeelSec videos: "mTLS with nginx: only your clients get in" (E29) and
# "nginx says 400: why, and shutting out one client" (E31).
# Makes work/ from nothing, next to this script: a test CA ("PeelSec Lab Root CA"), the server e29.localhost,
# Alice, Carol, an expired Alice, and Bob from another CA ("Other Lab CA"), plus nginx's files for the lab.
# Test names only. Nothing connects out, and nothing is added to your system's trust or keychain.
# Run it again any time to start over: it stops the lab's nginx and app, and deletes work/ first.
#
#   ./setup.sh          for E29: stops before Alice's certificate, so you sign it yourself, as the video does
#                       (cd work, then the openssl ca command on screen); then ./setup.sh finish
#   ./setup.sh finish   after you signed Alice: signs the expired Alice
#   ./setup.sh full     for E31: everything, Alice signed too
#
# The serial numbers follow the order: the server 1000, Carol 1001, Alice 1002, the expired Alice 1003.
# These keys are throwaway test keys. Never use them for anything real.
set -euo pipefail
exec < /dev/null   # OpenSSL can ask the console for the key password when stdin is a pipe, even with -passin
cd "$(dirname "$0")"
phase=${1:-start}
case $phase in start|finish|full) ;; *) echo "usage: ./setup.sh [finish|full]" >&2; exit 2 ;; esac
v="$(openssl version)"
case "$v" in
  *LibreSSL*) echo "This openssl is LibreSSL ($v). Install OpenSSL 3 or newer (on a Mac: brew install openssl) and put it first on your PATH." >&2; exit 1 ;;
esac
major=$(echo "$v" | sed -n 's/^OpenSSL \([0-9][0-9]*\)\..*/\1/p')
if [ -z "$major" ] || [ "$major" -lt 3 ]; then echo "These commands need OpenSSL 3 or newer; found: $v" >&2; exit 1; fi
sign() { openssl ca -config openssl-ca.cnf -passin file:pass.txt -batch -notext "$@" 2>/dev/null; }
# The expired Alice, serial 1003: only after Alice (1002), so the serials match the videos.
finish() {
  [ -f certs/alice.cert.pem ] || { echo "./setup.sh finish: certs/alice.cert.pem is missing: sign Alice first (or run ./setup.sh full)" >&2; exit 1; }
  [ "$(cat serial)" = 1003 ] || { echo "./setup.sh finish: the next serial is $(cat serial), not 1003: start again with ./setup.sh" >&2; exit 1; }
  sign -extensions client_cert -startdate 20250101000000Z -enddate 20250201000000Z -in csr/alice-expired.csr.pem -out certs/alice-expired.cert.pem
  echo "finish: alice-expired signed (serial 1003)"
}
if [ $phase = finish ]; then [ -d work ] || { echo "no work/: run ./setup.sh first" >&2; exit 1; }; cd work; finish; exit 0; fi
./nginx.sh stop >/dev/null 2>&1 || true
rm -rf work && mkdir work && cd work
mkdir -p certs private csr newcerts crl logs temp html/errors
chmod 700 private
touch index.txt
echo 1000 > serial
echo 1000 > crlnumber
cp ../ca.cnf openssl-ca.cnf
# The CA key's password, a test value in a file, so the commands sign with no prompt (-passin file:pass.txt).
# A real CA key never sits next to its password: on your own CA, leave -passin out and type it.
echo test-only > pass.txt
P=(-passin file:pass.txt)
# Our CA: RSA 4096, the key locked with the test password, 10 years, and name constraints:
# it can only vouch for names under localhost and addresses at example.com.
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -aes256 -pass file:pass.txt -out private/ca.key.pem 2>/dev/null
chmod 400 private/ca.key.pem
openssl req -config openssl-ca.cnf -new -x509 -key private/ca.key.pem "${P[@]}" -days 3650 -extensions v3_ca -out certs/ca.cert.pem
chmod 444 certs/ca.cert.pem
ec=(-newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc)
# The server (serial 1000) and Carol (1001); Alice's key and request (her certificate is 1002);
# the expired Alice's key and request (signed by finish, 1003).
openssl req -new "${ec[@]}" -keyout private/e29.key.pem -out csr/e29.csr.pem -subj "/CN=e29.localhost" -addext "subjectAltName=DNS:e29.localhost" 2>/dev/null
sign -extensions server_cert -in csr/e29.csr.pem -out certs/e29.cert.pem
openssl req -new "${ec[@]}" -keyout private/carol.key.pem -out csr/carol.csr.pem -subj "/CN=carol" -addext "subjectAltName=email:carol@example.com" 2>/dev/null
sign -extensions client_cert -in csr/carol.csr.pem -out certs/carol.cert.pem
openssl req -new "${ec[@]}" -keyout private/alice.key.pem -out csr/alice.csr.pem -subj "/CN=alice" -addext "subjectAltName=email:alice@example.com" 2>/dev/null
openssl req -new "${ec[@]}" -keyout private/alice-expired.key.pem -out csr/alice-expired.csr.pem -subj "/CN=alice-expired" -addext "subjectAltName=email:alice@example.com" 2>/dev/null
# Another CA, "Other Lab CA", and Bob: a real, valid client certificate, just not from our CA.
mkdir -p other-ca/private other-ca/certs && chmod 700 other-ca/private
openssl req -x509 "${ec[@]}" -keyout other-ca/private/ca.key.pem -out other-ca/certs/ca.cert.pem -days 3650 -subj "/O=Other Lab/CN=Other Lab CA" \
  -addext "basicConstraints=critical,CA:true,pathlen:0" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req -new "${ec[@]}" -keyout private/bob.key.pem -out csr/bob.csr.pem -subj "/CN=bob" -addext "subjectAltName=email:bob@example.com" 2>/dev/null
printf 'basicConstraints=critical,CA:false\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=clientAuth\nsubjectAltName=email:bob@example.com\n' > other-ca/client.ext
openssl x509 -req -in csr/bob.csr.pem -CA other-ca/certs/ca.cert.pem -CAkey other-ca/private/ca.key.pem -CAcreateserial -days 365 -extfile other-ca/client.ext -out certs/bob.cert.pem 2>/dev/null
chmod 600 private/*.key.pem 2>/dev/null; chmod 400 private/ca.key.pem
# nginx's files: the main file, the switch script and the server block (state plain: TLS only), the two error pages.
cp ../switch.sh switch.sh
./switch.sh plain >/dev/null
printf '<html>\n<head><title>PeelSec custom 495</title></head>\n<body>\n<h1>Custom page: your certificate was refused (495)</h1>\n</body>\n</html>\n' > html/errors/495.html
printf '<html>\n<head><title>PeelSec custom 496</title></head>\n<body>\n<h1>Custom page: no certificate sent (496)</h1>\n</body>\n</html>\n' > html/errors/496.html
if [ $phase = full ]; then
  # Alice, by the same command as the video (serial 1002), then the expired Alice (1003).
  openssl ca -config openssl-ca.cnf -passin file:pass.txt -batch -extensions client_cert -notext -in csr/alice.csr.pem -out certs/alice.cert.pem 2>/dev/null
  finish
  echo "work/ ready: PeelSec Lab Root CA; e29.localhost 1000, carol 1001, alice 1002, alice-expired 1003; Other Lab CA and bob; nginx state plain. Next: ./nginx.sh start"
else
  echo "work/ ready: e29.localhost 1000, carol 1001; Alice's key and request (sign her certificate as in the video, from work/); Other Lab CA and bob; nginx state plain. After you sign Alice: ./setup.sh finish"
fi
