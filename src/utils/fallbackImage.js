/** Image introuvable : on change son adresse, une seule fois. Remplacer la balise elle-même ferait planter React */
export const fallbackImage = (url) => ({ currentTarget }) => {
    if (currentTarget.dataset.fallback) return
    currentTarget.dataset.fallback = "1"
    currentTarget.src = url
}

export const defaultAvatar = (number = Math.floor(Math.random() * 6)) => `https://cdn.discordapp.com/embed/avatars/${number}.png`
