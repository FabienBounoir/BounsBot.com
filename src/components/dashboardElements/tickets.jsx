import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import * as guildsAPI from "../../utils/API/guildsAPI";
import { CATEGORY, MultiPicker, Picker, Setting, TEXT, Toggle, usableRoles } from "./settings";

/** Durées proposées, en minutes ; une autre durée choisie avec /ticket setup reste affichée */
const DELAYS = [60, 180, 360, 720, 1440, 2880, 4320, 10080, 20160]

export const Tickets = ({ guildId, configuration, setConfiguration, channels, roles, loading }) => {
    const { t, i18n } = useTranslation();
    const [open, setOpen] = useState(null)

    useEffect(() => {
        let current = true
        setOpen(null)
        guildsAPI.openTickets(guildId).then(tickets => current && setOpen(tickets)).catch(() => current && setOpen([]))
        return () => { current = false }
    }, [guildId])

    if (loading !== "LOADED") return <LoadingComponent />

    const tickets = configuration.tickets ?? {}
    const change = (values) => setConfiguration({ ...configuration, tickets: { ...tickets, ...values } })
    const ofType = (types) => channels.filter(({ type }) => types.includes(type))
    const toggle = (key, disabled) => <Toggle label={t(`dashboard.tickets.${key}.title`)} checked={tickets[key]} disabled={disabled} onChange={(value) => change({ [key]: value })} />

    const duration = (minutes) => {
        const [unit, size] = minutes % 1440 === 0 ? ["day", 1440] : minutes % 60 === 0 ? ["hour", 60] : ["minute", 1]
        return new Intl.NumberFormat(i18n.language, { style: "unit", unit, unitDisplay: "long" }).format(minutes / size)
    }
    // followSince : les tickets déjà ouverts repartent de zéro
    const delay = (key) => <Picker label={t(`dashboard.tickets.${key}.title`)} placeholder={t("dashboard.tickets.never")} value={String(tickets[key] || "")}
        items={[...new Set([...DELAYS, ...(tickets[key] ? [tickets[key]] : [])])].sort((a, b) => a - b).map(minutes => ({ id: String(minutes), name: duration(minutes) }))}
        onChange={(value) => change({ [key]: Number(value) || 0, followSince: Date.now() })} />

    return (<>
        <div className="block"><div className="modules">
            <Setting emoji="📁" name="tickets.category" control={<Picker label={t("dashboard.tickets.category.title")} items={ofType(CATEGORY)} value={tickets.category} onChange={(category) => change({ category })} />} />
            <Setting emoji="🛡️" name="tickets.roles">
                <MultiPicker label={t("dashboard.tickets.roles.title")} items={usableRoles(roles, guildId)} values={tickets.roles} onChange={(roles) => change({ roles })} />
            </Setting>
            <Setting emoji="🔔" name="tickets.ping" control={toggle("ping")} />
            <Setting emoji="🟢" name="tickets.onlineOnly" control={toggle("onlineOnly", !tickets.roles?.length)} />
            <Setting emoji="✏️" name="tickets.requestBeforeOpen" control={toggle("requestBeforeOpen")} />
            <Setting emoji="⏰" name="tickets.remindAfter" control={delay("remindAfter")} />
            <Setting emoji="💤" name="tickets.closeEmpty" control={delay("closeEmpty")} />
            <Setting emoji="🔒" name="tickets.closeSilent" control={delay("closeSilent")} />
            <Setting emoji="📄" name="tickets.transcriptChannel" control={<Picker label={t("dashboard.tickets.transcriptChannel.title")} items={ofType(TEXT)} value={tickets.transcriptChannel} onChange={(transcriptChannel) => change({ transcriptChannel, ...(!transcriptChannel && { autoTranscript: false }) })} />} />
            <Setting emoji="💾" name="tickets.autoTranscript" control={toggle("autoTranscript", !tickets.transcriptChannel)} />
        </div></div>

        <div className="block">
            <h3>{t("dashboard.tickets.open.title")}{open?.length ? ` · ${open.length}` : ""}</h3>
            <div className="modules">
                {open?.length === 0 && <div className="guildModule"><div>{t("dashboard.tickets.open.empty")}</div></div>}
                {open?.map(({ channelId, ticketId, claimUserId, reasonTicket }) => (
                    <div key={channelId} className="guildModule">
                        <div className="top">
                            <span className="emoji" aria-hidden="true">🎫</span>
                            <a className="form-control" href={`https://discord.com/channels/${guildId}/${channelId}`} target="_blank" rel="noreferrer">{t("dashboard.tickets.open.see")}</a>
                        </div>
                        <h5>{channels.find(({ id }) => id === channelId)?.name ?? `#${ticketId}`}</h5>
                        <div>{t(claimUserId ? "dashboard.tickets.open.claimed" : "dashboard.tickets.open.waiting")}{reasonTicket ? ` · ${reasonTicket}` : ""}</div>
                    </div>
                ))}
            </div>
        </div>
        <p className="hint">{t("dashboard.tickets.hint")}</p>
    </>)
}
