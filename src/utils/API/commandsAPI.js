import { request } from "./request"

export const get = () => request(`/commands?${new URLSearchParams({ locale: navigator.language })}`)
