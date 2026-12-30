# IG Sanitize: bulk delete your Instagram comments and reposts

A free, open source script that deletes your own Instagram comments and reposts in bulk, so you leave a smaller footprint on Meta's apps. It runs in your browser console. There is nothing to install, and it never asks for your password.

Instagram lets you delete old comments and reposts from its "Your Activity" page, but you have to tick them by hand. This script does the ticking, deletes in batches, rests between them, and checks that the items are really gone.

- **Comments:** every comment you have left on posts and reels
- **Reposts:** posts and reels you have reposted, starting with the ones you added a note to
- **Threads:** a version for Threads is planned

## Why clear your Instagram footprint

Every comment you leave is visible on the post where you left it. Read together, years of comments and reposts show what you think, who you talk to and when you were online. Anyone can read them: an employer, a data broker, a scraper or a stranger.

Deleting them takes that history out of public view and off your account.

**This does not stop Meta from tracking you.** Meta still sees what you do while you use its apps, and it decides how long to keep data you have deleted. To cut down on tracking as well, see [Reduce Meta tracking](#reduce-meta-tracking).

## How to bulk delete Instagram comments

1. Log in to Instagram in a desktop browser and open `https://www.instagram.com/your_activity/interactions/comments/`.
2. Open the developer console.
   - Chrome or Edge: `Ctrl+Shift+J` on Windows, `Cmd+Option+J` on a Mac
   - Firefox: `Ctrl+Shift+K` on Windows, `Cmd+Option+K` on a Mac
3. Copy all of [`ig-sanitize.js`](ig-sanitize.js), paste it into the console and press Enter.
4. Leave the tab open. Closing or reloading it stops the script.

The console prints a line after each batch:

```text
[IG Sanitize] comments: sent 20, gone 20, still there 0, list loaded before 20 after 1
```

Type `igSanitize.stop()` to pause and `igSanitize.state` to see progress. To carry on later, paste the script again. If you closed or reloaded the tab while it was running, wait 3 minutes first, because the script checks that no other tab is still running it.

## How to bulk delete Instagram reposts

Reposts are off by default. Before you paste the script, change the `TARGETS` line near the top:

```js
const TARGETS = ['reposts'] // reposts only
const TARGETS = ['comments', 'reposts'] // both
```

With both on, the script starts with the first one listed, then picks one at random for each batch.

**Repost support is experimental.** In our tests Instagram deleted some reposts, then began to leave most of them in place without showing an error (18 of 20 in one batch). We do not know the cause yet; it may be a limit on the account. The script checks for leftovers after every batch, tries each one twice, then skips it. Comment deletion did not have this problem.

## Settings

Edit these at the top of [`ig-sanitize.js`](ig-sanitize.js) before you paste it.

| Setting | Default | What it does |
| --- | --- | --- |
| `TARGETS` | `['comments']` | What to delete: comments, reposts or both |
| `BATCH_SIZE` | `[20, 40]` | Items per batch, picked at random in this range |
| `REST_MS` | `[240000, 420000]` | Rest between batches, 4 to 7 minutes |
| `TICK_DELAY_MS` | `[400, 1500]` | Pause between ticking one item and the next |
| `MAX_ITEMS` | `500` | Stop after about this many items |
| `LOOKAHEAD` | `80` | Items to load before choosing a batch |
| `MAX_TRIES` | `2` | Skip an item after this many failed deletes |

At these settings it deletes about 5 items a minute, or roughly 300 an hour. That is slow on purpose. When we ran batches back to back, at about 45 comments a minute, Instagram showed an error after 83.

## How it works

```mermaid
flowchart TD
    A([Start]) --> B[Open the Comments or Reposts tab]
    B --> C[Click Select and load the list]
    C --> D{Anything left to try?}
    D -- No --> S1([Done])
    D -- Yes --> E[Tick 20 to 40 items]
    E --> F[Click Delete and confirm]
    F --> G{Instagram error?}
    G -- Yes --> S2([Stop])
    G -- No --> H[Load the list again and count what is gone]
    H --> I[Rest 4 to 7 minutes]
    I --> B
```

The script stops at the first Instagram error instead of retrying. It also stops if three batches in a row remove nothing.

## Is it safe?

- **Your login:** the script does not read or ask for your password, cookies or tokens. It runs in a tab where you are already logged in.
- **Your data:** it makes no network requests of its own. It keeps its progress in the browser's `localStorage` on your computer, including short snippets of comments that would not delete. To clear that, run `Object.keys(localStorage).filter(k => k.startsWith('ig_sanitize')).forEach(k => localStorage.removeItem(k))` in the console.
- **Your account:** Instagram's terms may not allow automated clicks, and Instagram can limit accounts for it. Use it at your own risk, on your own account.
- **No undo:** deleted comments and reposts cannot be restored. If you want a copy, use Instagram's "Download your information" first.

Pasting code you have not read into a logged-in browser tab is a risk with any script. This one is a single file, so read it first.

## Reduce Meta tracking

Deleting old activity is one part of a smaller footprint. These settings cover what this script cannot. Meta moves them around, so search Accounts Center if a name has changed:

- **Activity from other businesses:** in Accounts Center, look for "Your activity off Meta technologies". You can clear it and disconnect future activity.
- **Ads:** in Accounts Center, open "Ad preferences" to limit what is used to show you ads.
- **App permissions:** on your phone, turn off tracking, location and contacts access for Instagram, Facebook and Threads.
- **Old accounts:** delete the ones you no longer use.

## Limits

- **English only.** The script finds buttons by the words Select, Cancel and Delete.
- **Page changes.** If Instagram changes the page, the script can stop working. Please open an issue if it does.
- **Counts are close, not exact.** Reload the page at the end to confirm that the list is empty.
- **Rate limits.** If Instagram shows an error or the list stops loading, wait a few hours and run it again.
- **Saved copies.** Screenshots, archives and data others have already collected are not affected.
- **Python runner.** [`ig-sanitize-runner.py`](ig-sanitize-runner.py) uses an old page selector and does not find comments right now. Use the console script.

## FAQ

### Does deleting Instagram comments stop Meta from tracking me?

No. It removes comments and reposts from your account and from public view. Meta still collects data while you use its apps. The settings in [Reduce Meta tracking](#reduce-meta-tracking) help with that part.

### Can I delete all my Instagram comments at once?

Not in one click. The script works through the whole list in batches, with rests in between.

### Does it delete likes, story replies or posts?

No, only comments and reposts.

### Does it work on Threads?

Not yet. A Threads version is planned.

### Does it work on a phone?

No. You need a desktop browser with a developer console.

### Can I get deleted comments back?

No. The script keeps no backup.

## Roadmap

- [x] Bulk delete Instagram comments
- [x] Bulk delete Instagram reposts (experimental)
- [x] Check that items are really gone after each batch
- [ ] Threads: bulk delete replies and reposts
- [ ] Instagram likes
- [ ] Instagram story replies
- [ ] Repair the Python runner

## Credits

Based on the original comment deletion script by [sbolel](https://gist.github.com/sbolel/a2b2bfde16b3ab185fbc2e2049240abc). Not affiliated with Instagram, Threads or Meta.

## License

MIT. See [LICENSE](LICENSE).

More from CyberAutomations: [how IG Sanitize was built and what it does](https://cyberautomations.com/work/ig-comment-activity-deleter?utm_source=github&utm_medium=readme&utm_campaign=ig-comment-activity-deleter)

<!-- ca-tracked-link -->
[cyberautomations.com](https://cyberautomations.com/?utm_source=github&utm_medium=readme&utm_campaign=ig-comment-activity-deleter)
