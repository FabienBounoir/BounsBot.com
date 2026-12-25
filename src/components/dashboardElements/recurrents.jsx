import { useEffect, useState } from "react"
import { Form } from 'react-bootstrap/'
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import * as guildsAPI from "../../utils/API/guildsAPI";
import { Picker, TEXT, Toggle } from "./settings";
import { VariableField } from "./variables";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
const EMPTY = { channelId: null, content: "", days: [], time: "18:00", once: false, date: "", ignoreDuplicates: false }

export const Recurrents = ({ guildId, channels, loading }) => {
    const { t, i18n } = useTranslation();
    const [messages, setMessages] = useState(null)
    const [error, setError] = useState(false)
    const [draft, setDraft] = useState(EMPTY)
    const [busy, setBusy] = useState(false)

    const load = () => {
        setError(false)
        return guildsAPI.recurrents(guildId).then(setMessages).catch(() => setError(true))
    }

    useEffect(() => {
        setMessages(null)
        load()
    }, [guildId])

    if (error) return <LoadingComponent error errorMessage={t("dashboard.error.load")} onRetry={load} />
    if (loading !== "LOADED" || !messages) return <LoadingComponent />

    // le 1er janvier 2024 est un lundi
    const dayName = (day) => new Date(2024, 0, 1 + DAYS.indexOf(day)).toLocaleDateString(i18n.language, { weekday: "short" })
    const textChannels = channels.filter(({ type }) => TEXT.includes(type))

    const run = async (action) => {
        setBusy(true)
        try {
            await action()
            await load()
        }
        catch {
            toast.error(t("dashboard.error.save"))
        }
        finally {
            setBusy(false)
        }
    }

    const add = () => run(async () => {
        const { time, once, date, days, ...message } = draft
        const at = new Date(date)
        const [hour, minute] = once ? [at.getHours(), at.getMinutes()] : time.split(":").map(Number)
        await guildsAPI.addRecurrent(guildId, { ...message, hour, minute, ...(once ? { date: at.toISOString() } : { days }) })
        setDraft(EMPTY)
    })

    return (<>
        <div className="block"><div className="modules">
            {!messages.length && <div className="guildModule"><div>{t("dashboard.recurrents.empty")}</div></div>}
            {messages.map(({ _id, channelId, content, days, date, hour, minute, isActive, embeds, retryCount }) => (
                <div key={_id} className="guildModule">
                    <div className="top">
                        <span className="emoji" aria-hidden="true">{date ? "📅" : "🔁"}</span>
                        <div className="rowActions">
                            <Toggle label={t("dashboard.recurrents.active")} checked={isActive} disabled={busy} onChange={(value) => run(() => guildsAPI.toggleRecurrent(guildId, _id, value))} />
                            <button type="button" className="cancelButton" disabled={busy} onClick={() => run(() => guildsAPI.deleteRecurrent(guildId, _id))}>{t("dashboard.recurrents.delete")}</button>
                        </div>
                    </div>
                    <h5>{date ? new Date(date).toLocaleString(i18n.language, { dateStyle: "long", timeStyle: "short" }) : `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`} · #{channels.find(({ id }) => id === channelId)?.name ?? "?"}</h5>
                    <div>{DAYS.filter(day => days.includes(day)).map(dayName).join(", ")}{retryCount ? ` · ⚠️ ${retryCount}/10` : ""}</div>
                    <p className="messagePreview">{content || (embeds?.length ? "Embed" : "")}</p>
                </div>
            ))}
        </div></div>

        <div className="block padding-1 recurrentForm">
            <h5>{t("dashboard.recurrents.new")}</h5>
            <VariableField variables="message" as="textarea" rows={3} maxLength={2000} aria-label={t("dashboard.recurrents.content")} placeholder={t("dashboard.recurrents.content")} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} />
            <Form.Check type="switch" id="once" label={t("dashboard.recurrents.once")} checked={draft.once} onChange={(event) => setDraft({ ...draft, once: event.target.checked })} />
            {!draft.once && <div className="days">
                {DAYS.map(day => (
                    <button type="button" key={day} aria-pressed={draft.days.includes(day)} className={draft.days.includes(day) ? "saveButton" : "cancelButton"}
                        onClick={() => setDraft({ ...draft, days: draft.days.includes(day) ? draft.days.filter(other => other !== day) : [...draft.days, day] })}>{dayName(day)}</button>
                ))}
            </div>}
            <div className="addLine">
                <Picker label={t("dashboard.channel")} placeholder={t("dashboard.channel")} items={textChannels} value={draft.channelId} onChange={(channelId) => setDraft({ ...draft, channelId })} />
                {draft.once
                    ? <Form.Control type="datetime-local" aria-label={t("dashboard.recurrents.once")} value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
                    : <Form.Control type="time" aria-label={t("dashboard.recurrents.time")} value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} />}
            </div>
            <Form.Check type="switch" id="ignoreDuplicates" label={t("dashboard.recurrents.ignoreDuplicates")} checked={draft.ignoreDuplicates} onChange={(event) => setDraft({ ...draft, ignoreDuplicates: event.target.checked })} />
            {!draft.once && <p className="hint">{t("dashboard.recurrents.time")}</p>}
            <button type="button" className="saveButton" disabled={busy || !draft.channelId || !draft.content.trim() || (draft.once ? !(new Date(draft.date) > new Date()) : !draft.days.length || !draft.time)} onClick={add}>{t("dashboard.recurrents.add")}</button>
        </div>
    </>)
}
