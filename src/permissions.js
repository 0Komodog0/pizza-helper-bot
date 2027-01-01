// PERMISSIONS: controleert wie wat mag (eigenaar, Staff Team, moderator).
const { PermissionFlagsBits } = require('discord.js');
const { roles } = require('./config');

const isOwner = (member) => member.id === member.guild.ownerId;
const isStaff = (member) => isOwner(member) || member.roles.cache.has(roles.staff);
const canModerate = (member) =>
  isStaff(member) || member.permissions.has(PermissionFlagsBits.ModerateMembers);
// Teamleden kunnen elkaar geen time-out geven.
const isProtected = (member) =>
  isStaff(member) || member.roles.cache.has(roles.moderator) || member.user.bot;

module.exports = { isOwner, isStaff, canModerate, isProtected };
