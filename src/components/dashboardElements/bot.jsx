import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next";
import { toast } from 'sonner'
import * as guildsAPI from "../../utils/API/guildsAPI";
import { getUserInformations } from "../../utils/API/userAPI";

/** Le bot répond un code quand il refuse, avec un texte pour chacun. « CODE:3 » : la troisième action d'un template */
export const errorText = (t, i18n, error, fallback = "dashboard.botError.FAILED") => {
    const [code, number] = String(error.message).split(":"), key = `dashboard.botError.${code}`
    return (/^\d+$/.test(number) && i18n.exists(key) ? `${t("dashboard.templates.action")} ${number} : ` : "") + t(error.status === 503 || error.name === "TimeoutError" ? "dashboard.error.bot" : i18n.exists(key) ? key : fallback)
}

/** Actions faites tout de suite par le bot, sans le bouton Enregistrer. `run` renvoie null si le bot a refusé ; `onError` dit pourquoi */
export const useBot = (guildId) => {
    const { t, i18n } = useTranslation();
    const [busy, setBusy] = useState(false)

    const run = async (action, data, { quiet, onError } = {}) => {
        setBusy(true)
        try {
            const result = await guildsAPI.bot(guildId, action, data)
            if (!quiet) toast.success(t("dashboard.done"))
            return result ?? true
        }
        catch (error) {
            console.error("Bot action error", action, error)
            toast.error(errorText(t, i18n, error))
            onError?.(error)
            return null
        }
        finally { setBusy(false) }
    }

    return { busy, run }
}

/** Langue du site, écrite comme Discord */
export const useLocale = () => {
    const { i18n } = useTranslation();
    const language = i18n.language.split("-")[0]
    return { en: "en-US", es: "es-ES", zh: "zh-CN" }[language] ?? language
}

/** Ce que le bot sait du serveur. `state` : LOADING, LOADED ou ERROR */
export const useBotData = (guildId, action) => {
    const locale = useLocale()
    const [data, setData] = useState(null)
    const [state, setState] = useState("LOADING")

    const reload = useCallback(async () => {
        setState("LOADING")
        try {
            setData(await guildsAPI.bot(guildId, action, { locale }))
            setState("LOADED")
        }
        catch (error) {
            console.error("Bot read error", action, error)
            setState("ERROR")
        }
    }, [guildId, action, locale])

    useEffect(() => { reload() }, [reload])
    return { data, setData, state, reload }
}

/** Noms et avatars, demandés une seule fois par personne */
export const usePeople = (guildId, ids) => {
    const [people, setPeople] = useState({})
    const asked = useRef(new Set())
    const wanted = [...new Set(ids.filter(id => /^\d{17,20}$/.test(id)))].join()

    useEffect(() => {
        const missing = wanted.split(",").filter(id => id && !asked.current.has(id))
        for (const id of missing) asked.current.add(id)
        for (let i = 0; i < missing.length; i += 100) {
            getUserInformations(missing.slice(i, i + 100), guildId)
                .then(users => setPeople(known => ({ ...known, ...Object.fromEntries(users.map(user => [user.id, { name: user.globalName || user.username, tag: user.tag, avatar: user.displayAvatarURL }])) })))
                .catch(error => console.error("Get users error", error))
        }
    }, [guildId, wanted])

    return people
}

export const Person = ({ id, name, tag, avatar, children }) => (
    <div className="person">
        <img src={avatar ?? "https://cdn.discordapp.com/embed/avatars/0.png"} alt="" loading="lazy" width="40" height="40" />
        <div><strong>{name ?? id}</strong><span>{children ?? tag ?? id}</span></div>
    </div>
)

/** Date et heure courtes, dans la langue du site */
export const useDate = () => {
    const { i18n } = useTranslation();
    return (date) => new Date(date).toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" })
}
