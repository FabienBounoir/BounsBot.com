import { useState } from "react"
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData } from "./bot";
import { GuildIcon } from "./profile";
import { Setting, Toggle } from "./settings";

export const Privacy = () => {
    const { t } = useTranslation();
    const { data, setData, state, reload } = useBotData("user", "readPrivacy")
    const { busy, run } = useBot("user")
    const [asking, setAsking] = useState(null)
    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const act = async (action, values) => {
        setAsking(null)
        const result = await run(action, values)
        if (result) setData(result)
    }
    const download = async () => {
        const content = await run("exportData", {}, { quiet: true })
        if (!content) return
        const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }))
        Object.assign(document.createElement("a"), { href: url, download: "bounsbot-data.json" }).click()
        setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }
    const confirm = (name, action, values) => <div className="notice danger" role="alert">
        <span>{t(`account.privacy.${name}`)}</span>
        <div className="rowActions"><button type="button" className="cancelButton" onClick={() => setAsking(null)}>{t("dashboard.cancel")}</button><button type="button" className="saveButton dangerButton" disabled={busy} onClick={() => act(action, values)}>{t(`account.privacy.${name}Yes`)}</button></div>
    </div>

    return (<>
        <div className="block"><div className="modules">
            <Setting emoji="📊" name="accountPrivacy.collection" control={<Toggle label={t("dashboard.accountPrivacy.collection.title")} checked={data.collection} disabled={busy} onChange={(on) => on ? act("setPrivacy", { collection: true }) : setAsking("stop")} />} />
            <Setting emoji="📦" name="accountPrivacy.export" control={<div className="rowActions"><button type="button" className="cancelButton" disabled={busy} onClick={download}>{t("account.privacy.download")}</button></div>} />
            <Setting emoji="🗑️" name="accountPrivacy.erase" control={<div className="rowActions"><button type="button" className="saveButton dangerButton" disabled={busy} onClick={() => setAsking("erase")}>{t("account.privacy.eraseButton")}</button></div>} />
        </div></div>
        {asking === "stop" && confirm("stop", "setPrivacy", { collection: false })}
        {asking === "erase" && confirm("erase", "eraseData")}

        <div className="block"><h3>{t("account.privacy.links")}</h3><div className="modules">
            <Setting emoji="📺" name="accountPrivacy.twitch" control={data.twitch ? <div className="rowActions"><b>{data.twitch}</b><button type="button" className="cancelButton" disabled={busy} onClick={() => act("unlinkTwitch")}>{t("account.privacy.unlink")}</button></div> : <span>{t("dashboard.none")}</span>} />
            <Setting emoji="🎮" name="accountPrivacy.gaming" control={data.gaming.length ? <div className="rowActions"><button type="button" className="cancelButton" disabled={busy} onClick={() => act("leaveGaming")}>{t("account.privacy.leave")}</button></div> : <span>{t("dashboard.none")}</span>}>
                {data.gaming.length > 0 && <p className="hint">{data.gaming.join(", ")}</p>}
            </Setting>
        </div></div>

        {data.voices.length > 0 && <div className="block"><h3>{t("account.privacy.voices")}</h3><div className="modules">
            {data.voices.map(({ id, name, icon, channel }) => <div key={id} className="listRow levelRow"><GuildIcon src={icon} name={name} /><div className="listText"><strong>{name}</strong>{channel && <span>{channel}</span>}</div><button type="button" className="cancelButton" disabled={busy} onClick={() => act("forgetVoice", { guild: id })}>{t("account.privacy.forget")}</button></div>)}
        </div></div>}

        <p className="hint"><Link to="/bot/privacy">{t("account.privacy.policy")}</Link></p>
    </>)
}
