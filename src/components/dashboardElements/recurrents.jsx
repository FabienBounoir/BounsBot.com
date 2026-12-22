import { useEffect, useState } from "react"
import { Form } from 'react-bootstrap/'
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import * as guildsAPI from "../../utils/API/guildsAPI";
import { Picker, TEXT, Toggle } from "./settings";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]
const EMPTY = { channelId: null, content: "", days: [], time: "18:00", ignoreDuplicates: false }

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
        const { time, ...message } = draft
        const [hour, minute] = time.split(":").map(Number)
        await guildsAPI.addRecurrent(guildId, { ...message, hour, minute })
        setDraft(EMPTY)
    })

    return (<>
        <div className="block"><div className="modules">
            {!messages.length && <div className="guildModule"><div>{t("dashboard.recurrents.empty")}</div></div>}
            {messages.map(({ _id, channelId, content, days, hour, minute, isActive, embeds, retryCount }) => (
                <div key={_id} className="guildModule">
                    <div className="top">
                        <span className="emoji" aria-hidden="true">🔁</span>
                        <div className="rowActions">
                            <Toggle label={t("dashboard.recurrents.active")} checked={isActive} disabled={busy} onChange={(value) => run(() => guildsAPI.toggleRecurrent(guildId, _id, value))} />
                            <button type="button" className="cancelButton" disabled={busy} onClick={() => run(() => guildsAPI.deleteRecurrent(guildId, _id))}>{t("dashboard.recurrents.delete")}</button>
                        </div>
                    </div>
                    <h5>{String(hour).padStart(2, "0")}:{String(minute).padStart(2, "0")} · #{channels.find(({ id }) => id === channelId)?.name ?? "?"}</h5>
                    <div>{DAYS.filter(day => days.includes(day)).map(dayName).join(", ")}{retryCount ? ` · ⚠️ ${retryCount}/10` : ""}</div>
                    <p className="messagePreview">{content || (embeds?.length ? "Embed" : "")}</p>
                </div>
            ))}
        </div></div>

        <div className="block padding-1 recurrentForm">
            <h5>{t("dashboard.recurrents.new")}</h5>
            <Form.Control as="textarea" rows={3} maxLength={2000} aria-label={t("dashboard.recurrents.content")} placeholder={t("dashboard.recurrents.content")} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} />
            <div className="days">
                {DAYS.map(day => (
                    <button type="button" key={day} aria-pressed={draft.days.includes(day)} className={draft.days.includes(day) ? "saveButton" : "cancelButton"}
                        onClick={() => setDraft({ ...draft, days: draft.days.includes(day) ? draft.days.filter(other => other !== day) : [...draft.days, day] })}>{dayName(day)}</button>
                ))}
            </div>
            <div className="addLine">
                <Picker label={t("dashboard.channel")} placeholder={t("dashboard.channel")} items={textChannels} value={draft.channelId} onChange={(channelId) => setDraft({ ...draft, channelId })} />
                <Form.Control type="time" aria-label={t("dashboard.recurrents.time")} value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} />
            </div>
            <Form.Check type="switch" id="ignoreDuplicates" label={t("dashboard.recurrents.ignoreDuplicates")} checked={draft.ignoreDuplicates} onChange={(event) => setDraft({ ...draft, ignoreDuplicates: event.target.checked })} />
            <p className="hint">{t("dashboard.recurrents.time")}</p>
            <button type="button" className="saveButton" disabled={busy || !draft.channelId || !draft.content.trim() || !draft.days.length || !draft.time} onClick={add}>{t("dashboard.recurrents.add")}</button>
        </div>
    </>)
}
