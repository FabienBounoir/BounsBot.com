import { useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot } from "./bot";
import { Picker, Setting, TEXT, usableRoles } from "./settings";
import { VariableField } from "./variables";

export const Verification = ({ guildId, configuration, setConfiguration, applySaved, dirty, channels, roles, loading }) => {
    const { t } = useTranslation();
    const { busy, run } = useBot(guildId)
    const [target, setTarget] = useState(null)
    if (loading !== "LOADED") return <LoadingComponent />

    const settings = configuration.verification, texts = channels.filter(({ type }) => TEXT.includes(type))
    const change = (values) => setConfiguration({ ...configuration, verification: { ...settings, ...values } })
    const channel = target ?? settings.channel
    const publish = async (id) => await run("setPanel", { panel: "verification", channel: id })
        && applySaved(config => ({ verification: { ...config.verification, ...(id && { channel: id }), message: id ? "sent" : null } }))
    const text = (key, { as: Field = Form.Control, ...props }) => <Field aria-label={t(`dashboard.verification.${key}.title`)} value={settings[key] ?? ""} onChange={(event) => change({ [key]: event.target.value || null })} {...props} />

    return (<>
        <p className="hint">{t("dashboard.verification.hint")}</p>
        <div className="block"><div className="modules">
            <Setting emoji="🏷️" name="verification.role" control={<Picker label={t("dashboard.verification.role.title")} items={usableRoles(roles, guildId)} value={settings.role} onChange={(role) => change({ role })} />} />
            <Setting emoji="🕒" name="verification.minAge" control={<Form.Control className="short" type="number" min="0" max="365" aria-label={t("dashboard.verification.minAge.title")} value={settings.minAge}
                onChange={(event) => change({ minAge: Math.min(365, Math.max(0, Math.trunc(event.target.value) || 0)) })} />} />
            <Setting emoji="❓" name="verification.question">{text("question", { maxLength: 300 })}</Setting>
            {settings.question && <Setting emoji="✅" name="verification.answers">
                {/* découpé en quittant le champ : la virgule qu'on vient de taper ne doit pas disparaître */}
                <Form.Control key={settings.answers.join()} aria-label={t("dashboard.verification.answers.title")} maxLength={500} defaultValue={settings.answers.join(", ")}
                    onBlur={(event) => change({ answers: event.target.value.split(",").map(answer => answer.trim()).filter(Boolean) })} />
                {!settings.answers.length && <p className="hint">⚠️ {t("dashboard.verification.needAnswer")}</p>}
            </Setting>}
        </div></div>

        <div className="block"><h3>{t("dashboard.verification.message")}</h3><div className="modules">
            <Setting emoji="🔤" name="verification.title">{text("title", { as: VariableField, variables: "verification", maxLength: 200 })}</Setting>
            <Setting emoji="💬" name="verification.text">{<VariableField variables="verification" as="textarea" rows={4} maxLength={2000} aria-label={t("dashboard.verification.text.title")} value={settings.text ?? ""} onChange={(event) => change({ text: event.target.value || null })} />}</Setting>
            <Setting emoji={settings.message ? "🟢" : "⚫"} name="verification.publish">
                <div className="addLine">
                    <Picker label={t("dashboard.channel")} placeholder={t("dashboard.channel")} items={texts} value={channel} onChange={setTarget} />
                    <button type="button" className="saveButton" disabled={busy || dirty || !channel || !settings.role} onClick={() => publish(channel)}>{t(settings.message ? "dashboard.verification.resend" : "dashboard.verification.send")}</button>
                    {settings.message && <button type="button" className="cancelButton" disabled={busy} onClick={() => publish(null)}>{t("dashboard.disable")}</button>}
                </div>
                {dirty && <p className="hint">{t("dashboard.saveFirst")}</p>}
            </Setting>
        </div></div>
    </>)
}
