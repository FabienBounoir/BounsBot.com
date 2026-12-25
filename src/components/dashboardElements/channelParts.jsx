import { useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import { useBot } from "./bot";
import { Picker, Row, Setting, usableRoles } from "./settings";
import { VariableField } from "./variables";

const STATS = { MEMBERS: "👥", ONLINE: "🟢", VOICE: "🔊", BOOSTS: "🚀", ROLE: "🏷️", GOAL: "🎯" }
const MAX_STATS = 8, MAX_REACTIONS = 5

/** Emojis tapés à la suite ; un emoji du serveur se donne par son identifiant ou en entier (<:nom:id>) */
const readEmojis = (text) => {
    const custom = [...text.matchAll(/<a?:\w+:(\d+)>|\b(\d{17,20})\b/g)].map(([, tag, id]) => tag ?? id)
    const rest = text.replace(/<a?:\w+:\d+>|\b\d{17,20}\b/g, "")
    const plain = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(rest)].map(({ segment }) => segment)
        .filter(emoji => /^(\p{Emoji_Presentation}|\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3)/u.test(emoji))
    return [...new Set([...custom, ...plain])].slice(0, MAX_REACTIONS)
}

export const Reactions = ({ value = {}, texts, nameOf, onChange }) => {
    const { t } = useTranslation();
    const [draft, setDraft] = useState({ channel: null, emojis: "" })
    const emojis = readEmojis(draft.emojis)
    const show = (emoji) => /^\d+$/.test(emoji) ? <img key={emoji} src={`https://cdn.discordapp.com/emojis/${emoji}.webp?size=32`} alt={emoji} width="18" height="18" /> : emoji

    return (
        <Setting emoji="😀" name="channels.reactions">
            <div className="channelExcludedList">
                {Object.entries(value).filter(([, list]) => list?.length).map(([id, list]) => (
                    <button type="button" key={id} className="channelExcludedElement" onClick={() => onChange(Object.fromEntries(Object.entries(value).filter(([other]) => other !== id)))}>{nameOf(id)} · {list.map(show)}</button>
                ))}
            </div>
            <div className="addLine">
                <Picker label={t("dashboard.channel")} placeholder={t("dashboard.channel")} items={texts} value={draft.channel} onChange={(channel) => setDraft({ ...draft, channel })} />
                <Form.Control aria-label={t("dashboard.channels.emojis")} placeholder={t("dashboard.channels.emojis")} value={draft.emojis} onChange={(event) => setDraft({ ...draft, emojis: event.target.value })} />
                <button type="button" className="cancelButton" disabled={!draft.channel || !emojis.length} onClick={() => { onChange({ ...value, [draft.channel]: emojis }); setDraft({ channel: null, emojis: "" }) }}>{t("dashboard.add")}</button>
            </div>
        </Setting>
    )
}

export const StatChannels = ({ guildId, stats = [], channels, roles, applySaved }) => {
    const { t } = useTranslation();
    const { busy, run } = useBot(guildId)
    const [draft, setDraft] = useState({ type: "MEMBERS", name: "", role: null, parent: null })
    const label = ({ type, role }) => `${t(`dashboard.channels.stats.${type}`)}${role ? ` @${roles.find(({ id }) => id === role)?.name ?? "?"}` : ""}`

    const add = async () => {
        const stat = await run("addStat", draft)
        if (!stat) return
        applySaved(config => ({ statChannels: [...config.statChannels, stat] }))
        setDraft({ ...draft, name: "" })
    }
    const remove = async (channel) => await run("removeStat", { channel }) && applySaved(config => ({ statChannels: config.statChannels.filter(stat => stat.channel !== channel) }))

    return (
        <div className="block"><h3>📊 {t("dashboard.channels.statTitle")}</h3>
            <p className="hint">{t("dashboard.channels.statHint")}</p>
            <div className="modules">
                {stats.map(stat => (
                    <Row key={stat.channel} emoji={STATS[stat.type]} title={channels.find(({ id }) => id === stat.channel)?.name ?? label(stat)}
                        actions={<button type="button" className="cancelButton" disabled={busy} onClick={() => remove(stat.channel)}>{t("dashboard.recurrents.delete")}</button>}>{label(stat)}</Row>
                ))}
                {stats.length < MAX_STATS && <div className="padding-1"><div className="addLine">
                    <Form.Select aria-label={t("dashboard.channels.statTitle")} value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}>
                        {Object.entries(STATS).map(([type, emoji]) => <option key={type} value={type}>{emoji} {t(`dashboard.channels.stats.${type}`)}</option>)}
                    </Form.Select>
                    {draft.type === "ROLE" && <Picker label={t("dashboard.role")} placeholder={t("dashboard.role")} items={usableRoles(roles, guildId)} value={draft.role} onChange={(role) => setDraft({ ...draft, role })} />}
                    <VariableField variables="stat" maxLength={80} aria-label={t("dashboard.channels.statName")} placeholder={t("dashboard.channels.statName")} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                    <Picker label={t("dashboard.channels.statCategory")} placeholder={t("dashboard.channels.statCategory")} items={channels.filter(({ type }) => type === 4)} value={draft.parent} onChange={(parent) => setDraft({ ...draft, parent })} />
                    <button type="button" className="saveButton" disabled={busy || (draft.type === "ROLE" && !draft.role) || (!!draft.name.trim() && !draft.name.includes("{nb}"))} onClick={add}>{t("dashboard.add")}</button>
                </div></div>}
            </div>
        </div>
    )
}
