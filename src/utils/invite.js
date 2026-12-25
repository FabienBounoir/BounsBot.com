/** Ouvre l'ajout du bot sur un serveur */
export const inviteBot = (guildId) => {
    const url = "https://discord.com/oauth2/authorize?client_id=" + import.meta.env.VITE_CLIENT_ID + "&permissions=1945627743&redirect_uri=" + import.meta.env.VITE_REDIRECT_URI + "&scope=bot%20applications.commands&guild_id=" + guildId

    // fenêtre refusée par le navigateur : dans la page
    if (!window.open(url, 'popup', 'height=700px,width=480px,toolbar=no,scrollbars=no,resizable=yes')) window.location.href = url
}
