import { Link } from "react-router-dom";
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData } from "./bot";
import { Picker, Setting, TEXT, Toggle } from "./settings";

const isSet = (id) => !!id && id !== "0"
/** Un module par carte : emoji, page, clé du nom, allumé ? */
const MODULES = [
    ["👋", "welcome", "welcome", ({ welcome, welcomeRole }) => welcome?.guild?.active || welcome?.DM?.active || welcomeRole?.active],
    ["🔐", "verification", "verification", ({ verification }) => verification?.message],
    ["⭐", "levels", "level", ({ xpConfig }) => !xpConfig?.disabled],
    ["🎫", "tickets", "tickets", ({ tickets }) => tickets?.roles?.length],
    ["📜", "logs", "logs", ({ logs }) => Object.values(logs ?? {}).some(value => typeof value === "string" && isSet(value))],
    ["🔨", "moderation", "autoSanctions", ({ autoInfractions }) => autoInfractions?.length],
    ["✏️", "rename", "rename", ({ rename }) => rename],
    ["🎂", "community", "birthdays", ({ birthday }) => birthday?.channel],
    ["💡", "community", "suggestions", ({ suggestions }) => suggestions?.channel],
    ["🎮", "community", "gaming", ({ gaming }) => gaming?.channel],
    ["🌟", "channels", "starboard", ({ starChannel }) => isSet(starChannel)],
    ["🔢", "channels", "counter", ({ counterChannel }) => isSet(counterChannel)],
    ["🎧", "channels", "musicChannel", ({ musicChannel }) => musicChannel?.channel],
]
const COUNTS = [["👥", "members", "members"], ["🚀", "boosts", "community"], ["🎫", "tickets", "tickets"], ["🔨", "sanctions", "infractions"], ["🔁", "recurrents", "recurrents"], ["🎉", "giveaways", "activities"], ["📊", "polls", "activities"], ["💡", "suggestions", "activities"]]

const TOGGLES = {
    textual: [["👋", "heyreaction", "reaction"], ["🏷️", "rename", "rename"], ["🤫", "sheesh", "sheesh"], ["🗣️", "phoneticPun", "phonetic-pun"]],
    multimedia: [["📻", "radio", "radio"], ["🎵", "musique", "music"], ["🗳️", "voteSkip", "voteSkip"], ["📌", "singlePlayer", "singlePlayer"], ["💿", "playlist", "playlist"]],
    activity: [["🎲", "game", "game"], ["🎈", "fun", "fun"]],
}

const Overview = ({ guildId, configuration }) => {
    const { t, i18n } = useTranslation();
    const { data, state, reload } = useBotData(guildId, "overview")
    const { busy, run } = useBot(guildId)
    const to = (page) => `/dashboard/${guildId}/${page}`
    const locked = data && (data.locked.server || data.locked.channels.length > 0)

    return (<>
        {data && <div className="statTiles">
            {COUNTS.map(([emoji, name, page]) => (
                <Link key={name} to={to(page)} className="statTile">
                    <span><i aria-hidden="true">{emoji}</i> {t(`dashboard.overview.counts.${name}`)}</span>
                    <strong>{data.counts[name].toLocaleString(i18n.language)}</strong>
                </Link>
            ))}
        </div>}
        {state === "ERROR" && <p className="hint">⚠️ {t("dashboard.overview.unavailable")} <button type="button" className="linkButton" onClick={reload}>{t("dashboard.error.retry")}</button></p>}

        {locked && <div className="notice danger" role="status">
            <span>🔒 {t(data.locked.server ? "dashboard.overview.lockedServer" : "dashboard.overview.lockedChannels", { count: data.locked.channels.length })}</span>
            {data.locked.server && <button type="button" className="saveButton" disabled={busy} onClick={async () => await run("unlock") && reload()}>{t("dashboard.overview.unlock")}</button>}
        </div>}

        {data && <div className="block"><h3>{t("dashboard.overview.problems")}</h3><div className="modules">
            {!data.problems.length && <div className="guildModule"><div className="top"><span className="emoji" aria-hidden="true">✅</span></div><h5>{t("dashboard.overview.noProblem")}</h5></div>}
            {data.problems.map(({ code, page, setting, name }, index) => (
                <div key={index} className="guildModule">
                    <div className="top"><span className="emoji" aria-hidden="true">⚠️</span><Link className="cancelButton rowActions" to={to(page)}>{t("dashboard.overview.fix")}</Link></div>
                    <h5>{t(`dashboard.problems.${code}`, { name: code === "MISSING_PERMISSION" ? t(`dashboard.permissions.${name}`) : name })}</h5>
                    <div>{setting ? t(`dashboard.settingNames.${setting.replaceAll(".", "_")}`, { defaultValue: t(`dashboard.pages.${page}`) }) : t(`dashboard.pages.${page}`)}</div>
                </div>
            ))}
        </div></div>}

        <div className="block"><h3>{t("dashboard.overview.modules")}</h3><div className="moduleCards">
            {MODULES.map(([emoji, page, name, isActive]) => {
                const active = !!isActive(configuration)
                return <Link key={name} to={to(page)} className={"moduleCard" + (active ? " active" : "")}><span aria-hidden="true">{emoji}</span><strong>{t(`dashboard.modules.${name}`)}</strong><small>{t(active ? "dashboard.on" : "dashboard.off")}</small></Link>
            })}
        </div></div>
    </>)
}

