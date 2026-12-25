/**
 * Validates role hierarchy and owner constraints before a moderation action on a member.
 * Returns an error string if blocked, or null if allowed.
 */
function checkMemberHierarchy(interaction, targetMember, botActionLabel = 'moderate') {
  const { guild, member: invoker, client } = interaction;
  const botMember = guild.members.me;

  if (targetMember.id === invoker.id) {
    return `You cannot ${botActionLabel} yourself.`;
  }
  if (targetMember.id === client.user.id) {
    return `I cannot ${botActionLabel} myself.`;
  }
  if (targetMember.id === guild.ownerId) {
    return `You cannot ${botActionLabel} the server owner.`;
  }

  // Server owner bypasses moderator hierarchy check (bot hierarchy still applies)
  if (
    invoker.id !== guild.ownerId &&
    targetMember.roles.highest.position >= invoker.roles.highest.position
  ) {
    return `You cannot ${botActionLabel} **${targetMember.user.tag}** because their highest role is equal to or higher than yours.`;
  }

  if (
    botMember &&
    targetMember.roles.highest.position >= botMember.roles.highest.position
  ) {
    return `I cannot ${botActionLabel} **${targetMember.user.tag}** because their highest role is equal to or higher than mine.`;
  }

  return null;
}

module.exports = { checkMemberHierarchy };
