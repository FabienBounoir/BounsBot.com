import { request } from "./request"

export const best = () => request("/guilds/best")
export const sendMessage = (guildId, message) => request("/guilds/send", { method: "POST", body: message, guildId })
export const getConfiguration = (guildId) => request(`/guilds/configuration/${guildId}`, { guildId })
export const updateConfiguration = (guildId, changes) => request(`/guilds/configuration/${guildId}`, { method: "PATCH", body: changes, guildId })
export const getElement = (guildId, element) => request(`/guilds/${guildId}/${element}`, { guildId })
