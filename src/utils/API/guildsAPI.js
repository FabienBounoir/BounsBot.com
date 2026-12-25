import { request } from "./request"

export const best = () => request("/guilds/best")
export const sendMessage = (guildId, message) => request("/guilds/send", { method: "POST", body: message, guildId })
export const getConfiguration = (guildId) => request(`/guilds/configuration/${guildId}`, { guildId })
export const updateConfiguration = (guildId, changes) => request(`/guilds/configuration/${guildId}`, { method: "PATCH", body: changes, guildId })
export const getElement = (guildId, element) => request(`/guilds/${guildId}/${element}`, { guildId })

export const openTickets = (guildId) => request("/guilds/tickets", { guildId })
export const recurrents = (guildId) => request("/guilds/recurrents", { guildId })
export const addRecurrent = (guildId, message) => request("/guilds/recurrents", { method: "POST", body: message, guildId })
export const toggleRecurrent = (guildId, id, isActive) => request(`/guilds/recurrents/${id}`, { method: "PATCH", body: { isActive }, guildId })
export const deleteRecurrent = (guildId, id) => request(`/guilds/recurrents/${id}`, { method: "DELETE", guildId })

export const journal = (guildId) => request("/guilds/journal", { guildId })
/** Lit ou fait quelque chose par le bot, voir src/utils/dashboard.js chez lui ; "user" : dans son propre compte, voir src/utils/account.js */
export const bot = (guildId, action, data = {}) => (guildId === "user" ? request(`/account/${action}`, { method: "POST", body: data }) : request(`/guilds/bot/${action}`, { method: "POST", body: data, guildId })).then(({ result }) => result)
