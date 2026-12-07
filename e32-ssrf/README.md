# Lab Shop (SSRF)

The test shop from PeelSec's video "SSRF explained: how a URL steals your cloud keys": a small made-up web shop that runs on your own computer, with two test users and sample data. It has a form that adds a product picture from a URL, so the shop's server fetches whatever URL it gets. That's the SSRF bug, on purpose.

- **Ana Lee**: sign in with **ana** / **ana-lab-pass**.
- **Ben Cole**: sign in with **ben** / **ben-lab-pass**.

> [!WARNING]
> **For learning only. Test only on your own computer. Never deploy this, and never copy its code into a real app.**
> The shop listens only on your own computer (127.0.0.1) and keeps its data in memory. Its fetch reaches only the lab's own made-up "inside": four small stand-ins that the lab starts on 127.0.0.1 (an admin page, a stock service, an imitation of a cloud metadata service and a picture host). Any other address is refused before a connection opens, with "not in the lab", whatever the switches say. Before it starts, the shop checks this itself; if the check fails, it prints "Lab Shop will not start" and stops.
> The "cloud keys" it hands out are fake: every value starts with `LAB-FAKE-`. The metadata service is the lab's imitation of what AWS documents, not AWS. The session secret is a fixed test value and the session ids are readable, so you can see who is asking; a real app needs a secret of its own and long random ids.

## Start

You need **Node.js 26.10 or a later 26** (the lab's network relies on the version of Node's `fetch` that comes with it). Get this folder (clone the repo, or download it as a ZIP from GitHub), then:

```sh
cd e32-ssrf
npm install        # once
npm start
```

Open **http://127.0.0.1:8027**. The switches are at **http://127.0.0.1:8027/lab**. `PORT=9032 npm start` picks another port.

In the video, the shop is called `shop.test` and Caido sits in front of it. That part is optional: in Caido, Settings, Network, DNS Rewrites, map `shop.test` to `127.0.0.1`, then open http://shop.test:8027 in Caido's browser. `.test` is a name reserved for testing, never a real site. Caido's Basic plan is free: https://caido.io/download

## The test

```sh
npm run test:ssrf             # the URL check off: 1 failed, 1 passed
SSRF=on npm run test:ssrf     # the URL check on: 2 passed
```

With the check off, "the picture form refuses localhost and the metadata address" fails with `expected undefined to be 'Refused: not a public address'`: the shop sent back the admin page instead of refusing. The test that passes either way is the lab's own guard: it checks that no fetch ever leaves the lab. The tests start their own copy of the shop, so the shop need not be running.

`npm test` runs the IDOR video's test, which is in this shop too: it fails with the ownership check off, and `CHECKS=on npm test` passes.

## The switches (at /lab)

- **URL check: off, text only, on.** Off uses `routes/image-from-url.js` and `routes/webhook.js` (the bug). Text only uses `routes-naive/` (a block-list on the URL's text: no `localhost`, no `127.0.0.1`). On uses `routes-fixed/` (only http and https on the usual ports, every address the name points to must be public, connect only to the checked address, no redirects, keep only a picture, never send back what the fetch got).
- **Token: off or on.** On makes the metadata imitation ask for a token, like AWS's IMDSv2: a read without one gets `401`.
- **What happened** (`/lab/happened`): the shop's server's own fetches, which Caido never sees. Each card shows who asked, the URL as typed, what the check saw, where the name really pointed, each hop, and a verdict.
- **The stock service's log** (`/lab/inside-log`): each visit the inside stock service got, for the blind case.
- **Reset**: the sample data back, or everything (switches off, logs cleared).

The ownership check and the order IDs are the IDOR video's switches.

## Requests to try in Caido

Sign in as Ana, open the desk lamp's picture form (http://shop.test:8027/products/7/picture), add a picture, and find the request `POST /products/7/image-from-url` in Caido's History. Send it to Replay and change the `url` field:

1. `http://pics.test/lamp.png`: a normal picture, saved. Then `http://localhost/admin`: the shop's own inside admin page comes back in the error. Compare `GET /admin` sent straight to the shop: `404`.
2. `http://stock.test/` (an inside service) and `http://metadata.test/latest/meta-data/` (the metadata imitation). Then the webhook form (http://shop.test:8027/account/webhook) with `http://stock.test/hook`: the answer is only "Saved. Test sent.", but the stock service's log shows the visit.
3. `http://metadata.test/latest/meta-data/iam/security-credentials/`: the role's name, `lab-shop-picture-role`. Add the name to the end of that URL and send again: the four fake key fields.
4. Switch the URL check to **text only**. `http://localhost/admin` is blocked, but `http://pics.test/r/admin` (an allowed site that redirects to `localhost/admin`) gets the admin page. What happened shows both hops.
5. Switch the URL check **on**: `localhost/admin`, the redirect and the metadata address are refused, and the lamp is still saved. Then switch it **off** and the token **on**: the keys request gets `401`, but `localhost/admin` still comes back.

Inside the lab, `localhost`, `stock.test`, `metadata.test` and `pics.test` are lab names: the lab's own resolver answers them, and the lab's network maps each to its stand-in on 127.0.0.1. The video's slides teach the real metadata address.

## Sources

The fix follows OWASP's Server-Side Request Forgery Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html

The metadata imitation follows AWS's EC2 User Guide on the instance metadata service: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html
