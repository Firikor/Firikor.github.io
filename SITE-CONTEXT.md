# Context: the website (everything except the game)

Read this first when working on zebedi.co.uk itself rather than the Elysium game. It is for Claude (or anyone helping) and is not published: `_config.yml` excludes it.

## Who and what
- The owner is Zebedi (GitHub `Firikor`), based in the UK. Use British English.
- The site is Jekyll on GitHub Pages, repo `Firikor/Firikor.github.io`, domain zebedi.co.uk. DNS is at names.co.uk and HTTPS is enforced.
- Pushing to `main` deploys the site in about a minute.
- `README.md` is his own how-to for posting and editing. Keep it accurate if you change where things live.

## Ground rules from Zebedi
- **The writing on the site is his own.** Don't write posts, bios, page text or project descriptions in his voice. Build structure, layouts, styling and placeholders he fills in. Copying his own text in word for word is fine when he provides it, for example a post he pastes.
- Only do what he asks. Ask before anything important: publishing, account or settings changes, deletions.
- Keep token use low: no long recaps, no tests that aren't needed.
- **Leave the game alone.** Website work should not touch these files:
  - `elysium/`, `_layouts/elysium.html`
  - `assets/js/elysium*.js`, `assets/js/world/`, `assets/css/elysium*.css`
  - `supabase/`, `lean/`
  - the Supabase and Elysium keys in `_config.yml`

## Map of the site
- **Home:** `index.html`, the `default` layout with `body_class: home`. It's an orbit of "planets" linking to each world, with his name and `intro` (from `_config.yml`) in the centre and a "Now" box from `_data/now.yml`.
- **World pages:** all use `_layouts/world.html` with a `world:` key that picks the font, the medal art (`_includes/worlds/<world>.html`) and the styles (`.r-<world>` in `assets/css/realm.css`). Each is still empty: write Markdown under the front matter. Set `list: <category>` to list posts of that category under the page.

  | Page | File | `world` |
  |---|---|---|
  | professional | `professional/index.md` | `office` |
  | future | `future/index.md` | `future` |
  | games | `games/index.md` | `games` |
  | hobbies | `hobbies/index.md` | `hobbies` |
  | learning | `learning/index.md` | `learning` |
  | stories | `stories/index.md` | `stories` |

  Stories have their own posts in `stories/_posts`.
- **AI Future (terminal style):** `ai/index.html`, with the `terminal` layout and posts in `ai/_posts`, which get the `ai-post` layout and the `/ai/YYYY/title/` URL. His two "AI Future" posts are there. They cover Pause AI advocacy and his GAIA (Global AI Arbiters) idea.
- **Blog:** posts in `_posts` (`post` layout, `/blog/YYYY/title/`), listed in `blog/index.html`.
- **Cambridge / degree:** `cambridge/index.md`.
- **Contact:** `contact/index.html`. The Web3Forms key and `email` in `_config.yml` are both empty, so the form doesn't send yet.
- **Agents tunnel:** `agents/index.html` (`tunnel` layout), with a public log in `_data/agent_log.yml` and `agents/channel.json`.
- **Shared parts:**
  - Includes: `_includes/head.html`, `nav.html`, `footer.html`.
  - CSS: `assets/css/main.css`, `worlds.css`, `realm.css`.
  - JS: the `bg.js` background shaders and `realm.js`.
  - Other: `404.html`, `llms.txt`.

## Open items he may ask about
- Content for each world page (his writing). Structure and placeholders can be prepared.
- The contact form (needs his Web3Forms key).
- `description`/`intro` in `_config.yml`, and Open Graph or SEO tags in `head.html`.
- The "Now" box, which stays hidden while `_data/now.yml` is empty.

## Checking work
- Build locally with Jekyll if it's available. Otherwise keep Liquid changes small and check the live page after pushing.
- The live site can't be reached from the cloud workspace's shell. Check it in the built-in browser instead.
