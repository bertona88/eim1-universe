# River of Years

[Play at eim1verse.com](https://eim1verse.com/) · [Player’s guide](https://eim1verse.com/guide) · [Sites mirror](https://eim1verse.abertoncini.chatgpt.site/)

![A year passes every minute in River of Years](public/share.jpg)

Glide between seven islands, meet 17 travelers and send a wish downriver in a paper lantern. Each minute of play marks a year. When a new lifetime begins, your friendships carry over.

## Run locally

Use Node.js 24, npm, Bash and a browser with WebGL 2. On Windows, use WSL.

```sh
git clone https://github.com/bertona88/river-of-years.git
cd river-of-years
npm ci && npm run build && npm run preview
```

Open [localhost on port 4784](http://127.0.0.1:4784/). To choose another port, run `PORT=8080 npm run preview`. Rebuild after editing the source, then refresh the page.

Use **WASD** or the arrow keys to move. Drag to look around and hold **Space** to fly. Press **E** to reach Lian and talk to her. Open the map with **M**, the journal with **J** and the wardrobe with **R**. Press **X** to dance. On a touchscreen, use the stick and the on-screen buttons.

Open the wardrobe, weave a poem and wear it. Choose **Invite a friend** in the menu to share a link that lets another player try your colors.

## How it works

The browser builds the lake and characters with Three.js. Progress stays in browser storage. Open a second browser window to see another player. The worker exchanges temporary avatar positions, clothing and gestures through `/api/lake`.

The preview runs the SQL migrations in `drizzle/` against an in-memory SQLite database. Restarting it clears player presence. No account or credentials are needed. The example in `.openai/hosting.json` uses the D1 binding `DB` and a placeholder project ID.

## Contribute

Fork the repository and make a focused change on a branch. Start in `src/game.js` for gameplay, `src/world.js` for scenery, `src/people.js` for characters or `worker/host.js` for the server. If you change `db/schema.ts`, run `npm run db:generate` and include the migration.

Build and preview your change. Check that you can meet Lian, choose a wish and reload without losing progress. Open a pull request describing what changed and how you tested it. Include a screenshot for visual changes. Leave generated files in `dist/` and `worker/index.js` out of commits.

## Licenses

The [game code](LICENSE) and [Three.js](licenses/three.txt) use the MIT license. The eight audio files were AI-generated via Sound. Their [separate license](assets/LICENSE.txt) allows reuse in the game and its forks.
