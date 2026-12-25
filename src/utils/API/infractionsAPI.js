import { request } from "./request"

export const stats = (guildId) => request("/infractions/stats", { guildId })
export const moderatorStats = (guildId) => request("/infractions/modstats", { guildId })
export const list = (guildId, page = 0, limit = 100, filters = {}) => request(`/infractions/list?${new URLSearchParams({ page, limit, ...filters })}`, { guildId })
