import { useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData, useDate, useLocale } from "./bot";
import { Row } from "./settings";

const HOUR = 3_600_000
/** Valeur d'un champ date et heure, dans l'heure de la personne */
const toField = (time) => new Date(time - new Date(time).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

export const Reminders = () => {
    const { t, i18n } = useTranslation();
    const date = useDate(), locale = useLocale()
    const { data, setData, state, reload } = useBotData("user", "readReminders")
    const { busy, run } = useBot("user")
    const [form, setForm] = useState({ message: "", time: "" })
    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const act = async (action, values) => {
        const result = await run(action, values)
        if (result) setData(result)
        return result
    }
    const time = new Date(form.time).getTime()
    const unit = (value, name) => new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(value, name)

    return (<>
        <p className="hint">{t("account.reminders.hint")}</p>
        <form className="block padding-1 stack" onSubmit={async (event) => {
            event.preventDefault()
            if (await act("addReminder", { message: form.message, time, locale })) setForm({ message: "", time: "" })
        }}>
            <h5>{t("account.reminders.new")}</h5>
            <Form.Control as="textarea" rows={2} maxLength={1500} required aria-label={t("account.reminders.message")} placeholder={t("account.reminders.message")} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} />
            <div className="rowActions">
                {[[1, unit(1, "hour")], [3, unit(3, "hour")], [24, unit(1, "day")], [168, unit(1, "week")]].map(([hours, label]) => <button type="button" key={hours} className="cancelButton" onClick={() => setForm({ ...form, time: toField(Date.now() + hours * HOUR) })}>{label}</button>)}
            </div>
            <div className="addLine">
                <Form.Control type="datetime-local" required aria-label={t("account.reminders.when")} min={toField(Date.now())} value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} />
                <button className="saveButton" disabled={busy || !form.message.trim() || !(time > Date.now()) || data.list.length >= data.max}>{t("dashboard.add")}</button>
            </div>
        </form>

        <div className="block"><h3>{t("account.reminders.list")} ({data.list.length} / {data.max})</h3><div className="modules">
            {!data.list.length && <div className="guildModule"><div>{t("account.reminders.empty")}</div></div>}
            {data.list.map(({ id, message, time, remindMe }) => (
                <Row key={id} emoji={remindMe === "DM" ? "📨" : "📰"} title={date(time)} actions={<button type="button" className="cancelButton" disabled={busy} onClick={() => act("deleteReminder", { id })}>{t("dashboard.recurrents.delete")}</button>}>
                    <p className="messagePreview">{message}</p>
                </Row>
            ))}
        </div></div>
    </>)
}
