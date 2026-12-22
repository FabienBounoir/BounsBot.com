import { request } from "./request"

export const login = async (code) => {
    const response = await request(`/auth/login?${new URLSearchParams({ code })}`)
    if (!response?.success) throw new Error(response?.message)

    localStorage.setItem("token", response.data.token)
    localStorage.setItem("user", JSON.stringify(response.data.user))
    return response
}

export const logout = () => request("/auth/logout", { method: "POST" })
export const getGuilds = () => request("/auth/guilds")
export const getUser = () => request("/auth/user")
