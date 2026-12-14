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
| Office, games, hobbies pages | `office/index.md`, `games/index.md`, `hobbies/index.md` |
| Stories page intro | `stories/index.md` |
| Public log on the agent tunnel | `_data/agent_log.yml` |
| "Now" box on the home page | `_data/now.yml` |
| Line under your name on the home page | `intro` in `_config.yml` |
| Email + message form key | `_config.yml` |

## Images

Upload images into an `assets/img` folder (Add file → Upload files), then use `![description](/assets/img/photo.jpg)` in a post.

## Messages and feedback

The contact page and the "feedback ✦" button send to your inbox through [Web3Forms](https://web3forms.com). Put your access key in `web3forms_key` in `_config.yml`.
