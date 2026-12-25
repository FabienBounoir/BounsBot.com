/** Adresse d'une page de la documentation : "" pour l'accueil, "logs" pour /docs/logs */
export const docsUrl = (page = "") => "https://docs.bounsbot.com/" + (page && `docs/${page}`)
