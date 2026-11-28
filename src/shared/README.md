# StyleProfile handoff contract (v1)

The pre-planning app (`photogenic.hoang.gg`) hands a confirmed style to the on-site app by opening:

```
<on-site app URL>#profile=<code>
```

`<code>` = base64url (no padding) of raw-DEFLATE-compressed UTF-8 JSON of a `StyleProfile` (see `style-profile.ts`). The fragment never reaches a server.

## What the on-site app must do

1. On load, read `#profile=` from `location.hash`.
2. Decode it (snippet below), check `version === 1`, store it (e.g. localStorage), then clear the hash.
3. Put `promptInjection` into the system prompt for each per-shot model call. It already says how technical to be, which gear the user has, the chosen themes, and the starting settings by genre.
4. Optionally show `themes[].name` in the UI.

## Optional `goal` field

`goal?: string` is what the user typed for "What do you want to shoot?" (at most 200 characters). It is optional and additive, so `version` stays 1; older profiles simply lack it. It is already reflected in `promptInjection`, so the on-site app only needs to show it if it wants to.

## Decode snippet (no dependencies)

```js
async function readProfileFromHash() {
  const match = location.hash.match(/profile=([^&]+)/);
  if (!match) return null;
  const b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const profile = JSON.parse(await new Response(stream).text());
  if (profile.version !== 1) throw new Error('Unsupported StyleProfile version');
  return profile;
}
```

A `.json` download of the same object is also offered as a fallback import path.
