import { request } from "./request"

export const global = (page = 0) => request(`/levels/global?${new URLSearchParams({ page })}`)
export const guild = (guildId, page = 0) => request(`/levels/guild/${encodeURIComponent(guildId)}?${new URLSearchParams({ page })}`)
