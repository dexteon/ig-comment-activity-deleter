# IG Sanitize: bulk delete your Instagram comments and reposts

Free, open source scripts that delete your own Instagram comments and reposts in bulk and turn down Meta's ad tracking, so you leave a smaller footprint on Meta's apps. They run in your browser console. There is nothing to install, and they never ask for your password.

| Script | What it does | Where you run it |
| --- | --- | --- |
| [`ig-sanitize.js`](ig-sanitize.js) | Deletes the comments you have left on posts and reels | Your Activity, Comments |
| [`ig-unrepost.js`](ig-unrepost.js) | Removes your reposts, from the top of the list down | Your profile's Reposts tab |
| [`meta-privacy.js`](meta-privacy.js) | Clears your ad categories and turns off ad tracking settings | Meta Accounts Center, Ad preferences |

A version for Threads is planned.

## Why clear your Instagram footprint

Every comment you leave is visible on the post where you left it. Read together, years of comments and reposts show what you think, who you talk to and when you were online. Anyone can read them: an employer, a data broker, a scraper or a stranger.

Deleting them takes that history out of public view and off your account.

**This does not stop Meta from tracking you.** Meta still sees what you do while you use its apps, and it decides how long to keep data you have deleted. To cut down on tracking as well, see [Reduce Meta tracking](#reduce-meta-tracking).

## How to bulk delete Instagram comments

1. Log in to Instagram in a desktop browser and open [your Instagram comments page](https://www.instagram.com/your_activity/interactions/comments/).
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

1. Open [Instagram](https://www.instagram.com/), go to your own profile and choose the Reposts tab. The address looks like `https://www.instagram.com/<your username>/reposts/`.
2. Open the console, paste all of [`ig-unrepost.js`](ig-unrepost.js) and press Enter.
3. Keep that tab in front. Browsers slow down hidden tabs, and closing or reloading the tab stops the script.
4. When it says it reached the end of the list, reload the page. If any reposts are left, run it again. When they are all gone, the Reposts tab disappears from your profile.

The script opens each post and presses the Repost button to undo it, then checks that the button changed.

Type `igUnrepost.stop()` to pause and `igUnrepost.state` to see progress.

**Why not use the Reposts page in Your Activity?** Because it did not work in our tests. Instagram said the reposts were deleted, but most of them were still on the profile afterwards. Undoing each repost from its own post does work: the count after a page reload matched every time.

## How to clear your Meta ad interests

1. Open [Ad preferences](https://accountscenter.instagram.com/ads/).
2. Open the console, paste all of [`meta-privacy.js`](meta-privacy.js) and press Enter.

It works through the settings listed under [Meta settings](#meta-settings). Your choices apply to every profile in the same Accounts Center, which can include Facebook, Threads and other Instagram accounts.

## Settings

Edit these at the top of each script before you paste it.

### Comments and reposts

| Setting | Comments | Reposts | What it does |
| --- | --- | --- | --- |
| `BATCH_SIZE` | `[20, 40]` | `[20, 40]` | Items per batch, picked at random in this range |
| `REST_MS` | `[240000, 420000]` | `[240000, 420000]` | Rest between batches, 4 to 7 minutes |
| `TICK_DELAY_MS` | `[400, 1500]` | | Pause between ticking one comment and the next |
| `GAP_MS` | | `[1500, 5000]` | Pause between one repost and the next |
| `MAX_ITEMS` | `500` | `500` | Stop after about this many items |
| `LOOKAHEAD` | `80` | | Comments to load before choosing a batch |
| `MAX_TRIES` | `2` | | Skip a comment after this many failed deletes |

At these settings the comment script deletes about 5 a minute, or roughly 300 an hour. That is slow on purpose. When we ran batches back to back, at about 45 comments a minute, Instagram showed an error after 83.

### Meta settings

Set any of these to `false` to skip it.

| Setting | What it does |
| --- | --- |
| `CLEAR_AD_CATEGORIES` | Removes everything under "Categories used to reach you" |
| `BLOCK_OTHER_BUSINESSES` | Stops Meta using activity that other businesses send it to choose what you see |
| `BLOCK_ADS_IN_OTHER_APPS` | Turns off ads from Meta in other companies' apps |
| `BLOCK_ADS_ABOUT_META` | Stops Meta using your activity to show you ads about Meta on other platforms |
| `BLOCK_ADVERTISER_LISTS` | Opens each advertiser that has you on a list and presses "Don't allow" |
| `GAP_MS` | Pause after each click, `[800, 1600]` by default |

Blocking advertisers is the slow part, at about 14 seconds each. Set it to `false` if you only want the quick settings.

You can undo all of these in Accounts Center. Meta can add new categories and advertisers over time, so run it again now and then.

## How it works

```mermaid
flowchart TD
    A([Start]) --> B[Load the list]
    B --> C{Anything left to try?}
    C -- No --> S1([Done])
    C -- Yes --> D[Remove 20 to 40 items]
    D --> E{Instagram error?}
    E -- Yes --> S2([Stop])
    E -- No --> F[Check what is gone]
    F --> G[Rest 4 to 7 minutes]
    G --> C
```

Both delete scripts stop at the first Instagram error instead of retrying. The comment script also stops if three batches in a row remove nothing, and the repost script stops after five posts in a row that would not change.

## Is it safe?

- **Your login:** the scripts do not read or ask for your password, cookies or tokens. They run in a tab where you are already logged in.
- **Your data:** the scripts make no network requests of their own. The delete scripts keep their progress in the browser's `localStorage` on your computer, including short snippets of comments that would not delete. To clear that, run `Object.keys(localStorage).filter(k => /^ig_(sanitize|unrepost)/.test(k)).forEach(k => localStorage.removeItem(k))` in the console.
- **Your account:** Instagram's terms may not allow automated clicks, and Instagram can limit accounts for it. Use it at your own risk, on your own account.
- **No undo:** the scripts cannot restore deleted comments or reposts. If you want a copy, use Instagram's "Download your information" first.

Pasting code you have not read into a logged-in browser tab is a risk with any script. Each of these is one short file, so read it first.

## Reduce Meta tracking

[`meta-privacy.js`](meta-privacy.js) covers Meta's ad settings. These you do yourself:

- **Search history:** in Accounts Center, open "Your information and permissions", then "Search history". You can clear it there and choose how long Meta keeps it.
- **App permissions:** on your phone, turn off tracking, location and contacts access for Instagram, Facebook and Threads.
- **Old accounts:** delete the ones you no longer use.

**You can no longer disconnect or clear what other businesses sent.** In 2026 Meta [dropped the "Your activity off Meta technologies" setting](https://about.fb.com/news/2026/06/better-personalization-and-changes-to-controls-for-your-activity-from-other-businesses/) that did this. Its replacement, "Activity from other businesses", only controls whether Meta uses that activity to choose what you see. Businesses can still send it.

## Limits

- **English only.** The scripts find buttons by their English names.
- **Page changes.** If Instagram or Meta changes a page, a script can stop working. Please open an issue if it does.
- **Counts are close, not exact.** Reload the page at the end to confirm that the list is empty.
- **Rate limits.** If Instagram shows an error or the list stops loading, wait a few hours and run it again.
- **Saved copies.** Screenshots, archives and data others have already collected are not affected.
- **Python runner.** [`ig-sanitize-runner.py`](ig-sanitize-runner.py) uses an old page selector and does not find comments right now. Use the console script.

## FAQ

### Does deleting Instagram comments stop Meta from tracking me?

No. It removes comments and reposts from your account and from public view. Meta still collects data while you use its apps. [`meta-privacy.js`](meta-privacy.js) and the settings in [Reduce Meta tracking](#reduce-meta-tracking) help with that part.

### Can I delete all my Instagram comments at once?

Not in one click. The script works through the whole list in batches, with rests in between.

### Does it delete likes, story replies or posts?

No, only comments and reposts.

### Does it work on Threads?

Not yet. A Threads version is planned.

### Does it work on a phone?

No. You need a desktop browser with a developer console.

### Can I get deleted comments or reposts back?

Not from these scripts: they keep no backup. You can repost a post again if you still have the link.

## Roadmap

- [x] Bulk delete Instagram comments
- [x] Bulk delete Instagram reposts
- [x] Clear Meta ad categories and ad tracking settings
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
