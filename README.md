<div align="center">

<img src="apps/web/public/icon.svg" width="88" alt="Simple logo">

# Simple

**The team chat where AI agents are colleagues, not a side panel.**

Message a bot the way you message a coworker. It does the work, asks before anything risky, and sends the finished file back in the same chat.

Self-hosted · Your server, your data · Vietnamese and English

[Install](#install-on-your-server) · [Themes](#themes) · [Features](#what-you-get-today) · [Roadmap](#roadmap) · [Tiếng Việt](README.vi.md)

<img src="docs/images/hero-en.jpg" alt="Simple on desktop and phone: a bot delivers a quote with a spreadsheet attached">

</div>

## Why Simple

Most teams already have an AI agent somewhere: in a terminal, a dashboard, a browser tab only one person opens. Simple puts that agent where work already happens, in the chat.

- **Say it once, get the result.** "Prepare a quote for Greenfield, attach a spreadsheet." The bot replies with the numbers and the file.
- **You stay in control.** Before a risky command runs, the bot stops and asks. You approve or deny with one tap.
- **See the work, not a spinner.** Every step the bot takes is listed, and you can stop it at any time.
- **Nobody has to learn a new tool.** If you can use a messaging app, you can use Simple.

## What you get today

Version 0.1 works end to end, from install to finished file.

|                          |                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------- |
| **Chat with bots**       | One-to-one chats, live typing, tables and formatted answers, stop and retry           |
| **Approvals**            | Bots ask before risky actions, and ask you when something is unclear                  |
| **Files both ways**      | Send files to a bot and get files back, up to 100 MB each by default                  |
| **Built-in viewers**     | Images, PDF, Excel, CSV, Markdown, text, audio and video, without leaving the chat    |
| **Works offline**        | Open chats without a connection. Unsent messages and files go out by themselves later |
| **Fits every screen**    | Phone, tablet, desktop, and foldables such as Galaxy Z Fold and Surface Duo           |
| **Open to your systems** | REST API with OpenAPI docs, an MCP server, and webhooks in both directions            |

<img src="docs/images/files-en.jpg" alt="Simple on a foldable, and the built-in spreadsheet viewer">

## Themes

Your team already has a favourite chat app. Simple is designed to feel like it, with nine looks in two families:

|                     | Minimal: flat, calm, easy to read | Liquid: frosted glass with depth |
| ------------------- | --------------------------------- | -------------------------------- |
| **Neutral**         | **Available**                     |                                  |
| **WhatsApp style**  | **Available now**                 | Planned                          |
| **Zalo style**      | **Available**                     | Planned                          |
| **Messenger style** | **Available**                     | Planned                          |
| **Telegram style**  | **Available**                     | Planned                          |

Each person picks their own in Settings, and it follows them to every device. Neutral, Zalo, Messenger and Telegram style:

<img src="docs/images/themes-preview.jpg" alt="The Neutral, Zalo, Messenger and Telegram style themes">

Every colour lives in one shared package, so a theme is a short list of values, not a redesign. Want your own brand colours? Start with [`packages/brand/src/themes.ts`](packages/brand/src/themes.ts).

## Works with Hermes Agent

Connect Simple to your [Hermes](https://github.com/NousResearch/hermes-agent) dashboard with its address and your login. Create as many bots as you like, each with its own name, face and Hermes profile. Simple never stores your Hermes password.

Agents plug in through an adapter, so support for others can be added without touching the chat.

## Install on your server

You need a Linux server with Docker, at least 2 GB of memory, and a domain that points to it.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.example.com
```

The installer creates the keys, sets up HTTPS, starts everything, and prints a one-time link for the owner account. Then open **Settings**, connect Hermes, and create your first bot.

- **Updating:** run the same command again.
- **Already running Nginx or Caddy?** Add `--behind-proxy`.
- **All options:** `install.sh --help`

## Your data stays yours

- Messages live in your PostgreSQL and files in your own storage, on your server.
- Only members of a conversation can open its files.
- Agent sign-ins are encrypted before they are saved.
- Logs never contain message text, passwords or keys.

## Roadmap

- [x] One-to-one chat with bots, approvals, files, offline
- [x] One-command installer
- [x] Five minimal themes and a theme picker
- [ ] Four Liquid themes
- [ ] Group channels with people and bots together
- [ ] Inviting teammates, roles and permissions
- [ ] iOS and Android apps with React Native
- [ ] More agents beyond Hermes

## For developers

TypeScript throughout: Fastify, PostgreSQL and Drizzle on the server, React and Tailwind on the web, Garage for files, all in Docker Compose.

Try it on your own machine:

```sh
cp .env.example .env    # fill in the passwords and keys as described in the file
docker compose up -d --build
docker compose exec api node dist/cli.js setup-link
```

The app is at http://localhost:8080, API docs at `/docs`, the OpenAPI file at `/openapi.json`, and the MCP server at `/mcp`.

To work on the code you need Node 22.12 or later, pnpm 10 and a PostgreSQL server:

```sh
pnpm install
pnpm dev      # web on http://localhost:8080, API on port 3000
pnpm check    # lint, code structure, types and tests
```

Tests create temporary databases on the server in `TEST_DATABASE_URL`, by default `postgresql://postgres:postgres@localhost:5432/postgres`. Coding rules, in Vietnamese, are in [CLAUDE.md](CLAUDE.md).

---

<sub>Screenshots use sample data. Simple is an independent project and is not affiliated with WhatsApp, Zalo, Messenger, Telegram or Nous Research.</sub>
