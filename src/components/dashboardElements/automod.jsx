import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData } from "./bot";
import { Picker, Setting, TEXT, Toggle } from "./settings";

const DURATIONS = [0, 60, 300, 600, 3600, 86400, 604800]

/** Règles de l'AutoMod de Discord : appliquées tout de suite, sans Enregistrer */
export const AutoMod = ({ guildId, channels }) => {
    const { t, i18n } = useTranslation();
    const { data, setData, state, reload } = useBotData(guildId, "readAutomod")
    const { busy, run } = useBot(guildId)
    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const texts = channels.filter(({ type }) => TEXT.includes(type))
    const change = async ({ key, enabled, alert, seconds }, values) => {
        const result = await run("setAutomod", { key, enabled, alert, seconds, ...values })
        if (result) setData(result)
    }
    const duration = (seconds) => {
        if (!seconds) return t("dashboard.none")
        const [unit, size] = seconds >= 86400 ? ["day", 86400] : seconds >= 3600 ? ["hour", 3600] : ["minute", 60]
        return new Intl.NumberFormat(i18n.language, { style: "unit", unit, unitDisplay: "long" }).format(Math.round(seconds / size))
    }

    return (<>
        <p className="hint">{t("dashboard.automod.hint")}</p>
        <div className="block"><div className="modules">
            {data.templates.map(rule => (
                <Setting key={rule.key} emoji={rule.emoji} name={`automod.rules.${rule.key}`} control={<Toggle label={t(`dashboard.automod.rules.${rule.key}.title`)} checked={rule.enabled} disabled={busy} onChange={(enabled) => change(rule, { enabled })} />}>
                    {rule.enabled && <div className="addLine">
                        <label>{t("dashboard.automod.alert")}<Picker items={texts} value={rule.alert} onChange={(alert) => change(rule, { alert })} /></label>
                        {rule.canTimeout && <label>{t("dashboard.automod.timeout")}
                            <Form.Select value={rule.seconds} disabled={busy} onChange={(event) => change(rule, { seconds: Number(event.target.value) })}>
                                {[...new Set([...DURATIONS, rule.seconds])].sort((a, b) => a - b).map(seconds => <option key={seconds} value={seconds}>{duration(seconds)}</option>)}
                            </Form.Select></label>}
                    </div>}
                </Setting>
            ))}
        </div></div>
        {data.others.length > 0 && <p className="hint">{t("dashboard.automod.others")} {data.others.map(({ name, enabled }) => `${enabled ? "🟢" : "⚫"} ${name}`).join(" · ")}</p>}
    </>)
}
