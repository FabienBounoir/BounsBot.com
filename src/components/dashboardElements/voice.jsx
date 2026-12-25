import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData } from "./bot";
import { LazyText, MultiPicker, Setting, Toggle } from "./settings";

const RATES = [32, 64, 96, 128, 256, 384]

/** Salons vocaux temporaires : le bot garde ces réglages en mémoire, ils passent donc toujours par lui */
export const Voice = ({ guildId, channels, reloadGuild }) => {
    const { t } = useTranslation();
    const { data, setData, state, reload } = useBotData(guildId, "readHub")
    const { busy, run } = useBot(guildId)
    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const change = async (values) => {
        const result = await run("setHub", values)
        if (result) setData(result)
        return result
    }

    return (<>
        <p className="hint">{t("dashboard.voice.hint")}</p>
        <div className="block"><div className="modules">
            <Setting emoji="➕" name="voice.hubs">
                <MultiPicker label={t("dashboard.voice.hubs.title")} items={channels.filter(({ type }) => [2, 13].includes(type))} values={data.hubs} onChange={(hubs) => change({ hubs })} />
                <button type="button" className="saveButton" disabled={busy} onClick={async () => await change({ create: true }) && reloadGuild()}>{t("dashboard.voice.create")}</button>
            </Setting>
            <Setting emoji="✏️" name="voice.name"><LazyText variables="voice" label={t("dashboard.voice.name.title")} maxLength={100} value={data.name} disabled={busy} onSave={(name) => name && change({ name })} /></Setting>
            <Setting emoji="👥" name="voice.limit" control={<LazyText className="short" type="number" min="0" max="99" label={t("dashboard.voice.limit.title")} value={data.limit} disabled={busy} onSave={(limit) => change({ limit: Math.min(99, Math.max(0, Math.trunc(limit) || 0)) })} />} />
            <Setting emoji="🎚️" name="voice.bitrate" control={<Form.Select aria-label={t("dashboard.voice.bitrate.title")} disabled={busy} value={data.bitrate} onChange={(event) => change({ bitrate: Number(event.target.value) })}>
                {[...new Set([...RATES.filter(rate => rate <= data.maxBitrate), data.bitrate])].sort((a, b) => a - b).map(rate => <option key={rate} value={rate}>{rate} kb/s</option>)}
            </Form.Select>} />
            <Setting emoji="🎛️" name="voice.panel" control={<Toggle label={t("dashboard.voice.panel.title")} checked={data.panel} disabled={busy} onChange={(panel) => change({ panel })} />} />
        </div></div>
    </>)
}
