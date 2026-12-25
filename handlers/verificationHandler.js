const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { config, isValidId } = require('../utils/config');
const { logModAction } = require('../utils/modLogger');

/**
 * Rebuilds an existing message's button row with all buttons disabled.
 */
function buildDisabledRow(message) {
  const existingRow = message.components?.[0];
  if (!existingRow) return [];

  const disabledButtons = existingRow.components.map((component) =>
    ButtonBuilder.from(component).setDisabled(true)
  );
  return [new ActionRowBuilder().addComponents(disabledButtons)];
}

/**
 * Handles clicking the "Verify" button -> opens the two-field Modal form.
 */
async function handleVerifyButton(interaction) {
  // Prevent already-verified members from resubmitting
  if (
    config.verifiedRoleIds.length > 0 &&
    config.verifiedRoleIds.every((roleId) => interaction.member.roles.cache.has(roleId))
  ) {
    return interaction.reply({
      content: 'You are already verified on this server.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const modal = new ModalBuilder()
    .setCustomId('verify_modal')
    .setTitle('Server Verification');

  const nameInput = new TextInputBuilder()
    .setCustomId('verify_name')
    .setLabel('Your Name')
    .setPlaceholder('Enter your name or preferred nickname')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(100);

  const invitedByInput = new TextInputBuilder()
    .setCustomId('verify_invited_by')
    .setLabel('Who invited you to the server?')
    .setPlaceholder('Username, display name, or how you found us')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(100);

  modal.addComponents(
    new ActionRowBuilder().addComponents(nameInput),
    new ActionRowBuilder().addComponents(invitedByInput)
  );

  await interaction.showModal(modal);
}

/**
 * Handles submission of the Verification Modal -> posts embed + Accept/Deny buttons to review channel.
 */
async function handleVerifyModalSubmit(interaction) {
  if (!interaction.inGuild()) {
    return interaction.reply({
      content: 'This form can only be submitted inside a server.',
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!isValidId(config.verificationReviewChannelId)) {
    return interaction.reply({
      content: 'Verification review channel is not configured. Please contact an administrator.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const reviewChannel = await interaction.guild.channels
    .fetch(config.verificationReviewChannelId)
    .catch(() => null);

  if (!reviewChannel || !reviewChannel.isTextBased()) {
    return interaction.reply({
      content: 'Could not locate the verification review channel. Please contact an administrator.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const nameAnswer = interaction.fields.getTextInputValue('verify_name').trim();
  const invitedByAnswer = interaction.fields.getTextInputValue('verify_invited_by').trim();
  const { user, member, guild } = interaction;

  const createdUnix = Math.floor(user.createdTimestamp / 1000);
  const joinedUnix = member.joinedTimestamp ? Math.floor(member.joinedTimestamp / 1000) : null;

  const reviewEmbed = new EmbedBuilder()
    .setTitle('New Verification Application')
    .setColor(0x5865f2)
    .setThumbnail(user.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: 'Applicant', value: `${user} (\`${user.tag}\`)`, inline: true },
      { name: 'Discord ID', value: `\`${user.id}\``, inline: true },
      { name: '\u200b', value: '\u200b', inline: true },
      {
        name: 'Account Created',
        value: `<t:${createdUnix}:F>\n(<t:${createdUnix}:R>)`,
        inline: true,
      },
      {
        name: 'Joined Server',
        value: joinedUnix ? `<t:${joinedUnix}:F>\n(<t:${joinedUnix}:R>)` : 'Unknown',
        inline: true,
      },
      { name: '\u200b', value: '\u200b', inline: true },
      { name: 'Name', value: nameAnswer, inline: true },
      { name: 'Invited By', value: invitedByAnswer, inline: true }
    )
    .setFooter({ text: `Status: Pending Review • ${guild.name}` })
    .setTimestamp();

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`verify_accept_${user.id}`)
      .setLabel('Accept')
      .setStyle(ButtonStyle.Success)
      .setEmoji('✅'),
    new ButtonBuilder()
      .setCustomId(`verify_deny_${user.id}`)
      .setLabel('Deny')
      .setStyle(ButtonStyle.Danger)
      .setEmoji('✖️')
  );

  await reviewChannel.send({ embeds: [reviewEmbed], components: [actionRow] });

  await interaction.reply({
    content: 'Your verification application has been submitted and is pending staff review.',
    flags: MessageFlags.Ephemeral,
  });
}

/**
 * Handles Staff clicking "Accept" -> assigns verified roles, removes unverified role, DMs user, disables buttons.
 */
async function handleVerifyAccept(interaction, targetUserId) {
  const hasStaffPerm =
    interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles) ||
    interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers);

  if (!hasStaffPerm) {
    return interaction.reply({
      content: 'You need **Manage Roles** or **Moderate Members** permission to accept applications.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const alreadyProcessed = interaction.message.components?.[0]?.components?.some((c) => c.disabled);
  if (alreadyProcessed) {
    return interaction.reply({
      content: 'This verification application has already been processed.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const botMember = interaction.guild.members.me;
  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return interaction.reply({
      content: 'I am missing the **Manage Roles** permission.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferUpdate();

  const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
  const existingEmbed = interaction.message.embeds[0];
  const disabledComponents = buildDisabledRow(interaction.message);

  if (!targetMember) {
    const leftEmbed = existingEmbed
      ? EmbedBuilder.from(existingEmbed)
      : new EmbedBuilder().setTitle('Verification Application');

    leftEmbed
      .setColor(0x95a5a6)
      .addFields({ name: 'Decision', value: 'Applicant is no longer in the server.', inline: false })
      .setFooter({ text: `Closed by ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [leftEmbed], components: disabledComponents });
    return interaction.followUp({
      content: `Could not verify <@${targetUserId}> because they are no longer in this server.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const addedRoles = [];
  const skippedRoles = [];

  for (const roleId of config.verifiedRoleIds) {
    const role = interaction.guild.roles.cache.get(roleId);
    if (!role || role.managed || role.position >= botMember.roles.highest.position) {
      skippedRoles.push(roleId);
      continue;
    }
    try {
      await targetMember.roles.add(role, `Verification accepted by ${interaction.user.tag}`);
      addedRoles.push(`<@&${role.id}>`);
    } catch (error) {
      console.error(`[VERIFY] Failed adding role ${roleId}:`, error);
      skippedRoles.push(roleId);
    }
  }

  // Remove unverified role if configured
  let removedUnverified = false;
  if (isValidId(config.unverifiedRoleId) && targetMember.roles.cache.has(config.unverifiedRoleId)) {
    const unverifiedRole = interaction.guild.roles.cache.get(config.unverifiedRoleId);
    if (unverifiedRole && unverifiedRole.position < botMember.roles.highest.position) {
      await targetMember.roles
        .remove(unverifiedRole, `Verification accepted by ${interaction.user.tag}`)
        .then(() => {
          removedUnverified = true;
        })
        .catch((err) => console.error('[VERIFY] Failed removing unverified role:', err));
    }
  }

  // Attempt to DM the accepted user gracefully
  const dmSent = await targetMember
    .send(
      `Welcome to **${interaction.guild.name}**! Your verification application has been **accepted** by staff. You now have access to the server.`
    )
    .then(() => true)
    .catch(() => false);

  const acceptedEmbed = existingEmbed
    ? EmbedBuilder.from(existingEmbed)
    : new EmbedBuilder().setTitle('Verification Application');

  acceptedEmbed
    .setColor(0x57f287)
    .addFields({
      name: 'Decision',
      value: `Accepted by ${interaction.user} (\`${interaction.user.tag}\`)`,
      inline: false,
    })
    .setFooter({ text: `Accepted by ${interaction.user.tag}` })
    .setTimestamp();

  await interaction.editReply({ embeds: [acceptedEmbed], components: disabledComponents });

  await logModAction(interaction.guild, {
    action: 'Verification Accepted',
    color: 0x57f287,
    target: targetMember.user,
    moderator: interaction.user,
    reason: 'Verification form approved',
    extraFields: [
      {
        name: 'Roles Granted',
        value: addedRoles.length > 0 ? addedRoles.join(', ') : 'None',
        inline: true,
      },
      {
        name: 'DM Sent',
        value: dmSent ? 'Yes' : 'No (DMs closed)',
        inline: true,
      },
    ],
  });

  const summary = [
    `Accepted ${targetMember} (\`${targetMember.user.tag}\`).`,
    `Roles added: ${addedRoles.length > 0 ? addedRoles.join(', ') : 'None configured/eligible'}.`,
    removedUnverified ? 'Removed unverified role.' : null,
    skippedRoles.length > 0 ? `Skipped roles (missing or above bot role): ${skippedRoles.join(', ')}.` : null,
    dmSent ? 'DM confirmation sent.' : 'Could not DM user (DMs closed).',
  ]
    .filter(Boolean)
    .join('\n');

  await interaction.followUp({ content: summary, flags: MessageFlags.Ephemeral });
}

/**
 * Handles Staff clicking "Deny" -> attempts DM, kicks applicant, updates embed, disables buttons.
 */
async function handleVerifyDeny(interaction, targetUserId) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.KickMembers)) {
    return interaction.reply({
      content: 'You need **Kick Members** permission to deny verification applications.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const alreadyProcessed = interaction.message.components?.[0]?.components?.some((c) => c.disabled);
  if (alreadyProcessed) {
    return interaction.reply({
      content: 'This verification application has already been processed.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const botMember = interaction.guild.members.me;
  if (!botMember.permissions.has(PermissionFlagsBits.KickMembers)) {
    return interaction.reply({
      content: 'I am missing the **Kick Members** permission.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferUpdate();

  const targetMember = await interaction.guild.members.fetch(targetUserId).catch(() => null);
  const existingEmbed = interaction.message.embeds[0];
  const disabledComponents = buildDisabledRow(interaction.message);

  if (!targetMember) {
    const leftEmbed = existingEmbed
      ? EmbedBuilder.from(existingEmbed)
      : new EmbedBuilder().setTitle('Verification Application');

    leftEmbed
      .setColor(0x95a5a6)
      .addFields({ name: 'Decision', value: 'Applicant is no longer in the server.', inline: false })
      .setFooter({ text: `Closed by ${interaction.user.tag}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [leftEmbed], components: disabledComponents });
    return interaction.followUp({
      content: `<@${targetUserId}> is no longer in this server.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (!targetMember.kickable) {
    return interaction.followUp({
      content: `I cannot kick **${targetMember.user.tag}** because their highest role is equal to or higher than mine (or they are the server owner).`,
      flags: MessageFlags.Ephemeral,
    });
  }

  // Attempt DM BEFORE kicking (bots often cannot DM users with no shared servers)
  const dmSent = await targetMember
    .send(
      `Your verification application for **${interaction.guild.name}** has been **denied**, and you have been removed from the server.`
    )
    .then(() => true)
    .catch(() => false);

  const kickReason = `Verification Denied by ${interaction.user.tag}`;
  await targetMember.kick(kickReason);

  const deniedEmbed = existingEmbed
    ? EmbedBuilder.from(existingEmbed)
    : new EmbedBuilder().setTitle('Verification Application');

  deniedEmbed
    .setColor(0xed4245)
    .addFields({
      name: 'Decision',
      value: `Denied & Kicked by ${interaction.user} (\`${interaction.user.tag}\`)`,
      inline: false,
    })
    .setFooter({ text: `Denied & Kicked by ${interaction.user.tag}` })
    .setTimestamp();

  await interaction.editReply({ embeds: [deniedEmbed], components: disabledComponents });

  await logModAction(interaction.guild, {
    action: 'Verification Denied (Kick)',
    color: 0xed4245,
    target: targetMember.user,
    moderator: interaction.user,
    reason: kickReason,
    extraFields: [{ name: 'DM Sent', value: dmSent ? 'Yes' : 'No (DMs closed)', inline: true }],
  });

  await interaction.followUp({
    content: `Denied and kicked **${targetMember.user.tag}**.\n${dmSent ? 'DM notification sent.' : 'Could not DM user (DMs closed).'}`,
    flags: MessageFlags.Ephemeral,
  });
}

module.exports = {
  handleVerifyButton,
  handleVerifyModalSubmit,
  handleVerifyAccept,
  handleVerifyDeny,
};
