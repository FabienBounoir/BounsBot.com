/**
 * Appel au backend. Toute réponse qui n'est pas un succès lève une erreur avec `status`
 * (401 : session expirée, 403 : pas admin, 503 : bot injoignable, absent : backend injoignable)
 */
export const request = async (path, { method = "GET", body, guildId } = {}) => {
    const token = localStorage.getItem("token")

    const response = await fetch(import.meta.env.VITE_HOSTNAME_BACKEND + path, {
        method,
        headers: {
            ...(body && { "Content-Type": "application/json" }),
            ...(guildId && { guildId }),
            ...(token && { Authorization: `Bearer ${token}` })
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(30000)
    })

    const data = await response.json().catch(() => null)
    if (!response.ok) throw Object.assign(new Error(data?.message || response.statusText), { status: response.status })

    return data
}

export const clearSession = () => {
    for (const key of ["user", "token", "tokenType"]) localStorage.removeItem(key)
}
