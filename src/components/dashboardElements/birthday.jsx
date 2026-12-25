import { useEffect, useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData } from "./bot";
import { GuildIcon } from "./profile";
import { Toggle } from "./settings";

export const Birthday = () => {
    const { t, i18n } = useTranslation();
    const { data, setData, state, reload } = useBotData("user", "readBirthday")
    const { busy, run } = useBot("user")
    const [form, setForm] = useState(null)
    // une première date : tous les serveurs qui fêtent les anniversaires sont proposés cochés
    useEffect(() => { if (data) setForm({ day: data.day ?? "", month: data.month ?? "", guilds: data.guilds.filter(({ active }) => active || !data.month).map(({ id }) => id) }) }, [data])
    if (!data || !form) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const act = async (action, values) => {
        const result = await run(action, values)
        if (result) setData(result)
    }
    const days = form.month ? new Date(2000, form.month, 0).getDate() : 31
    const toggle = (id, on) => setForm({ ...form, guilds: on ? [...form.guilds, id] : form.guilds.filter(other => other !== id) })

    return (<>
        <p className="hint">{t("account.birthday.hint")}</p>
        <div className="block padding-1 stack">
            <h5>🎂 {t("account.birthday.date")}</h5>
            <div className="addLine">
                <Form.Select aria-label={t("account.birthday.day")} value={form.day} onChange={(event) => setForm({ ...form, day: Number(event.target.value) || "" })}>
                    <option value="">{t("account.birthday.day")}</option>{Array.from({ length: days }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </Form.Select>
                <Form.Select aria-label={t("account.birthday.month")} value={form.month} onChange={(event) => {
                    const month = Number(event.target.value) || ""
                    setForm({ ...form, month, day: month && form.day > new Date(2000, month, 0).getDate() ? "" : form.day })
                }}>
                    <option value="">{t("account.birthday.month")}</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2000, i, 1).toLocaleDateString(i18n.language, { month: "long" })}</option>)}
                </Form.Select>
            </div>
        </div>

        <div className="block"><h3>{t("account.birthday.servers")}</h3><div className="modules">
            {!data.guilds.length && <div className="guildModule"><div>{t("account.birthday.noServer")}</div></div>}
            {data.guilds.map(({ id, name, icon }) => <div key={id} className="listRow levelRow"><GuildIcon src={icon} name={name} /><div className="listText"><strong>{name}</strong></div><Toggle label={name} checked={form.guilds.includes(id)} onChange={(on) => toggle(id, on)} /></div>)}
        </div></div>

        <div className="rowActions formActions">
            {data.month && <button type="button" className="cancelButton" disabled={busy} onClick={() => act("removeBirthday")}>{t("account.birthday.remove")}</button>}
            <button type="button" className="saveButton" disabled={busy || !form.day || !form.month} onClick={() => act("setBirthday", form)}>{t("dashboard.save")}</button>
        </div>
    </>)
}
