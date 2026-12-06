# After Hours Poker

A browser-based, single-player casino game that uses play chips.

## Run locally

```sh
npm ci
npm run dev
```

Run `npm test` to test the game logic and `npm run build` to build the site.

Includes the complete game source, artwork, audio, tests, and Sites hosting configuration.

Includes the integrated table-controls branch and the shared audit follow-up. See [audit coverage](docs/audit-follow-up.md) for verification scope.

## Developer scenes

Run `npm run dev` and open `/?devtools=1` to test deterministic Poker and Blackjack scenes, replay animations, preview sounds, and inspect frame rate and errors. The panel uses isolated state and is excluded from production builds.
