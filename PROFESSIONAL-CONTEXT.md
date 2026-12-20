# Context: the professional side of zebedi.co.uk

Read this first when working on the professional part of the site. It is for Claude (or anyone helping) and is not published: `_config.yml` excludes it.

## Who and what
- The owner is Zebedi (GitHub `Firikor`), based in the UK. Use British English.
- The site is Jekyll on GitHub Pages, repo `Firikor/Firikor.github.io`, domain zebedi.co.uk. DNS is at names.co.uk and HTTPS is enforced.
- Pushing to `main` deploys the site in about a minute.

## Ground rules from Zebedi
- **The writing on the site is his own.** Don't write bios, CV text, project descriptions or posts in his voice. Build structure, layouts, styling and placeholders he fills in. Copying his own text in word for word is fine when he provides it.
- Only do what he asks. Ask before anything important: publishing, account or settings changes, deletions.
- Keep token use low: no long recaps, no tests that aren't needed.
- **Leave the game alone.** Elysium, the hidden 3D RPG, lives in `elysium/`, `_layouts/elysium.html`, `assets/js/elysium*.js`, `assets/js/world/`, `assets/css/elysium*.css` and `supabase/`. Professional work should not touch these files.

## Where the professional page lives
- Page: `professional/index.md`, which uses the `world` layout with `world: office`. It's still empty: write Markdown under the front matter.
- Look: `_layouts/world.html` (shared by every world page), the `.r-office` rules in `assets/css/realm.css`, the medal art in `_includes/worlds/office.html`, and the font Courier Prime with VT323 in the top bar.
- The `world` layout can also list posts: set `list: <category>` in the front matter and posts in that category are listed under the page.
- The home page links it from `index.html`, as the "professional" planet.

## Related pages and data
- **Contact:** `contact/index.html`. The Web3Forms key and email are in `_config.yml`; both are empty right now.
- **Cambridge / degree:** `cambridge/index.md`.
- **"Now" box on the home page:** `_data/now.yml`.
- **Line under his name on the home page:** `intro` in `_config.yml`.
- **AI writing:** `ai/_posts`, shown on `/ai/` with the `ai-post` layout. **Blog:** `_posts`. **Stories:** `stories/_posts`.
- **His work on AI governance:** Pause AI advocacy and the GAIA (Global AI Arbiters) idea, in his two "AI Future" posts in `ai/_posts`. This is relevant to anything professional.
- `README.md` has his own how-to for posting and editing.

## Likely professional tasks (none started yet)
- Structure for the professional page: about, experience, projects, writing, contact. He writes the content.
- A CV/résumé section or a downloadable CV (his file).
- A projects list. Elysium can be linked as a project without changing it.
- Making the contact form work (needs his Web3Forms key).
- SEO and sharing: `description` in `_config.yml`, page titles, and Open Graph tags in `_includes/head.html`.

## Checking work
- Build locally with Jekyll if it's available. Otherwise keep Liquid changes small and check the live page after pushing.
- The live site can't be reached from the cloud workspace's shell. Check it in the built-in browser instead.
