import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData } from "./bot";
import { Row, Toggle } from "./settings";

export const Commands = ({ guildId }) => {
    const { t, i18n } = useTranslation();
    const { data, setData, state, reload } = useBotData(guildId, "readCommands")
    const { busy, run } = useBot(guildId)
    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const describe = ({ [i18n.language]: exact, en, ...others }) => exact ?? others[Object.keys(others).find(locale => locale.startsWith(i18n.language))] ?? en
    const change = async (name, active) => {
        const result = await run("setCommand", { name, active })
        if (result) setData(result)
    }

    return (<>
        <p className="hint">{t("dashboard.commands.hint")}</p>
        <div className="block"><div className="modules">
            {data.map(({ name, active, type, description }) => (
                <Row key={name} emoji={type === 1 ? "💬" : "🖱️"} title={type === 1 ? `/${name}` : name} actions={<Toggle label={name} checked={active} disabled={busy} onChange={(value) => change(name, value)} />}>
                    {type === 1 ? describe(description) : t("dashboard.commands.context")}
                </Row>
            ))}
        </div></div>
    </>)
}
