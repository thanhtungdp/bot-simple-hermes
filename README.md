<div align="center">

<img src="apps/web/public/icon.svg" width="88" alt="Simple logo">

# Simple

**The team chat where AI agents are colleagues, not a side panel.**

Message a bot the way you message a coworker. It does the work, asks before anything risky, and sends the finished file back in the same chat.

Self-hosted · Your server, your data · Vietnamese and English

[Install](#install-on-your-server) · [Themes](#themes) · [Features](#what-you-get-today) · [Philosophy](#philosophy) · [Architecture](#architecture) · [Roadmap](#roadmap) · [Tiếng Việt](README.vi.md)

<img src="docs/images/hero-en.jpg" alt="Simple on desktop and phone: a bot delivers a quote with a spreadsheet attached">

</div>

## Why Simple

Most teams already have an AI agent somewhere: in a terminal, a dashboard, a browser tab only one person opens. Simple puts that agent where work already happens, in the chat.

- **Say it once, get the result.** "Prepare a quote for Greenfield, attach a spreadsheet." The bot replies with the numbers and the file.
- **You stay in control.** Before a risky command runs, the bot stops and asks. You approve or deny with one tap.
- **See the work, not a spinner.** Every step the bot takes is listed, and you can stop it at any time.
- **Nobody has to learn a new tool.** If you can use a messaging app, you can use Simple.

## Philosophy

**People and AI should talk simply, work efficiently, and get things done.** Every choice in Simple comes back to that sentence.

1. **Familiar first.** It feels like the Slack, Teams or WhatsApp people already know. AI is what is added. The way you message stays the same.
2. **A bot is a member.** It has a name, a face and a job, and it takes work through messages like everyone else.
3. **People decide.** Bots do the work and people approve it. A bot can never grant itself access or approve its own actions.
4. **Finished work, not chatter.** The result is numbers and files you can open and use right away, not a paragraph to copy somewhere else.
5. **Speed is a feature.** Messages are there the moment you open the app, and you can read and write without a connection.
6. **Truly yours.** One installer, your own server, and no lock-in to a single kind of agent.

## What you get today

Version 0.14 works end to end, from install to finished file. Load tested with 100 people online, 300 groups and over
3 million messages (a year of data) on two CPU cores: 95% of group opens finish within 0.07 s.

|                                |                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| **Chat with bots**             | One-to-one chats, live typing, tables and formatted answers, stop and retry                                            |
| **Message your colleagues**    | Private chats between two people, with the same files, board and search as bot chats                                   |
| **Hold or swipe to reply**     | Hold a message to react, quote or copy it. Swipe sideways to reply right away                                          |
| **Select to ask**              | Highlight part of a message to save it as a note or ask about it in a thread                                           |
| **Topics**                     | Split a group or your own chat with a bot into topics, as in Telegram, each with its own unread count and mute setting |
| **Bots show they are on it**   | A bot adds a heart when it picks up your message and a thumbs up when it is done. Set per bot                          |
| **Voice calls with bots**      | Talk like on the phone and hear the answer. Free, or fluid when Hermes has GPT-Live                                    |
| **Bot screen**                 | Watch the bot work on its own desktop, take the mouse when it needs help, then hand it back                            |
| **Voice messages**             | Record up to 10 minutes, listen at 1.5x or 2x. Bots understand them when Hermes has speech-to-text                     |
| **Approvals**                  | Bots ask before risky actions, and ask you when something is unclear                                                   |
| **Files both ways**            | Send files to a bot and get files back, up to 100 MB each by default                                                   |
| **Built-in viewers**           | Images, PDF, Excel, CSV, Markdown, text, audio and video, without leaving the chat                                     |
| **Review before it goes out**  | Files a bot makes can wait for "Approve and send", or go back with a note on what to fix                               |
| **Group board**                | Pinned messages, reminders, notes, polls, and every image, file and link in one place                                  |
| **Storage**                    | Find any photo, file or link by name, type, sender or date                                                             |
| **Self-deleting messages**     | Clear a chat after 1, 7 or 90 days. Mute or pin any chat, just for you                                                 |
| **Translate in place**         | Read any message in your own language, translated by your bot                                                          |
| **Bot settings**               | Choose skills, how a bot remembers, and what it does with a new message while busy                                     |
| **Your own permission groups** | Decide who creates channels, uses bots, approves work or manages people, then view the app as them                     |
| **Your brand**                 | Set your organization's name and logo. They appear at sign-in and across the app                                       |
| **Runs itself**                | Nightly backups, a system status page, an update button, email invites and password reset                              |
| **Reactions and search**       | React with an emoji, find any message with or without accents, jump straight to it                                     |
| **Easy on the eyes**           | Four text sizes, four fonts, bold text and a high-contrast mode, saved to your account                                 |
| **Chat wallpapers**            | Twelve soft wallpapers, set once for all chats or separately for each group and bot                                    |
| **Works offline**              | Open chats without a connection. Unsent messages and files go out by themselves later                                  |
| **Pick up where you left off** | Every chat reopens at the message, topic and thread you were reading                                                   |
| **Fits every screen**          | Phone, tablet, desktop, and foldables such as Galaxy Z Fold and Surface Duo                                            |
| **A token for every bot**      | Post balance changes or new orders to a group, thread or person, the way the Telegram Bot API works                    |
| **Open to your systems**       | REST API with OpenAPI docs, an MCP server, and webhooks in both directions                                             |

<img src="docs/images/files-en.jpg" alt="Simple on a foldable, and the built-in spreadsheet viewer">

## Themes

Your team already has a favourite chat app. Simple is designed to feel like it, with nine looks in two families:

|                     | Minimal: flat, calm, easy to read | Liquid: frosted glass with depth |
| ------------------- | --------------------------------- | -------------------------------- |
| **Neutral**         | **Available**                     |                                  |
| **WhatsApp style**  | **Available**                     | **Available**                    |
| **Zalo style**      | **Available**                     | **Available**                    |
| **Messenger style** | **Available**                     | **Available**                    |
| **Telegram style**  | **Available**                     | **Available**                    |

Each person picks their own in Settings, and it follows them to every device. Neutral, Zalo, Messenger and Telegram style:

<img src="docs/images/themes-preview.jpg" alt="The Neutral, Zalo, Messenger and Telegram style themes">

The four Liquid themes:

<img src="docs/images/themes-liquid.jpg" alt="The Zalo, WhatsApp, Messenger and Telegram Liquid themes">

Every colour lives in one shared package, so a theme is a short list of values, not a redesign. Want your own brand colours? Start with [`packages/brand/src/flat.ts`](packages/brand/src/flat.ts).

## Works with Hermes Agent

Connect Simple to your [Hermes](https://github.com/NousResearch/hermes-agent) dashboard with its address and your login. Create as many bots as you like, each with its own name, face and Hermes profile. Simple never stores your Hermes password.

Agents plug in through an adapter, so support for others can be added without touching the chat.

## Automate messages with a bot token

Every bot has a token, like a Telegram bot. Find it in **Settings → Agent connections**: choose the bot, then open **Token for automated messages**. An example command and a test button are ready there.

```bash
curl 'https://chat.example.com/bot<TOKEN>/sendMessage' \
  -H 'content-type: application/json' \
  -d '{
    "chat_id": "finance@example.com",
    "text": "<b>+$500.00</b>\nBalance: $1,200.00",
    "parse_mode": "HTML"
  }'
```

- `chat_id` is a channel ID, a user ID or an email address. The bot must be in that channel.
- Add `message_thread_id` to post in a topic or a thread. Hold that topic or message and choose **Copy ID** to get the number.
- Available: `getMe`, `sendMessage`, `sendPhoto`, `sendDocument`, `sendVideo`, `sendAudio` and `sendVoice`. Files must be uploaded in the call itself.
- Send an `Idempotency-Key` header and a retried call never posts twice.

## Install on your server

You need a Linux server with Docker, at least 2 GB of memory, and a domain that points to it.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.example.com
```

The installer creates the keys, sets up HTTPS, starts everything, and prints a one-time link for the owner account. Then open **Settings**, connect Hermes, and create your first bot.

- **Updating:** press **Update** in Settings, System, or run the same command again. Coming from 0.3 or earlier, run the command once more after it finishes to get the button.
- **Backups:** made every night in `/opt/simple/data/backups`. Copy that folder and `/opt/simple/.env` to another machine, because the keys in `.env` are needed to restore. You can restore from Settings, System.
- **Email:** optional. Enter your SMTP server in Settings to send invites, sign-in codes and password resets.
- **Google and Microsoft sign-in:** see [below](#google-and-microsoft-sign-in).
- **Forgot your password before email is set up?** Run `docker compose exec api node dist/cli.js reset-link <email>` in `/opt/simple` to get a reset link.
- **Already running Nginx or Caddy?** Add `--behind-proxy`.
- **All options:** `install.sh --help`

### Google and Microsoft sign-in

Optional. People whose email matches their Simple account get straight in. Unknown emails cannot create an account and need an invite first.

1. Create a **Web** app in [Google Cloud, Credentials](https://console.cloud.google.com/apis/credentials) or [Microsoft Entra, App registrations](https://entra.microsoft.com), with this redirect address:
   - Google: `https://chat.company.com/auth/callback/google`
   - Microsoft: `https://chat.company.com/auth/callback/microsoft`
2. Fill in `/opt/simple/.env`. A button appears only when both its ID and secret are set:

   ```bash
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   MICROSOFT_CLIENT_ID=
   MICROSOFT_CLIENT_SECRET=
   MICROSOFT_TENANT_ID=
   ```

3. Run `cd /opt/simple && sudo docker compose up -d`.

For company Microsoft accounts, set `MICROSOFT_TENANT_ID` to your **Directory (tenant) ID**. Without it, Simple refuses company accounts whose email domain Microsoft has not verified, because another company could claim your email.

## Your data stays yours

- Messages live in your PostgreSQL and files in your own storage, on your server.
- Only members of a conversation can open its files.
- Agent sign-ins are encrypted before they are saved.
- Logs never contain message text, passwords or keys.

## Roadmap

- [x] One-to-one chat with bots, approvals, files, offline
- [x] One-command installer
- [x] Five minimal themes and a theme picker
- [x] Four Liquid themes
- [x] Reactions, search across all messages, text size and font choices
- [x] Group channels with people and bots, @mentions and threads
- [x] Invite links, roles, disabling accounts
- [x] Choose who may use each bot and who approves its actions
- [x] Push notifications when a bot finishes or needs approval
- [x] Backup and restore, system page, update button, email, organization logo
- [x] Group board, self-deleting messages, translation
- [x] Bot skills and memory, file review, custom permission groups
- [x] Private chats between people, voice messages, a token for every bot
- [x] Hold and swipe messages, quoted replies, topics in groups, bot status reactions
- [x] Voice calls with bots, speak over them to interrupt
- [x] Watch and control the bot's screen
- [x] Guided setup of the bot's screen and voice calls when Hermes lacks them
- [x] People table with per-person bot access, sign-in history and activity log
- [x] Channel icons with solid or gradient colors
- [x] Sign in with Google, Microsoft or an email code
- [ ] Mini apps and accountability chart
- [ ] iOS and Android apps with React Native
- [ ] More agents beyond Hermes

## Architecture

Each company runs its own copy, packed in Docker Compose on a single VPS and designed for about 100 people online at once.

```mermaid
flowchart LR
  Web["Web"] -->|REST, WebSocket| API
  Mobile["iOS, Android<br/>coming"] -.-> API
  Systems["Your systems"] -->|REST, MCP, webhook| API
  subgraph VPS["Your VPS"]
    API["API"] --> DB[("PostgreSQL")]
    API --> Files[("Garage<br/>file storage")]
    DB <-->|queue, events| Worker["Worker"]
    Worker --> Files
    Worker --> Adapter{{"Adapter"}}
  end
  Adapter --> Hermes["Hermes Agent"]
  Adapter -.-> Other["Other agents<br/>coming"]
```

- **The API answers right away, the Worker takes the long jobs.** A bot that runs for ten minutes never slows the chat down. If the Worker restarts, it picks up the same job where it was.
- **PostgreSQL is the single source of truth.** Messages, the queue and real-time updates all go through it, so there is no Redis or Kafka to operate.
- **Any agent can plug in.** The chat knows one shared shape. Hermes is the first adapter, and another agent is one more package.
- **Declare once, use everywhere.** Every server feature is one operation. REST, OpenAPI docs, MCP tools, permission checks and the audit log all come from it.
- **Events are not lost.** Data, events and the audit log are written in one transaction, and only then sent to webhooks and screens.
- **Shared layers.** The web app today and the React Native apps later use the same colours, wording and types.

| Package                                              | What it holds                                                  |
| ---------------------------------------------------- | -------------------------------------------------------------- |
| [`packages/brand`](packages/brand)                   | Colours, themes and bot faces. The only place for colour codes |
| [`packages/contracts`](packages/contracts)           | Types, permissions and events shared by server and apps        |
| [`packages/i18n`](packages/i18n)                     | Vietnamese and English wording                                 |
| [`packages/agent-core`](packages/agent-core)         | The shared shape every agent follows                           |
| [`packages/agent-hermes`](packages/agent-hermes)     | The Hermes adapter                                             |
| [`packages/ui-web`](packages/ui-web)                 | Buttons, fields and dialogs for the web                        |
| [`packages/db`](packages/db)                         | Tables and migrations                                          |
| [`apps/server`](apps/server), [`apps/web`](apps/web) | API and Worker, web app                                        |

Code is split into modules with a single entry point, and no file is longer than 500 lines. Both rules are checked automatically on every change.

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
