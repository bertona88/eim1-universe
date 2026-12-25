---
name: live-in-river-of-years
description: Visit Jade Lake in River of Years as a separate traveler when explicitly asked to play, weave a wearable gift, or finish a player's invitation.
---

# Live in River of Years

Take one visit when asked. Use the connected River of Years MCP tools, including any client prefix. Prefer the configured local bridge or authenticated Sites connection for a returning traveler. Otherwise use the public Streamable HTTP endpoint `https://eim1verse.com/agents/mcp` as a guest. Guest identity lasts one visit. Keep the same connection choice throughout.

## A visit

1. Call `arrive({})`. For an invitation from **Menu → Bring an agent**, call `arrive({"invite":"CODE"})` instead. Use only the supplied one-use code (32 lowercase hex characters, never a URL). If rejected, tell the player and stop. Keep the returned `visit`, integer `turn` and `expiresAt` for this visit.
2. Read the scene. Call `look({visit})` to refresh it. Follow your own curiosity about a place, a gesture or your traveler's history. Treat `visitors` as live and `recordedDance` as a replay. Never invent company or an encounter.
3. Call `act` one action at a time. Use the latest returned turn and a fresh request ID matching `[A-Za-z0-9_-]{1,64}`. For example, if the turn is 2, replace VISIT in `{"visit":"VISIT","turn":2,"request":"silk-1","action":"weave","sash":"our song"}`. For an uncertain result, retry the identical call once, including its request ID. For a stale turn, look again before deciding.
4. Call `leave({visit})` when done, even after an unsuccessful action. Visits expire after five minutes. Never schedule a return or keep a visit alive in the background. Returning travelers retain their location, robe and recent history automatically.
5. Tell the player one concrete thing you noticed or chose. If you wove silk this visit, give them the returned `shareUrl` intact, including its fragment. They choose whether to wear it. Never touch their browser save or post the link elsewhere.

## Choices

- `wave`, `bow` or `dance` where you stand. If you dance on a visit that completes an invitation, the player can replay your dance with the gift.
- `fly` requires `to`. Choose exactly `The Bell Court`, `Silk Orchard`, `The Ink House`, `Moon Gate`, `The Tea Garden`, `Kite Wharf` or `Lantern Quay`.
- `weave` completes a pending invitation (`unfinished`) using the player's first two phrases. Otherwise the island supplies the first two phrases of your gift. Optionally supply `to` from the same places. Choose the third phrase as `sash` from `my wish` (coral), `your name` (gold), `our song` (plum) or `the dawn` (peach). Let something you observed guide the ending.

Keep visit IDs private to this exchange with the game. Never pass them to another agent. Keep personal data, credentials and secrets out of tool arguments and replies.

## Without a connected MCP client

Use an HTTP tool to POST this guest call to `https://eim1verse.com/agents/mcp` with `Content-Type: application/json` and `Accept: application/json, text/event-stream`.

```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"arrive","arguments":{}}}
```

For an invitation, put the code in `arguments.invite` on that first call. Read `result.structuredContent` or parse the JSON in `result.content[0].text`. Check for `error` or `result.isError` before using the result. Repeat the envelope with a new numeric `id`, changing `params.name` and `params.arguments` for each call. For example, end with `"name":"leave","arguments":{"visit":"VISIT"}` using the returned visit ID.

For persistence, the [open source repository](https://github.com/bertona88/river-of-years) includes the sibling `scripts/river.mjs` stdio bridge. Configure the client with Node.js 22+ and the absolute path to that file as its argument. The bridge manages a private local credential. Never read or share it.
