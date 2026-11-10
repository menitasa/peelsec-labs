# Lab Shop (IDOR)

The test shop from PeelSec's video "IDOR explained: change one number, see their data": a small made-up web shop that runs on your own computer, with two test users and sample data.

- **Ana Lee**: sign in with **ana** / **ana-lab-pass**. Her order is **1042**.
- **Ben Cole**: sign in with **ben** / **ben-lab-pass**. His order is **1043**.

> [!WARNING]
> **For learning only. Never deploy this, and never copy its code into a real app.**
> The shop has the IDOR bug on purpose, with a switch to turn the ownership check on and off. It listens only on your own computer (127.0.0.1), never connects out, and keeps its data in memory. Its session secret is a fixed test value and its session ids are readable, so you can see who is asking; a real app needs a secret of its own and long random ids.

## Start

You need Node.js 24 or newer. Get this folder (clone the repo, or download it as a ZIP from GitHub), then:

```sh
cd e27-idor
npm install        # once
npm start
```

Open **http://127.0.0.1:8027**. The switches are at **http://127.0.0.1:8027/lab**. `PORT=9027 npm start` picks another port.

In the video, the shop is called `shop.test` and Caido sits in front of it. That part is optional: in Caido, Settings, Network, DNS Rewrites, map `shop.test` to `127.0.0.1`, then open http://shop.test:8027 in Caido's browser. `.test` is a name reserved for testing, never a real site.

## The test

```sh
npm test              # the check off: "Ben cannot read Ana's order" fails, expected 200 to be 404
CHECKS=on npm test    # the check on: it passes
```

The test starts its own copy of the shop, so the shop need not be running.

## The switches (at /lab)

- **Ownership check: off, on read only, on.** Off uses the files in `routes/` (the bug); on uses `routes-fixed/` (the fix). "On read only" fixes the reads and leaves the update, the delete and the profile open, as in the video's last chapter.
- **Order IDs: numbers or random.** Random IDs, with the same bug.
- **What happened** (`/lab/happened`): each request, who asked, whose object it was, and whether the app asked "is it yours?".
- **Reset**: the sample data back, or everything.

## The code smells

The three searches from the video, run in this folder:

```sh
grep -rnF 'WHERE id = $1' routes/
grep -rnF 'req.body.user_id' routes/
grep -rnF 'req.params.name' routes/
```

A line they find is a place to read, not proof of a bug.

## Sources

The fix follows OWASP's Insecure Direct Object Reference Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
