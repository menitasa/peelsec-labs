# E29 and E31: client certificates in nginx

The lab for two videos in the playlist [Certificates with OpenSSL](https://www.youtube.com/playlist?list=PLLS8NgEPSNY0):

- *mTLS with nginx: only your clients get in* (E29): turn on client certificate checking in nginx, and let Alice in.
- *nginx says 400: why, and shutting out one client* (E31): read why nginx turned a client away, revoke one certificate, and see what happens when the list of revoked certificates runs out.

A test CA, a server and five clients, nginx run from this folder only, and a small stand-in app behind it, all on your own computer.

## Run it

For **E29** (Alice's certificate is signed on screen):

```bash
./setup.sh           # makes work/: everything but Alice's certificate
cd work              # every command in the videos runs from here
# sign Alice with the openssl ca command from the video, then:
cd .. && ./setup.sh finish   # signs the expired Alice
./nginx.sh start     # the app on 127.0.0.1:18080, nginx on https://e29.localhost:19443/ (TLS only, no client check yet)
cd work              # then the video's ./switch.sh on, the test, the reload and the curls
```

For **E31** (everything ready, and nginx already checking clients):

```bash
./setup.sh full      # makes work/ with every certificate signed
./nginx.sh start
./nginx.sh reset on  # the check on, both logs empty: the start of the refusals
cd work              # then the video's curls, ./switch.sh info, ./switch.sh errorpage
```

For E31's revoking part from a fresh start: `./setup.sh full`, `./nginx.sh start`, `./nginx.sh reset info`, then `cd work` and the video's `openssl ca -revoke` command. Revoking changes the CA's record, so to try it again, start over with `./setup.sh full`.

Run `./setup.sh` again any time to start over: it stops the lab's nginx and app and makes `work/` again from nothing. At the end: `./nginx.sh stop`.

Needs:

- **OpenSSL 3 or newer** (not LibreSSL, the Mac's own `openssl`). The videos use OpenSSL 4.1.
- **nginx** (`ssl_trusted_certificate` alone checks clients only from 1.27.2; older versions need `ssl_client_certificate`).
- **curl**, and **Python 3** for the stand-in app.

On a Mac: `brew install openssl nginx curl`. On my Mac, the curl that comes with macOS failed against the lab's nginx, so the videos put Homebrew's first: `export PATH="$(brew --prefix curl)/bin:$PATH"`.

## What `setup.sh` makes (in `work/`)

| File | What it is |
|---|---|
| `certs/ca.cert.pem`, `private/ca.key.pem` | "PeelSec Lab Root CA": RSA 4096, the key locked with the test password in `pass.txt` (`test-only`), and name constraints: it can only vouch for names under `localhost` and addresses at `example.com` |
| `openssl-ca.cnf`, `index.txt`, `serial`, `crlnumber`, `newcerts/` | the CA's settings (a copy of `ca.cnf`) and its record of every certificate it signed |
| `certs/e29.cert.pem`, `private/e29.key.pem` | the server, `e29.localhost` (server auth), serial 1000; also tried as a client certificate, and refused |
| `certs/carol.cert.pem`, `private/carol.key.pem` | Carol, a client who is never revoked, serial 1001 |
| `certs/alice.cert.pem`, `private/alice.key.pem`, `csr/alice.csr.pem` | Alice, the client who gets in (client auth), serial 1002. Her certificate comes from the video's `openssl ca` command, or from `setup.sh full` |
| `certs/alice-expired.cert.pem`, `private/alice-expired.key.pem` | Alice, expired (January 2025), serial 1003 |
| `other-ca/`, `certs/bob.cert.pem`, `private/bob.key.pem` | "Other Lab CA", and Bob: a valid client certificate, just not from our CA |
| `nginx.conf`, `server.conf` | nginx's main file and the lab's `server` block |
| `switch.sh` | changes nginx's config for one demo and prints only the lines it adds (`+`) or takes out (`-`); then you reload |
| `html/errors/495.html`, `496.html` | the two custom pages for `error_page` (E31) |
| `crl/` | empty until you write the list of revoked certificates (E31) |
| `logs/error.log`, `logs/access.log` | nginx's logs |

## The states of `switch.sh`

| State | What it adds | Video |
|---|---|---|
| `plain` | TLS only, no client check (after `setup.sh`) | E29, the start |
| `on` | `ssl_client_certificate certs/ca.cert.pem;` and `ssl_verify_client on;` | E29; E31, the start (`./nginx.sh reset on`) |
| `trusted` | `on`, with `ssl_trusted_certificate` instead of `ssl_client_certificate` | E29, in a table only (no demo) |
| `info` | `on`, the error log at `info`, and an access log with `$ssl_client_verify` | E31 (the revoking part starts here: `./nginx.sh reset info`) |
| `errorpage` | `info`, and `error_page 495` and `496` with the lab's two pages | E31 |
| `crl` | `info`, and `ssl_crl crl/ca.crl.pem;` | E31 |

After `./switch.sh <state>`, reload: `nginx -p . -c nginx.conf -e logs/error.log -s reload`. The `-p`, `-c` and `-e` options keep nginx inside this folder; on your own server it is just `nginx -s reload`. `../nginx.sh reset on` sets a state and empties both logs.

## Where the lab differs from a real server

- Port 19443, not 443, so it needs no admin rights, and nginx listens on `127.0.0.1` only.
- The CA key's password is in a file (`-passin file:pass.txt`) so the commands run with no prompt. A real CA key never sits next to its password.
- The stand-in app answers every request with "Hello from the e29 lab app".

## Safety

- Tried on a Mac only (OpenSSL 4.1, Homebrew's nginx and curl, Chrome). Other systems and browsers were not tried.
- Test names only (`e29.localhost`, `alice@example.com`). nginx and the app listen on `127.0.0.1` only, and nothing connects out.
- Nothing is added to your system's trust store or keychain: the lab's CA is trusted only where a command names it (`--cacert`, `-CAfile`). E29 imports Alice's `.p12` into a browser; if you do that, delete it from your keychain when you're done.
- Throwaway test keys. Never use them for anything real.
