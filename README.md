# zebedi.co.uk

## Write a blog post

1. Open the `_posts` folder on GitHub and click **Add file → Create new file**.
2. Name it `YYYY-MM-DD-your-title.md`, for example `2026-12-20-first-term.md`.
3. Paste this at the top, then write underneath in Markdown:

```
---
title: My post title
description: One line that shows under the title.
---

Your writing here.
```

4. Click **Commit changes**. It's live about a minute later.

## Write for the AI terminal page

Same steps, but create the file in the `ai/_posts` folder instead. It appears on zebedi.co.uk/ai/ in the hacker style.

## Write a story

Same steps, in the `stories/_posts` folder. Stories are listed on zebedi.co.uk/stories/.

## Edit other pages

| What | File |
|---|---|
| Cambridge / degree page | `cambridge/index.md` |
| Professional, future, games, hobbies, learning pages | `professional/index.md`, `future/index.md`, `games/index.md`, `hobbies/index.md`, `learning/index.md` |
| Stories page intro | `stories/index.md` |
| Public log on the agent tunnel | `_data/agent_log.yml` |
| "Now" box on the home page | `_data/now.yml` |
| Line under your name on the home page | `intro` in `_config.yml` |
| Email + message form key | `_config.yml` |

## Images

Upload images into an `assets/img` folder (Add file → Upload files), then use `![description](/assets/img/photo.jpg)` in a post.

## Messages and feedback

The contact page and the "feedback ✦" button send to your inbox through [Web3Forms](https://web3forms.com). Put your access key in `web3forms_key` in `_config.yml`.

## Elysium (the hidden world)

Spam-click the home page until it cracks and shatters, and you fall into zebedi.co.uk/elysium/.

Until it's connected, Elysium runs in **offline mode**: each visitor's characters and guild posts stay in their own browser. To make it shared (real accounts, one roster, one guild):

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste everything from `supabase/schema.sql`, and click **Run**.
3. Go to **Authentication → Sign In / Providers → Email** and turn **off** "Confirm email".
4. Go to **Project Settings → API**. Copy the **Project URL** and the **anon public** key into `supabase_url` and `supabase_anon_key` in `_config.yml`.
5. As soon as it's live, open /elysium/ and sign up as **i de beZ**. That alias is the sovereign account (level 999, sovereign skills, can delete any guild post). Whoever registers it first owns it, so do it straight away.

Levels, stats and the sovereign skills are enforced by the database, so nobody can give themselves a higher level from their browser. Guild posts can also be deleted from Supabase → Table Editor → posts.

### Updating Elysium to v3 (the draft on the `elysium-v2` branch)

1. In Supabase **SQL Editor**, run `supabase/migration-002.sql`, then `supabase/migration-003.sql` (in that order; each is safe to run twice).
2. Merge the `elysium-v2` branch into `main`.

### The AI spell judge and Azarius (optional)

Without this, the spell forge uses a built-in rules judge and Azarius stays silent. To use a real model:

1. In Supabase, go to **Edge Functions → Deploy a new function → Via editor**, name it `elysium-judge`, paste `supabase/functions/elysium-judge/index.ts`, and deploy.
2. Go to **Edge Functions → Secrets** and add `ANTHROPIC_API_KEY` (from console.anthropic.com). Optional: `ELYSIUM_MODEL` to choose the model, `ALLOWED_ORIGIN` if the site moves.
3. Put the function's URL (`https://<project>.supabase.co/functions/v1/elysium-judge`) in `elysium_judge` in `_config.yml`.

The model only fills a fixed form (magic type, effect, target, shape, complexity). The function checks it against the player's real row, caps complexity by their mastery, and limits each player to 30 calls an hour; the game sets every number itself.
