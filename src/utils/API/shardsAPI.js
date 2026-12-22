import { request } from "./request"

export const getStatus = () => request("/shards")
export const searchGuild = (guildId) => request(`/shards/search/${guildId}`)