export const Dashboard = ({ guildId, configuration, setConfiguration, channels, loading }) => {
    const { t } = useTranslation();
    if (loading !== "LOADED") return <LoadingComponent />

    const change = (values) => setConfiguration({ ...configuration, ...values })
    const toggle = ([emoji, key, name]) => <Setting key={key} emoji={emoji} name={`general.${name}`} control={<Toggle label={t(`dashboard.general.${name}.title`)} checked={configuration[key]} onChange={(value) => change({ [key]: value })} />} />

    return (<>
        <Overview guildId={guildId} configuration={configuration} />

        <div className="block"><h3>{t("dashboard.menu.utility")}</h3><div className="modules">
            {toggle(["🎚️", "bitrateUpdate", "bitrate"])}
            {toggle(["🏆", "sendAchievement", "achievement"])}
            {toggle(["⌨️", "oldCommand", "prefix-command"])}
            {configuration.oldCommand && <Setting emoji="❗" name="general.prefix" control={<Form.Control className="short" maxLength={5} aria-label={t("dashboard.general.prefix.title")} value={configuration.prefix ?? ""} placeholder="-" onChange={(event) => change({ prefix: event.target.value.trim() || null })} />} />}
            <Setting emoji="🔊" name="general.volume" control={<Form.Control className="short" type="number" min="1" max="100" aria-label={t("dashboard.general.volume.title")} value={configuration.volumeLevel}
                onChange={(event) => change({ volumeLevel: Math.min(100, Math.max(1, Math.trunc(event.target.value) || 1)) })} />} />
        </div></div>

        {Object.entries(TOGGLES).map(([category, items]) => <div key={category} className="block"><h3>{t(`dashboard.global.category.${category}`)}</h3><div className="modules">{items.map(toggle)}</div></div>)}

        {isSet(configuration.idChannelTwitchTchat) && <div className="block"><h3>Twitch</h3><div className="modules">
            <Setting emoji="💬" name="general.twitchTarget" control={<Picker label={t("dashboard.general.twitchTarget.title")} items={channels.filter(({ type }) => TEXT.includes(type))} value={configuration.idChannelTwitchTchat} onChange={(id) => change({ idChannelTwitchTchat: id ?? "0" })} />} />
            <Setting emoji="📺" name="general.twitchSource" control={<Form.Control aria-label={t("dashboard.general.twitchSource.title")} value={configuration.chaineTwitch ?? ""} onChange={(event) => change({ chaineTwitch: event.target.value.toLowerCase().trim() })} />} />
        </div></div>}
    </>)
}
