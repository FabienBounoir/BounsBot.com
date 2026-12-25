import { useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot } from "./bot";
import { Picker, Setting, TEXT, Toggle, usableRoles } from "./settings";
import { VariableField } from "./variables";

export const Community = ({ guildId, configuration, setConfiguration, applySaved, channels, roles, loading }) => {
    const { t } = useTranslation();
    const { busy, run } = useBot(guildId)
    const [gameRole, setGameRole] = useState({ game: "", roleId: null })
    if (loading !== "LOADED") return <LoadingComponent />

    const { birthday, suggestions, gaming, boostChannel, tagRole } = configuration
    const texts = channels.filter(({ type }) => TEXT.includes(type)), plain = channels.filter(({ type }) => type === 0), given = usableRoles(roles, guildId)
    const change = (key, values) => setConfiguration({ ...configuration, [key]: { ...configuration[key], ...values } })
    const nameOf = (id) => roles.find(role => role.id === id)?.name ?? id
    const same = (a, b) => a.roleId === b.roleId && a.game.toLowerCase() === b.game.toLowerCase()

    return (<>
        <div className="block"><h3>🎂 {t("dashboard.modules.birthdays")}</h3><div className="modules">
            <Setting emoji="📺" name="community.birthdayChannel" control={<Picker label={t("dashboard.community.birthdayChannel.title")} items={texts} value={birthday.channel} onChange={(channel) => change("birthday", { channel })} />} />
            <Setting emoji="🎭" name="community.birthdayRole" control={<Picker label={t("dashboard.community.birthdayRole.title")} items={given} value={birthday.role} onChange={(role) => change("birthday", { role })} />} />
            <Setting emoji="💬" name="community.birthdayMessage">
                <VariableField variables="birthday" as="textarea" rows={2} maxLength={1000} aria-label={t("dashboard.community.birthdayMessage.title")} value={birthday.message ?? ""} onChange={(event) => change("birthday", { message: event.target.value || null })} />
            </Setting>
        </div></div>

        <div className="block"><h3>💡 {t("dashboard.modules.suggestions")}</h3><div className="modules">
            <Setting emoji="📺" name="community.suggestionChannel" control={<Picker label={t("dashboard.community.suggestionChannel.title")} items={texts} value={suggestions.channel} onChange={(channel) => change("suggestions", { channel })} />} />
            <Setting emoji="🧵" name="community.suggestionThread" control={<Toggle label={t("dashboard.community.suggestionThread.title")} checked={suggestions.thread} onChange={(thread) => change("suggestions", { thread })} />} />
        </div></div>

        <div className="block"><h3>🎮 {t("dashboard.modules.gaming")}</h3><div className="modules">
            <Setting emoji="📺" name="community.gamingChannel" control={<Picker label={t("dashboard.community.gamingChannel.title")} items={plain} value={gaming.channel}
                onChange={async (channel) => !busy && await run("setPanel", { panel: "gaming", channel }) && applySaved(config => ({ gaming: { ...config.gaming, channel } }))} />} />
            <Setting emoji="🎭" name="community.gamingRoles">
                <div className="channelExcludedList">
                    {gaming.roles.map(role => <button type="button" key={role.roleId + role.game} className="channelExcludedElement" onClick={() => change("gaming", { roles: gaming.roles.filter(other => !same(other, role)) })}>{role.game || t("dashboard.community.anyGame")} ➜ {nameOf(role.roleId)}</button>)}
                </div>
                {gaming.roles.length < 25 && <div className="addLine">
                    <Form.Control maxLength={100} aria-label={t("dashboard.community.game")} placeholder={t("dashboard.community.game")} value={gameRole.game} onChange={(event) => setGameRole({ ...gameRole, game: event.target.value })} />
                    <Picker label={t("dashboard.role")} placeholder={t("dashboard.role")} items={given} value={gameRole.roleId} onChange={(roleId) => setGameRole({ ...gameRole, roleId })} />
                    <button type="button" className="cancelButton" disabled={!gameRole.roleId} onClick={() => {
                        const added = { ...gameRole, game: gameRole.game.trim() }
                        change("gaming", { roles: [...gaming.roles.filter(other => !same(other, added)), added] })
                        setGameRole({ game: "", roleId: null })
                    }}>{t("dashboard.add")}</button>
                </div>}
            </Setting>
        </div></div>

        <div className="block"><h3>✨ {t("dashboard.community.rewards")}</h3><div className="modules">
            <Setting emoji="🚀" name="community.boostChannel" control={<Picker label={t("dashboard.community.boostChannel.title")} items={plain} value={boostChannel}
                onChange={async (channel) => !busy && await run("setPanel", { panel: "boost", channel }) && applySaved(() => ({ boostChannel: channel }))} />} />
            <Setting emoji="🔖" name="community.tagRole" control={<Picker label={t("dashboard.community.tagRole.title")} items={given} value={tagRole}
                onChange={async (role) => !busy && await run("setTagRole", { role }) && applySaved(() => ({ tagRole: role }))} />} />
        </div></div>
    </>)
}
