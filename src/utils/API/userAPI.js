import { request } from "./request"

export const getUserInformations = (ids, guildId) => request("/user/getusers", { method: "POST", body: { ids, guildId }, guildId })
