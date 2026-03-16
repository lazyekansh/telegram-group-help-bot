# Telegram Group Bot

A full-featured Telegram group management bot built with Next.js 14, deployed on Vercel using webhooks. No polling, fully serverless, always on.

---

## Repository Structure

```
tg-group-bot/
├── prisma/
│   └── schema.prisma               # All database models
│
├── src/
│   ├── app/
│   │   ├── page.tsx                # Status homepage
│   │   ├── layout.tsx
│   │   └── api/
│   │       ├── webhook/
│   │       │   └── route.ts        # Telegram sends every update here (POST)
│   │       ├── setup/
│   │       │   └── route.ts        # Register webhook with Telegram (GET, one-time)
│   │       └── stats/
│   │           └── route.ts        # Public JSON stats endpoint (GET)
│   │
│   └── lib/
│       ├── bot/
│       │   ├── router.ts           # Main dispatcher — all update routing lives here
│       │   └── telegram.ts         # Every Telegram API call (send, ban, mute, etc.)
│       │
│       ├── db/
│       │   ├── client.ts           # Prisma singleton
│       │   ├── groups.ts           # Group CRUD, ban/unban, settings
│       │   ├── users.ts            # User CRUD, global admin management
│       │   ├── moderation.ts       # Warns, mutes, bans, banned words
│       │   └── logs.ts             # Command logging and rate limiting
│       │
│       ├── handlers/
│       │   ├── general.ts          # /start /help /info /rules
│       │   ├── moderation.ts       # All moderation commands
│       │   └── owner.ts            # Owner and global admin commands
│       │
│       └── middleware/
│           └── permissions.ts      # Role resolution for every incoming message
│
├── .env.example                    # Copy to .env.local and fill in values
├── next.config.js
├── package.json
└── tsconfig.json
```

### Where to make changes

| Goal                              | File                                     |
|-----------------------------------|------------------------------------------|
| Add a new command                 | `src/lib/bot/router.ts` + new handler    |
| Change /help or /rules text       | `src/lib/handlers/general.ts`            |
| Change moderation logic           | `src/lib/handlers/moderation.ts`         |
| Change auto-mod behavior          | `src/lib/bot/router.ts` → `runAutoMod()` |
| Change rate limits                | `src/lib/db/logs.ts`                     |
| Add a new database model          | `prisma/schema.prisma` then `npm run db:push` |
| Change Telegram API calls         | `src/lib/bot/telegram.ts`                |

---

## Setup Guide

### Step 1 — Create the bot on Telegram

1. Open Telegram and message **@BotFather**
2. Send `/newbot` and follow the steps — copy the **bot token**
3. Send `/setprivacy` → select your bot → choose **Disable**
   - This is required so the bot can read group messages
4. Add the bot to your group and promote it as an **administrator**
   - It needs: Delete messages, Ban users, Restrict members

### Step 2 — Get your Telegram user ID

Message **@userinfobot** — it replies with your numeric ID. This is your `OWNER_ID`.

### Step 3 — Create a free PostgreSQL database

Go to **neon.tech** (recommended) or **supabase.com**, create a project, and copy the connection string. This is your `DATABASE_URL`.

### Step 4 — Set up a log channel (optional)

1. Create a new private channel in Telegram
2. Add the bot as an administrator
3. Forward any message from that channel to **@userinfobot** to get the channel ID
4. Put the ID (it starts with -100) into `LOG_CHANNEL_ID`

### Step 5 — Configure environment variables

```bash
cp .env.example .env.local
# Open .env.local and fill in all values
```

For `WEBHOOK_SECRET` and `SETUP_SECRET`, just make up any random strings. Example:
- `WEBHOOK_SECRET=a7f3c9d2e8b1...` (32+ random chars)
- `SETUP_SECRET=mydeploypassword2024`

### Step 6 — Push the database schema

```bash
npm install
npm run db:push
```

### Step 7 — Deploy to Vercel

```bash
npx vercel
```

When prompted, add all environment variables from `.env.example` — or add them in the Vercel dashboard under **Project Settings > Environment Variables** after deploying.

### Step 8 — Register the webhook (one time only)

After deploy, open this URL in your browser:

```
https://your-app.vercel.app/api/setup?secret=YOUR_SETUP_SECRET
```

You will see: `{ "result": { "ok": true } }`

The bot is now live and receiving updates via webhook.

---

## Commands

### General (everyone)

| Command | Description                              |
|---------|------------------------------------------|
| /start  | Introduction message                     |
| /help   | Full command list                        |
| /info   | Group info, settings, and your role      |
| /rules  | Show group rules                         |

### Moderation (group admins only)

All moderation commands that target a user require you to **reply to their message**.

| Command               | Description                                        |
|-----------------------|----------------------------------------------------|
| /ban [reason]         | Permanently ban a user                             |
| /kick [reason]        | Kick a user (they can rejoin)                      |
| /unban                | Unban a user (reply or provide user ID)            |
| /mute [duration]      | Mute a user. Duration: 30m, 2h, 1d — or permanent |
| /unmute               | Unmute a user                                      |
| /warn [reason]        | Warn a user — auto-bans at max warns               |
| /unwarn               | Remove the last warning from a user                |
| /warns                | Show all warnings for a user                       |
| /resetwarns           | Clear all warnings for a user                      |
| /del                  | Delete a message (reply to it)                     |

### Group Settings (group admins only)

| Command                | Description                                       |
|------------------------|---------------------------------------------------|
| /addword word          | Add a word to the banned words list               |
| /removeword word       | Remove a word from the banned words list          |
| /bannedwords           | Show all banned words                             |
| /setwelcome message    | Set welcome message — use {name} for member name  |
| /togglewelcome         | Enable or disable welcome messages                |
| /togglelinks           | Enable or disable anti-links filter               |
| /setmaxwarns number    | Set how many warns trigger auto-ban (default: 3)  |

### Owner Commands

| Command                     | Description                               |
|-----------------------------|-------------------------------------------|
| /bangroup id [reason]       | Ban a group from using the bot            |
| /unbangroup id              | Remove a group ban                        |
| /broadcast message          | Send a message to all active groups       |
| /stats                      | View bot usage statistics                 |
| /addadmin userId            | Promote a user to global admin            |
| /removeadmin userId         | Remove a global admin                     |
| /listadmins                 | List all global admins                    |

---

## Permission Levels

| Level       | Who                                   | Access                              |
|-------------|---------------------------------------|-------------------------------------|
| owner       | User with OWNER_ID                    | Everything                          |
| globalAdmin | Added via /addadmin                   | /stats and global utilities         |
| groupAdmin  | Telegram group administrators         | All moderation and settings         |
| user        | Everyone else                         | /start /help /info /rules only      |

Anonymous administrators are fully supported. If a command comes from the group itself (Telegram anonymous admin mode), the bot detects it and grants group admin access.

---

## How it works

```
Telegram  →  POST /api/webhook
               │
               └─  router.ts: handleUpdate()
                     ├── my_chat_member event  →  register or deactivate group
                     ├── group message
                     │     ├── check banned     →  refuse if group is banned
                     │     ├── upsert group + user
                     │     ├── new_chat_members →  send welcome message
                     │     ├── runAutoMod()     →  anti-links, banned words
                     │     ├── check rate limit →  reject if spamming
                     │     ├── resolveContext() →  determine role
                     │     └── routeCommand()   →  dispatch to handler
                     └── DM message  →  owner-only commands work in DMs too
```
