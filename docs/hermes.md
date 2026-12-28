# Install Hermes and connect it to Simple

[Tiếng Việt](hermes.vi.md)

Simple is where people chat. [Hermes Agent](https://github.com/NousResearch/hermes-agent) is the brain behind the bots. This guide goes from an empty machine to the first reply from a bot.

Simple connects to the Hermes **Webapp** on port 9120. Older Hermes versions call it the dashboard, on port 9119. Simple works with both, but Hermes is [removing the old dashboard](https://hermesagent.com/docs/user-guide/docker#running-the-dashboard), so use the Webapp for new installs.

## The quickest way: let your agent do it

Open Claude Code, Codex, Cursor or Hermes itself on the server and paste this. Simple also has a copy button with your address filled in: **Settings → Agent connections → Connect by address**.

```text
Install Hermes Agent on this server and serve its Webapp so I can connect it to Simple, my company's chat app at https://chat.example.com.

Read this guide first and follow it exactly: https://github.com/thanhtungdp/bot-simple-hermes/blob/main/docs/hermes.md

Ask me three things and wait for my answers before you start:
1. Does Simple run on this same machine?
2. If Simple is on another machine: which subdomain is for Hermes, and what is the IP of the machine running Simple?
3. Which model provider do I use? Do not ask for an API key in this chat.

Hard rules:
- If Hermes is already installed, keep it. Do not reinstall, do not delete data, and back up config.yaml before editing it.
- Use the Webapp on port 9120. Do not turn on the old dashboard on port 9119, because Hermes is removing it.
- Never open port 9120 directly to the internet. Only serve it over HTTPS.
- Never print passwords, API keys or the contents of .env files.
- Ask me before changing the firewall, Nginx, Caddy or anything already running.

What to do:
1. Check whether Docker, Hermes, Nginx or Caddy are installed, and whether ports 80, 443 and 9120 are taken. Tell me what you found.
2. Install Hermes if it is missing, using "Option A" when Simple is on the same machine, or "Option B" when it is not.
3. Tell me to run the model setup command and type the key in the terminal myself. Wait until I say it is done.
4. Turn on the Webapp, set up an account named simple with a random password saved in a file only the owner can read, then restart Hermes.
5. For option B: set up HTTPS and let only the IP of the Simple machine in.
6. Run the checks in "Check before connecting" in the guide. Fix any failing step before moving on.

When you finish, reply only with: the address to paste into Simple, the username, the command I can run to see the password, and what you changed on the machine.
```

The agent can run commands on your server. Read each command before you allow it, and never paste passwords or API keys into its chat.

## Choose how to connect

|                      | Option A: same machine as Simple | Option B: another machine                       |
| -------------------- | -------------------------------- | ----------------------------------------------- |
| When to use it       | Just starting, one VPS is enough | Hermes already exists, or needs its own machine |
| Open to the internet | No                               | Yes, over HTTPS and only for the IP of Simple   |
| Needs a domain       | No                               | A subdomain, such as `hermes.example.com`       |
| Address for Simple   | `http://hermes:9120`             | `https://hermes.example.com`                    |

If Hermes runs on a Mac mini or a machine in your office, see [Mac mini, office machine](#mac-mini-office-machine-or-anything-behind-a-home-router). It takes one command.

Pick option A if you can. Anyone who signs in to the Webapp controls the whole Hermes machine: files, commands and API keys. If it is not on the internet, nobody can try to sign in.

Connect to the server over SSH. Avoid the terminal in your VPS provider's web page, because many of them paste `:` and `@` wrongly.

## Option A: same machine as Simple

Tested with Simple installed by `install.sh`, running in Docker.

**1. Create the folder and the config file**

```bash
mkdir -p /opt/hermes && cd /opt/hermes
cat > compose.yaml <<'YAML'
name: hermes
services:
  hermes:
    image: nousresearch/hermes-agent
    command: gateway run
    restart: unless-stopped
    volumes:
      - ./data:/opt/data
    networks: [simple]
networks:
  simple:
    external: true
    name: simple_default
YAML
```

Hermes joins the Docker network of Simple, so they can reach each other. There is no `ports` line, so nothing outside can get in.

**2. Choose a model and enter the key**

```bash
docker compose run --rm hermes setup
```

Answer the questions on screen. The key is stored in `/opt/hermes/data` and never passes through Simple. You can skip the Telegram and Discord parts.

**3. Turn on the Webapp**

```bash
docker compose up -d
docker compose exec hermes hermes config set webapp.enabled true
docker compose exec hermes hermes config set webapp.host 0.0.0.0
docker compose exec hermes hermes config set webapp.port 9120
```

Here `0.0.0.0` means every address inside the Docker network, not the internet.

**4. Set the password**

```bash
(umask 077; openssl rand -base64 24 > simple-password.txt)
docker compose exec -T hermes hermes webapp password --username simple --password-stdin < simple-password.txt
docker compose restart hermes
```

Hermes keeps only a one-way hash of the password. See the password with `cat /opt/hermes/simple-password.txt`. Once connected, move it to a password manager and delete the file.

Wait about a minute, run [Check before connecting](#check-before-connecting), then go to [Connect in Simple](#connect-in-simple).

### Hermes installed directly on the machine, without Docker

Simple runs in Docker, so it cannot see `127.0.0.1` of the machine. Let the Webapp listen on an address that only containers on this machine can reach:

```bash
IP=$(docker network inspect simple_default -f '{{(index .IPAM.Config 0).Gateway}}')
hermes config set webapp.enabled true
hermes config set webapp.host "$IP"
hermes config set webapp.port 9120
hermes webapp password --username simple
hermes gateway restart
echo "Address for Simple: http://$IP:9120"
```

If the `ufw` firewall is on, let only the Simple network in:

```bash
ufw allow from "$(docker network inspect simple_default -f '{{(index .IPAM.Config 0).Subnet}}')" to any port 9120 proto tcp
```

## Option B: Hermes on another machine, over HTTPS

**1. Prepare**

- Create a DNS A record for `hermes.example.com` pointing to the IP of the Hermes machine. On Cloudflare, use the grey cloud (DNS only), otherwise the IP rule in step 2 sees Cloudflare instead of Simple.
- Open ports 80 and 443 in the firewall, and UDP 443 for HTTP/3. **Do not open port 9120.**
- Get the IP of the machine running Simple. Run this on that machine: `curl -4 https://api.ipify.org`

**2. Create the config files on the Hermes machine**

```bash
mkdir -p /opt/hermes && cd /opt/hermes
cat > compose.yaml <<'YAML'
name: hermes
services:
  hermes:
    image: nousresearch/hermes-agent
    command: gateway run
    restart: unless-stopped
    volumes:
      - ./data:/opt/data
    networks: [web]
  caddy:
    image: caddy:2
    restart: unless-stopped
    ports: ["80:80", "443:443", "443:443/udp"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy:/data
    networks: [web]
volumes:
  caddy:
networks:
  web:
    ipam:
      config:
        - subnet: 172.30.90.0/24
YAML
cat > Caddyfile <<'CADDY'
hermes.example.com {
	@stranger not remote_ip 203.0.113.10
	respond @stranger 403
	reverse_proxy hermes:9120
}
CADDY
```

Replace `hermes.example.com` with your domain and `203.0.113.10` with the IP of the Simple machine. To open the Webapp in your own browser, add your IP after it, separated by a space.

Hermes [advises against a password-only Webapp on the internet](https://hermesagent.com/docs/user-guide/features/webapp-auth#username-password). The IP rule keeps strangers away from the sign-in page, so do not remove it.

**3. Choose a model and enter the key**

```bash
docker compose run --rm hermes setup
```

**4. Turn on the Webapp behind HTTPS**

```bash
docker compose up -d
docker compose exec hermes hermes config set webapp.enabled true
docker compose exec hermes hermes config set webapp.host 0.0.0.0
docker compose exec hermes hermes config set webapp.port 9120
docker compose exec hermes hermes config set webapp.public_url https://hermes.example.com
docker compose exec hermes hermes config set dashboard.trusted_proxies '["172.30.90.0/24"]'
```

`trusted_proxies` is the private network between Caddy and Hermes from the config file above. It lets Hermes know the visitor came over HTTPS.

**5. Set the password**

```bash
(umask 077; openssl rand -base64 24 > simple-password.txt)
docker compose exec -T hermes hermes webapp password --username simple --password-stdin < simple-password.txt
docker compose restart hermes
```

### The machine already runs Nginx or Caddy

Remove the `caddy` part from `compose.yaml` and publish Hermes locally with `ports: ["127.0.0.1:9120:9120"]`. With Docker, a proxy on the machine enters the container from `172.30.90.1`, which is still inside the `trusted_proxies` of step 4.

If Hermes is installed directly on the machine, set `webapp.host` to `127.0.0.1` and skip `trusted_proxies`.

Caddy:

```caddyfile
hermes.example.com {
	@stranger not remote_ip 203.0.113.10
	respond @stranger 403
	reverse_proxy 127.0.0.1:9120
}
```

Nginx, inside a `server` block that already has an HTTPS certificate:

```nginx
location / {
    allow 203.0.113.10;
    deny all;
    proxy_pass http://127.0.0.1:9120;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 1h;
    client_max_body_size 100m;
}
```

Without the `Upgrade` and `Connection` lines a browser can open the address, but Simple cannot connect.

### No public IP

Use [Cloudflare Tunnel](https://hermesagent.com/docs/user-guide/docker#webapp-behind-a-proxy) and point the hostname at `http://hermes:9120`. Add a WAF rule that lets only the IP of Simple in. Do not put a Cloudflare Access sign-in page in front of this hostname, because Simple cannot pass it.

## Mac mini, office machine, or anything behind a home router

When Hermes runs on a machine without a public address, use Simple Connector. The machine calls out to Simple, so there is no domain, static IP, open port or Tailscale to set up.

You need:

- Simple on an `https://` address that the machine can open.
- macOS 13.5 or newer, or Linux, with Hermes already working there.

Steps:

1. In Simple, go to **Settings → Agent connections → Add a machine** and name it.
2. Copy the command and paste it into Terminal on that machine. Use the same account that runs Hermes. Each command works once, for 15 minutes.
3. The screen moves on by itself when the machine is connected. Pick a profile and create your bot.

Chat, files, voice calls and creating bots all go through this connection. Watching the bot's screen works only when the machine runs Linux, because Hermes does not support it on macOS yet.

**Machine off or offline:** messages to its bots are kept, and the bots answer when it is back. To keep a Mac on duty, turn off sleep in **System Settings → Energy** and turn on automatic login, because the connector runs while that account is signed in.

**Security:** Hermes still listens only inside the machine. The connector only passes calls to Hermes and opens nothing else. Even so, whoever manages bots in Simple controls Hermes on that machine, the same as when you connect by address. **Disconnect** stops the connection at once and cancels the old key.

To remove it from the machine:

```bash
~/.simple-connector/node/bin/node ~/.simple-connector/connector.cjs uninstall
```

If something goes wrong, read `~/.simple-connector/connector.log` on a Mac, or `journalctl --user -u simple-connector` on Linux.

## Check before connecting

```bash
docker compose exec hermes hermes webapp --status
```

You should see `Serving at http://127.0.0.1:9120`. That is the view from inside the container, not a mistake. If it says `still starting`, wait another minute.

Then test from the machine running Simple:

```bash
# Option A
docker compose -f /opt/simple/compose.yaml exec api node -e "fetch('http://hermes:9120/api/auth/providers').then(async r=>console.log(r.status, await r.text()))"

# Option B
curl https://hermes.example.com/api/auth/providers
```

A good answer contains `"name":"basic"` and `"supports_password":true`.

For option B, also test from another network, such as a phone with Wi-Fi off: `https://hermes.example.com` must show an empty page with error 403, and `http://HERMES-IP:9120` must not open.

## Connect in Simple

1. Go to **Settings → Agent connections → Connect by address**.
2. Paste the address, type the username `simple` and the password. Simple uses the password once to sign in and does not keep it.
3. Name your first bot and send it a message.

To add more bots, type `/bot` with what you need, such as `/bot three bots: accounting, warehouse, customer care`. Simple creates a separate Hermes profile for each one.

## Change the model of each bot

Open the bot's settings, open **Model** and tap the one you want. The list shows the providers set up on Hermes. To add a provider, run this on the Hermes machine:

```bash
docker compose exec hermes hermes model                    # default profile
docker compose exec hermes hermes -p bot-warehouse model   # only the bot-warehouse profile
```

## Still on the old dashboard at port 9119

It keeps working with Simple, so there is no rush. When you want to move, follow the [Hermes migration steps](https://hermesagent.com/docs/user-guide/docker#moving-a-dashboard-backend-to-the-gateway) and keep the same address. Then go to **Settings → Agent connections** and press **Sign in again**. Bots and messages in Simple stay as they are.

## Update and back up

```bash
cd /opt/hermes
docker compose pull && docker compose up -d
tar czf hermes-backup-$(date +%F).tgz data
```

The `data` folder holds memory, skills, profiles and API keys. Keep backups somewhere private.

## Common problems

| What you see                                        | Cause and fix                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Cannot reach Hermes                                 | Hermes is still starting, wait a minute. If it persists, run Check before connecting  |
| The address is not a Hermes dashboard               | Wrong port, or the IP of Simple is blocked (403). Check the IP in `Caddyfile`         |
| Username and password sign-in is not enabled        | The password command was not run, or Hermes was not restarted after it                |
| Wrong Hermes username or password                   | The username must be `simple`. Set the password again, then restart Hermes            |
| Too many attempts                                   | Hermes blocks sign-in for a minute after 10 tries. Wait and try again                 |
| The address opens, but Simple still cannot reach it | The proxy does not pass WebSocket. On Nginx, add the `Upgrade` and `Connection` lines |
| Bots reply with a model error                       | Missing key or no credit. Run `docker compose exec hermes hermes model`               |
| The browser shows 502                               | `webapp.host` is still `127.0.0.1`. In Docker it must be `0.0.0.0`                    |
| The Hermes session has expired                      | The password changed or Hermes was reinstalled. Press Sign in again in Settings       |

## Hermes documentation

- [Run with Docker](https://hermesagent.com/docs/user-guide/docker)
- [Webapp sign-in](https://hermesagent.com/docs/user-guide/features/webapp-auth)
- [Model providers](https://hermesagent.com/docs/integrations/providers)
