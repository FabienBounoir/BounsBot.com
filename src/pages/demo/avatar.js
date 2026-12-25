/** Un avatar est une image de Discord, ou un chiffre de 0 à 5 : les avatars par défaut */
export const avatarUrl = (avatar) => /^\d$/.test(avatar) ? `https://cdn.discordapp.com/embed/avatars/${avatar}.png` : `${avatar}?size=128`
