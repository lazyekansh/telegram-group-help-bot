import { sendMessage } from "../bot/telegram";
import { Context } from "../middleware/permissions";
import { getGroup } from "../db/groups";

const CHANNEL_URL = "https://t.me/lazyekansh";

const channelButton = {
  inline_keyboard: [
    [{ text: "Join Official Channel", url: CHANNEL_URL }],
  ],
};

const START_TEXT = `Welcome to LE Group Help Bot

This bot helps you manage and moderate your Telegram groups with ease.

What I can do:
- Moderate members (ban, kick, mute, warn)
- Auto-delete banned words and links
- Welcome new members automatically
- Track warnings and auto-ban on limit

Add me to your group and make me admin to get started.
Use /help to see all available commands.`;

const USER_HELP = `Available Commands

General
/start        Introduction and bot info
/help         Show this command list
/info         Group details and your role
/rules        Show group rules
/warns        Check warnings (reply to a user)

Moderation  (admins only)
/ban          Ban a user
/kick         Kick a user
/unban        Unban a user
/mute         Mute a user (e.g. /mute 1h or /mute 30m)
/unmute       Unmute a user
/warn         Warn a user
/unwarn       Remove last warning
/resetwarns   Clear all warnings
/del          Delete a message

Settings  (admins only)
/addword        Add a banned word
/removeword     Remove a banned word
/bannedwords    List all banned words
/setwelcome     Set welcome message, use {name}
/togglewelcome  Toggle welcome messages on or off
/togglelinks    Toggle anti-links filter on or off
/setmaxwarns    Set warn limit before auto-ban

Reply to a user message when running moderation commands.`;

export async function handleStart(ctx: Context) {
  return sendMessage(ctx.chatId, START_TEXT, {
    reply_markup: channelButton,
  });
}

export async function handleHelp(ctx: Context) {
  return sendMessage(ctx.chatId, USER_HELP, {
    reply_markup: channelButton,
  });
}

export async function handleInfo(ctx: Context) {
  const group = await getGroup(ctx.chatId);

  const roleLabel =
    ctx.role === "owner" ? "Bot Owner"
    : ctx.role === "globalAdmin" ? "Global Admin"
    : ctx.role === "groupAdmin" ? "Group Admin"
    : "Member";

  const status = group?.isBanned
    ? "Banned"
    : group?.isActive
    ? "Active"
    : "Inactive";

  const text = `Group Info

Name           : ${group?.title || "Unknown"}
ID             : ${ctx.chatId}
Status         : ${status}
Welcome msgs   : ${group?.welcomeEnabled ? "On" : "Off"}
Anti-links     : ${group?.antiLinksEnabled ? "On" : "Off"}
Max warns      : ${group?.maxWarns ?? 3}

Your Role

Role           : ${roleLabel}
${ctx.isAnon ? "Identity       : Anonymous Admin" : `User ID        : ${ctx.userId}`}`;

  return sendMessage(ctx.chatId, text, {
    reply_markup: channelButton,
  });
}

export async function handleRules(ctx: Context) {
  const text =
    process.env.GROUP_RULES ||
    `Group Rules

1. Be respectful to all members.
2. No spam or unsolicited promotion.
3. Stay on topic.
4. No offensive or harmful content.
5. Follow administrator instructions.

Violations may result in removal from the group.`;

  return sendMessage(ctx.chatId, text, {
    reply_markup: channelButton,
  });
}
