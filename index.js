require('dotenv').config();
const { Client, GatewayIntentBits, SlashCommandBuilder, EmbedBuilder, MessageFlags, Events } = require('discord.js');

const { DISCORD_TOKEN, CLIENT_ID, CONFESS_CHANNEL_ID, LOG_CHANNEL_ID } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID || !CONFESS_CHANNEL_ID || !LOG_CHANNEL_ID) {
  console.error('Fill all values in .env first');
  process.exit(1);
}

const COOLDOWN = 60 * 1000;
const last = new Map();
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const command = new SlashCommandBuilder()
  .setName('confess')
  .setDescription('Send an anonymous confession (moderators can see the author)')
  .addStringOption(o => o.setName('text').setDescription('Your confession').setRequired(true).setMaxLength(1500));

client.once(Events.ClientReady, async c => {
  await c.application.commands.set([command.toJSON()]);
  console.log('Ready: ' + c.user.tag);
});

client.on(Events.InteractionCreate, async i => {
  if (!i.isChatInputCommand() || i.commandName !== 'confess') return;
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const wait = COOLDOWN - (Date.now() - (last.get(i.user.id) || 0));
    if (wait > 0) return void await i.editReply(`انتظر ${Math.ceil(wait / 1000)} ثانية.`);

    const channel = await client.channels.fetch(CONFESS_CHANNEL_ID);
    const log = await client.channels.fetch(LOG_CHANNEL_ID);
    if (channel.guildId !== i.guildId) return void await i.editReply('هذا الأمر غير مفعّل في هذا السيرفر.');

    const text = i.options.getString('text', true);
    const sent = await channel.send({
      embeds: [new EmbedBuilder().setTitle('اعتراف مجهول').setDescription(text).setColor(0x5865f2).setTimestamp()],
      allowedMentions: { parse: [] }
    });
    last.set(i.user.id, Date.now());
    await log.send({ content: `الكاتب: <@${i.user.id}> — ${sent.url}`, allowedMentions: { parse: [] } });
    await i.editReply('تم نشر اعترافك. (اسمك يظهر للمشرفين فقط)');
  } catch (err) {
    console.error(err);
    await i.editReply('صار خطأ، تأكد من صلاحيات البوت في الرومين.').catch(() => {});
  }
});

client.login(DISCORD_TOKEN);
