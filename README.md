<div align="center">

<img src="apps/web/public/icon.svg" width="88" alt="Simple logo">

# Simple

### Group chat like Slack or Teams. The bots in it are Hermes agents.

Simple is a team workspace you run on your own server. People and Hermes bots share the same groups.<br>
Brief a bot in one message, get a finished file back, and approve anything risky first.

| What                       | In short                                                       |
| -------------------------- | -------------------------------------------------------------- |
| **Group chat**             | Like Slack or Teams: channels, topics, direct messages, files  |
| **Bots are Hermes agents** | Call one with @. It does real work and asks before risky steps |
| **Data tables**            | Like Airtable: tables, links, formulas, Kanban, forms          |
| **Voice calls with bots**  | Talk to a bot like a phone call, kept as messages              |
| **The bot's screen**       | Watch a bot work on its own desktop, take the mouse if needed  |
| **API and MCP**            | Connect Claude, Cursor and your own systems to Simple          |

**Source you can read · One command on your own server · English and Vietnamese**

[Install](#install-on-your-server) · [See it](#see-it) · [What is different](#what-is-different) · [Data tables](#your-data-in-the-same-place) · [Features](#every-feature) · [Architecture](#architecture) · [Roadmap](#roadmap) · [Tiếng Việt](README.vi.md)

<a href="docs/video/simple-intro-en.mp4"><img src="docs/images/intro-en.webp" width="800" alt="Simple intro video: people and AI working as one team in the same chat"></a>

[**▶ Watch the 40-second intro with sound**](docs/video/simple-intro-en.mp4)

<img src="docs/images/hero-en.jpg" alt="A group chat where a bot delivers a quote with a spreadsheet, and a phone showing the bot asking for approval">

|   100 people   |       300 groups       | 3.26 million messages |  0.07 seconds   |
| :------------: | :--------------------: | :-------------------: | :-------------: |
| online at once | a year of data in each |  searched in 0.24 s   | to open a group |

<sub>Measured on two CPU cores. 95% of requests were this fast or faster.</sub>

</div>

## Your AI is sitting alone

It lives in a terminal, a dashboard, a browser tab only one person opens. The work happens in the group chat.

**Simple puts AI in that group chat.** A bot has a name, a face and a job. Anyone can call it with `@`, everyone sees it work, and everyone gets the result.

## See it

<table>
<tr>
<td width="50%"><img src="docs/images/approve-en.jpg" alt="A bot stops and asks before it sends a purchase order"></td>
<td width="50%"><img src="docs/images/files-en.jpg" alt="A spreadsheet made by a bot, open inside the chat"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/screen-en.jpg" alt="Watching the bot’s own desktop live and taking the mouse"></td>
<td width="50%"><img src="docs/images/call-en.jpg" alt="A voice call with a bot"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/topics-en.jpg" alt="One group split into topics"></td>
<td width="50%"><img src="docs/images/money-en.jpg" alt="Payments announced in the finance group"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/people-en.jpg" alt="The people table and sign-in history"></td>
<td width="50%"><img src="docs/images/devices-en.jpg" alt="Simple on a tablet and a phone"></td>
</tr>
</table>

## What is different

|                        | A typical chat app          | An AI chat window          | **Simple**                                                    |
| ---------------------- | --------------------------- | -------------------------- | ------------------------------------------------------------- |
| Who uses the AI        | Bots answer preset commands | One person per window      | **The whole group, in one conversation**                      |
| What you get back      | Messages                    | Text to copy elsewhere     | **Files, numbers, finished work**                             |
| Risky actions          | No approval step            | Up to whoever is typing    | **The bot stops, and only the right people can approve**      |
| What the AI is doing   | Hidden                      | Text appearing             | **Every step, its live screen, and the mouse if you want it** |
| Talking                | You call people             | You call in a separate app | **You call the bot, and the call is kept as messages**        |
| Where data lives       | The vendor's servers        | The vendor's servers       | **Your server**                                               |
| Something new to learn | No                          | Yes                        | **No, pick the theme that looks like your current app**       |

<sub>Compared with the common way each kind of product is used. Some products do more. What a bot sends to its AI model goes to the model provider you choose in Hermes.</sub>

## Your data, in the same place

<img src="docs/images/data-hero-en.jpg" alt="An orders table on the web, and a phone where a bot answers a question about one order">

If you know Airtable, you already know how this works: bases, tables, linked records, formulas, views and forms. The difference is who is in the room. Your team chats about a row, a bot reads it and updates it, and all of it stays on your server.

<table>
<tr>
<td width="50%"><img src="docs/images/data-million-en.jpg" alt="Searching a table of one million rows"></td>
<td width="50%"><img src="docs/images/data-bot-en.jpg" alt="A bot answers a question in the comments of an order"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/data-views-en.jpg" alt="Kanban and gallery views"></td>
<td width="50%"><img src="docs/images/data-overview-en.jpg" alt="An overview page with sales, best sellers and top customers"></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/data-access-en.jpg" alt="Sharing a table, where the sales group sees only its own rows"></td>
<td width="50%"><img src="docs/images/data-forms-en.jpg" alt="A public form, and the automations that run when it is sent"></td>
</tr>
</table>

|  1,000,000 rows   |    Search    | Jump to the last row | Sort by any column |
| :---------------: | :----------: | :------------------: | :----------------: |
| in a single table | 0.01 seconds |     0.07 seconds     |    0.1 seconds     |

<sub>Server response time on our four-core test machine, after the first request. Sorting or filtering a million rows by a value taken from another table takes 1 to 2 seconds the first time.</sub>

### Simple and Airtable, side by side

|                        | Airtable                                                                                                                                                                                                                                                          | **Simple**                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Where your data lives  | Airtable's cloud                                                                                                                                                                                                                                                  | **Your own server**                                                                                                    |
| Rows                   | [Per base](https://support.airtable.com/articles/2277136852-airtable-plans-overview): 1,000 on Free, 50,000 on Team, 125,000 on Business. [HyperDB](https://support.airtable.com/articles/3743959677-hyperdb-in-airtable) goes to 100 million on Enterprise Scale | **No plan limit. Tested with 1,000,000 rows in one table**                                                             |
| What the bill counts   | [Editors](https://support.airtable.com/articles/2277136852-airtable-plans-overview): $20 each per month on Team, $45 on Business, billed yearly                                                                                                                   | **Nothing per person. You pay for the server and your AI model**                                                       |
| Automations            | [Runs per month](https://support.airtable.com/articles/2277136852-airtable-plans-overview): 100 on Free, 25,000 on Team, 100,000 on Business                                                                                                                      | **Runs are not counted**                                                                                               |
| API                    | [5 requests a second per base](https://support.airtable.com/articles/7735693959-managing-api-call-limits-in-airtable), with a monthly cap on Free and Team                                                                                                        | **No monthly cap. 600 requests a minute by default, and you can change it**                                            |
| Who sees which rows    | [Field and table permissions](https://support.airtable.com/articles/2296468758-airtable-field-and-table-editing-permissions) control editing, not viewing. Rows are filtered in interfaces                                                                        | **Row rules enforced by PostgreSQL, the same on web, phone, API and for bots**                                         |
| Without a connection   | [Not supported](https://support.airtable.com/articles/5016991853-airtable-technical-requirements)                                                                                                                                                                 | **Tables of up to 10,000 rows that you opened before still open and search on the web**                                |
| Working with AI        | Airtable's own AI, and [MCP](https://www.airtable.com/platform/mcp) for tools such as Claude and ChatGPT                                                                                                                                                          | **Your own bots, called with @ on a row or in the group chat, plus MCP. A bot never sees more than the person asking** |
| Talking about the work | Comments on records                                                                                                                                                                                                                                               | **Comments on rows, and a full team chat with calls to bots, files and topics**                                        |

**Where Airtable is ahead:** a Timeline view, links between tasks in Gantt, a builder for custom interfaces, scripts and extensions, two-way sync with other services, and nothing to host yourself.

<sub>Airtable plans, prices and limits were read from its own help pages on 27 December 2026 and may have changed since. Airtable is a trademark of its owner, and Simple is not affiliated with it.</sub>

## Familiar at first sight

<img src="docs/images/themes-en.jpg" alt="The nine Simple themes">

Nine themes: Neutral, plus WhatsApp, Zalo, Messenger and Telegram styles, each in a flat, calm **Minimal** look and a frosted-glass **Liquid** look. Everyone picks their own, and it follows them to every device.

Want your brand colours? A theme is a short list of values. Start with [`packages/brand/src/flat.ts`](packages/brand/src/flat.ts).

## Every feature

Version 0.48 works end to end, from install to finished file.

<details open>
<summary><b>Working with bots</b></summary>

|                               |                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------- |
| **Chat with bots**            | One-to-one chats, live typing, tables and formatted answers, stop and retry                   |
| **Approvals**                 | Bots ask before risky actions, and ask you when something is unclear                          |
| **Voice calls with bots**     | Talk like on the phone and hear the answer. Free, or fluid when Hermes has GPT-Live           |
| **Bot screen**                | Watch the bot work on its own desktop, take the mouse when it needs help, then hand it back   |
| **Files both ways**           | Send files to a bot and get files back, up to 100 MB each by default                          |
| **Review before it goes out** | Files a bot makes can wait for "Approve and send", or go back with a note on what to fix      |
| **Built-in viewers**          | Images, PDF, Excel, CSV, Markdown, text, audio and video, without leaving the chat            |
| **Bots show they are on it**  | A bot adds a heart when it picks up your message and a thumbs up when it is done. Set per bot |
| **Bot settings**              | Choose skills, how a bot remembers, and what it does with a new message while busy            |

</details>

<details>
<summary><b>Group and private chat</b></summary>

|                             |                                                                                                                        |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Message your colleagues** | Private chats between two people, with the same files, board and search as bot chats                                   |
| **Topics**                  | Split a group or your own chat with a bot into topics, as in Telegram, each with its own unread count and mute setting |
| **Hold or swipe to reply**  | Hold a message to react, quote, copy or forward it. Swipe sideways to reply right away                                 |
| **Forward**                 | Send a message or a file to several groups, people and bots at once, with a note. The original author stays named      |
| **Select to ask**           | Highlight part of a message to save it as a note or ask about it in a thread                                           |
| **Voice messages**          | Record up to 10 minutes, listen at 1.5x or 2x. Bots understand them when Hermes has speech-to-text                     |
| **Group board**             | Pinned messages, reminders, notes, polls, and every image, file and link in one place                                  |
| **Files**                   | Every photo, video, file and link from all your chats in one place. Search, open, and jump back to the message         |
| **Reactions and search**    | React with an emoji, find any message with or without accents, jump straight to it                                     |
| **Self-deleting messages**  | Clear a chat after 1, 7 or 90 days. Mute or pin any chat, just for you                                                 |

</details>

<details>
<summary><b>Data tables</b></summary>

|                            |                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Data tables**            | Bases, tables and fifteen column types, including attachments, images and auto numbers                               |
| **Fast at a million rows** | Open, sort, filter and scroll a table of one million rows without waiting                                            |
| **Six views**              | Grid, Kanban, Gallery, Calendar, Gantt and Map. Drag a card or a bar to change its status or its dates               |
| **Map of your customers**  | Nearby pins gather into clusters that open as you zoom. Tap a pin for a card, then open the row                      |
| **Location column**        | Pick a point on the map, type the coordinates, or paste a Google Maps link                                           |
| **Any currency**           | Each money column has its own currency, 60 to choose from, with the right symbol and decimals                        |
| **Groups within groups**   | Group a grid by up to three columns, with counts and totals at every level                                           |
| **Industry templates**     | Start from B2B services, farm produce, rice milling, bakery, agency, distribution or installation, with tables ready |
| **Comments on a row**      | Tag colleagues or a bot. The bot reads the row and replies right there                                               |
| **Formulas**               | Line totals, receivables or stock, summed across linked tables, with the result shown while you type                 |
| **Excel and CSV**          | Import a file into a new or existing table, update rows by key, and download any view. A million rows in seconds     |
| **Paste from Excel**       | Paste a sheet to create a table, or paste cells into the grid. Undo with Ctrl+Z                                      |
| **Overview**               | Sales by month, receivables, low stock and more, built from your tables in one click and compared with last period   |
| **On the phone**           | Find, filter and edit rows in the app, add photos from the camera, and ask a bot about a row                         |
| **History and trash**      | See who changed which cell. Deleted rows, columns and tables stay in the trash for 30 days                           |
| **Who sees what**          | Share each base by permission group and per bot. A bot never shows someone more than they can see themselves         |
| **One button for bots**    | Simple installs its data tools into a Hermes bot and tests them, with no config to edit                              |
| **API and MCP for data**   | Everything above except sharing is open to your software, to Claude, and to your bots through MCP                    |

</details>

<details>
<summary><b>Easy on every device</b></summary>

|                                |                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| **Fits every screen**          | Phone, tablet, desktop, and foldables such as Galaxy Z Fold and Surface Duo            |
| **Works offline**              | Open chats without a connection. Unsent messages and files go out by themselves later  |
| **Pick up where you left off** | Every chat reopens at the message, topic and thread you were reading                   |
| **Easy on the eyes**           | Four text sizes, four fonts, bold text and a high-contrast mode, saved to your account |
| **Chat wallpapers**            | Twelve soft wallpapers, set once for all chats or separately for each group and bot    |

</details>

<details>
<summary><b>Admin and integrations</b></summary>

|                                |                                                                                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| **Easy sign-in**               | Password, Google, Microsoft, or a 6-digit code by email                                             |
| **Know who did what**          | Choose bots per person, and see their sign-in history and activity                                  |
| **Your own permission groups** | Decide who creates channels, uses bots, approves work or manages people, then view the app as them  |
| **Your brand**                 | Set your organization's name and logo. They appear at sign-in and across the app                    |
| **Runs itself**                | Nightly backups, a system status page, an update button, email invites and password reset           |
| **A token for every bot**      | Post balance changes or new orders to a group, thread or person, the way the Telegram Bot API works |
| **Automations**                | When a row is added, edited or reaches a date: post in a channel, give a bot work, call a webhook   |
| **Forms**                      | Share a link, and anyone can add a row without an account. Closed or reopened in one click          |
| **Row rules**                  | Each group sees every row, only its own rows, or only one team's. PostgreSQL enforces it            |
| **Open to your systems**       | REST API with OpenAPI docs, an MCP server, and webhooks in both directions                          |

</details>

## Philosophy

**People and AI should talk simply, work efficiently, and get things done.** Every choice in Simple comes back to that sentence.

1. **Familiar first.** It feels like the Slack, Teams or WhatsApp people already know. AI is what is added. The way you message stays the same.
2. **A bot is a member.** It has a name, a face and a job, and it takes work through messages like everyone else.
3. **People decide.** Bots do the work and people approve it. A bot can never grant itself access or approve its own actions.
4. **Finished work, not chatter.** The result is numbers and files you can open and use right away, not a paragraph to copy somewhere else.
5. **Speed is a feature.** Messages are there the moment you open the app, and you can read and write without a connection.
6. **Truly yours.** One installer, your own server, and no lock-in to a single kind of agent.

## Works with Hermes Agent

Connect Simple to your [Hermes](https://github.com/NousResearch/hermes-agent) dashboard with its address and your login. Create as many bots as you like, each with its own name, face and Hermes profile. Simple never stores your Hermes password.

Hermes on a Mac mini or a machine in your office? Press **Add a machine** and paste one command into its Terminal. No domain, open port or Tailscale. When the machine is off, messages wait, and the bots answer once it is back.

Agents plug in through an adapter, so support for others can be added without touching the chat.

No Hermes yet? Follow the [Hermes install guide](docs/hermes.md). It includes a prompt your own agent can follow.

### Need more bots? Say so

Connect Hermes once. After that, type this in any chat:

```text
/bot three bots for finance, stock and customer care
```

You get a name, a job and standing instructions for each new teammate. Review them, change what you like, and press create. Simple makes a separate Hermes profile for every bot, with no terminal involved. Only admins can use this command.

## Connect Claude, Cursor and other software

Open **Settings → API and MCP**, create a key, and copy the ready-made setup for Claude Code, Cursor, Hermes or the REST API. A key can only do what you allow, and admin actions and approvals are never available through MCP.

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

**Quick install, with ready-made Docker images.** Your server downloads Simple instead of building it. Works on Intel, AMD and ARM.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.example.com --prebuilt
```

**Or build it yourself.** The same command without `--prebuilt` builds Simple from source on your server, which takes a few minutes. Choose this if you change the code.

```sh
git clone https://github.com/thanhtungdp/bot-simple-hermes.git /opt/simple
sudo /opt/simple/install.sh --domain chat.example.com
```

The installer creates the keys, sets up HTTPS, starts everything, and prints a one-time link for the owner account. Then open **Settings**, connect Hermes, and create your first bot.

- **Updating:** press **Update** in Settings, System, or run the same command again. Coming from 0.3 or earlier, run the command once more after it finishes to get the button.
- **Switching between the two:** update once first, then run `sudo /opt/simple/install.sh --prebuilt`, or `--build` to go back to building. Your data and settings stay, and later updates keep your choice.
- **Backups:** made every night in `/opt/simple/data/backups`. Copy that folder and `/opt/simple/.env` to another machine, because the keys in `.env` are needed to restore. You can restore from Settings, System.
- **Moving to another machine, or recovering a dead one:** install Simple on the new machine, then run `sudo /opt/simple/docker/restore.sh <copied backups folder> <old .env file>`.
- **Email:** optional. Enter your SMTP server in Settings to send invites, sign-in codes and password resets.
- **Google and Microsoft sign-in:** see [below](#google-and-microsoft-sign-in).
- **Forgot your password before email is set up?** Run `docker compose exec api node dist/cli.js reset-link <email>` in `/opt/simple` to get a reset link.
- **Already running Nginx or Caddy?** Add `--behind-proxy`, then [point your domain at port 8080](#already-running-nginx-or-caddy).
- **All options:** `install.sh --help`

### Already running Nginx or Caddy

Caddy only needs `reverse_proxy 127.0.0.1:8080` in your domain block. For Nginx, put this in the `server` block that already has HTTPS:

```nginx
client_max_body_size 100m;
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_buffering off;
    proxy_read_timeout 1h;
}
```

Keep the `X-Forwarded-For` line. Without it Simple sees one address for everyone, so a few wrong passwords from one person lock out the whole company for a while.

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
- [x] Ready-made Docker images for Intel, AMD and ARM servers
- [x] Five minimal themes and a theme picker
- [x] Four Liquid themes
- [x] Reactions, search across all messages, text size and font choices
- [x] Group channels with people and bots, @mentions and threads
- [x] Invite links, roles, disabling accounts
- [x] Choose who may use each bot and who approves its actions
- [x] Push notifications when a bot finishes or needs approval
- [x] Backup and restore, system page, update button, email, organization logo
- [x] Group board, self-deleting messages
- [x] Bot skills and memory, file review, custom permission groups
- [x] Private chats between people, voice messages, a token for every bot
- [x] Hold and swipe messages, quoted replies, topics in groups, bot status reactions
- [x] Voice calls with bots, speak over them to interrupt
- [x] Watch and control the bot's screen
- [x] Guided setup of the bot's screen and voice calls when Hermes lacks them
- [x] People table with per-person bot access, sign-in history and activity log
- [x] Channel icons with solid or gradient colors
- [x] Sign in with Google, Microsoft or an email code
- [x] Create several bots with one sentence, Hermes profiles included
- [x] API keys and MCP setup in Settings
- [x] Pick a model for each bot
- [x] Runs, tokens and cost for each bot
- [x] Hermes setup guide with a prompt your own agent can follow
- [x] Data tables built for a million rows, with API and MCP
- [x] Kanban, gallery and calendar views, row comments with bots, industry templates
- [x] Formulas across linked tables, Excel and CSV import and export
- [x] Automations for data tables
- [x] Overview pages with charts
- [x] Public forms that add rows
- [x] Row rules per group, enforced in the database
- [x] Bots limited to what the person asking can see and edit
- [x] Separate right to export data, and a row limit for bots
- [x] Access per table and hidden columns
- [x] Sensitivity labels that keep data from bots, exports, notifications and webhooks
- [x] Link columns limited to one record
- [x] Columns that show a value from a linked table
- [x] Sharing a base or a single table with a group or one person, and views only some people see
- [x] Org chart on a free canvas: departments, seats for people and bots, draft before publishing
- [x] Org chart as a tab in the mobile app, opens offline, with native menus and sheets
- [x] Tighter org chart bars in the app, message or call whoever holds a seat
- [x] Faster tables: links to 500 rows, select all, instant link picker, sort by totals from other tables on 100k rows
- [x] Tables reopen from the device on the web, cached permissions and structure, PostgreSQL sized to the server's memory, slowest operations in Settings
- [x] Tables of up to 10,000 rows live on the device (3,000 on phones): search, filter, sort and scroll without waiting, and only changed rows are downloaded
- [x] Lighter first load of the web app, HTTP/3
- [x] Gantt and Map views, a location column, 60 currencies, and grouping by up to three columns
- [x] Connect Hermes on a Mac mini or office machine with one command
- [x] Work mode on the web and in the app: threads under each bot, with a Needs you section. On the web, up to three side by side and files in a side column
- [ ] Mini apps
- [ ] Android and iOS apps with React Native (Android is in trial)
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

| Package                                              | What it holds                                                   |
| ---------------------------------------------------- | --------------------------------------------------------------- |
| [`packages/brand`](packages/brand)                   | Colours, themes and bot faces. The only place for colour codes  |
| [`packages/contracts`](packages/contracts)           | Types, permissions and events shared by server and apps         |
| [`packages/i18n`](packages/i18n)                     | Vietnamese and English wording                                  |
| [`packages/agent-core`](packages/agent-core)         | The shared shape every agent follows                            |
| [`packages/agent-hermes`](packages/agent-hermes)     | The Hermes adapter                                              |
| [`packages/connector`](packages/connector)           | Runs on the machine that hosts an agent and calls out to Simple |
| [`packages/ui-web`](packages/ui-web)                 | Buttons, fields and dialogs for the web                         |
| [`packages/db`](packages/db)                         | Tables and migrations                                           |
| [`apps/server`](apps/server), [`apps/web`](apps/web) | API and Worker, web app                                         |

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

Ready-made images are built after every change to `main` that passes the tests: [`ghcr.io/thanhtungdp/simple-server`](https://github.com/thanhtungdp/bot-simple-hermes/pkgs/container/simple-server) and [`simple-web`](https://github.com/thanhtungdp/bot-simple-hermes/pkgs/container/simple-web), tagged with `latest`, the version and the commit.

To work on the code you need Node 22.12 or later, pnpm 10 and a PostgreSQL server:

```sh
pnpm install
pnpm dev      # web on http://localhost:8080, API on port 3000
pnpm check    # lint, code structure, types and tests
```

Tests create temporary databases on the server in `TEST_DATABASE_URL`, by default `postgresql://postgres:postgres@localhost:5432/postgres`. Coding rules, in Vietnamese, are in [CLAUDE.md](CLAUDE.md).

---

<sub>Screenshots use sample data. Simple is an independent project and is not affiliated with WhatsApp, Zalo, Messenger, Telegram, Airtable or Nous Research. Icons come from [Solar](https://www.figma.com/community/file/1166831539721848736) by 480 Design, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Maps come from [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, data from [OpenStreetMap](https://www.openstreetmap.org/copyright).</sub>
