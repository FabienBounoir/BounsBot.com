import { useEffect, useRef, useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot } from "./bot";
import { Segments, useMoments } from "./templateParts";

const ICONS = { 2: "🔊", 5: "📣", 13: "🎙️", 15: "🗂️" }
const flat = ({ groups }) => groups.flatMap(({ id, name, access, channels }) => [...(id ? [{ id, name, access, category: true }] : []), ...channels.map(channel => ({ ...channel, group: id }))])
/** Ce qui se voit : un salon déplacé dans une autre catégorie compte aussi */
const print = (item) => JSON.stringify(item)
/** Ce qu'il y a de l'autre côté, et ce qui sépare les deux : ajouté, changé ou supprimé */
const compare = (list, others, missing) => {
    const known = new Map(others.map(item => [item.id, item]))
    return list.map(item => { const other = known.get(item.id); return { ...item, other, mark: !other ? missing : print(other) !== print(item) ? "changed" : "" } })
}

const bold = (text) => text.split(/\*\*(.+?)\*\*/s).map((part, index) => index % 2 ? <strong key={index}>{part}</strong> : part)

const Message = ({ message: { title, content, color, image, buttons, reactions = [] }, bot, avatar }) => (
    <div className="dcMessage">
        <img src={avatar ?? "/logo192.png"} alt="" width="40" height="40" />
        <div>
            <div className="dcAuthor"><strong>{bot}</strong><span>APP</span></div>
            <div className={title || color || image ? "dcCard" : undefined} style={{ borderColor: color || undefined }}>
                {title && <strong>{title}</strong>}
                {content && <p>{bold(content)}</p>}
                {image && <img src={image} alt="" />}
                {buttons.length > 0 && <div className="dcButtons">{buttons.map((label, index) => <span key={index}>{label}</span>)}</div>}
            </div>
            {reactions.length > 0 && <div className="dcReactions">{reactions.map(emoji => <span key={emoji}>{emoji.replace(/^<a?(:\w+:)\d+>$/, "$1")} 1</span>)}</div>}
        </div>
    </div>
)

/** Le serveur comme dans Discord : maintenant ou avec le template, et les messages du salon choisi */
const Server = ({ preview, template }) => {
    const { t } = useTranslation(), { moment } = useMoments()
    const { before, after, messages } = preview, { startAt, steps = [] } = template
    const [side, setSide] = useState("after")
    const [only, setOnly] = useState(false)
    const [chosen, setChosen] = useState(messages[0]?.channelId)

    const channels = { before: compare(flat(before), flat(after), "removed"), after: compare(flat(after), flat(before), "added") }
    const roles = { before: compare(before.roles, after.roles, "removed"), after: compare(after.roles, before.roles, "added") }
    const server = preview[side], other = side === "after" ? before : after, shown = channels[side].filter(({ mark, id }) => !only || mark || messages.some(({ channelId }) => channelId === id))
    const current = shown.find(({ id, category }) => id === chosen && !category) ?? shown.find(({ category, type }) => !category && type === 0) ?? shown.find(({ category }) => !category)
    const sent = side === "after" && current ? messages.filter(({ channelId }) => channelId === current.id) : []
    const count = (list, mark) => list.filter(item => item.mark === mark).length
    const totals = [["added", "after"], ["changed", "after"], ["removed", "before"]].flatMap(([mark, from]) => [["Channels", channels], ["Roles", roles]].map(([kind, list]) => ({ mark, key: `${mark}${kind}`, count: count(list[from], mark) }))).filter(({ count }) => count)
    const named = [["name", server.name !== other.name || server.icon !== other.icon], ["nickname", server.nickname !== other.nickname]].reduce((all, [name, changed]) => ({ ...all, [name]: changed ? "changed" : "" }), {})

    return (<>
        <div className="tplPreviewBar">
            <Segments label={t("dashboard.templates.preview")} value={side} onChange={setSide} items={["before", "after"].map(id => ({ id, name: t(`dashboard.templates.${id}`) }))} />
            <Form.Check type="switch" id="previewOnly" label={t("dashboard.templates.onlyChanges")} checked={only} onChange={() => setOnly(!only)} />
        </div>
        <ul className="tplTotals">
            {totals.map(({ mark, key, count }) => <li key={key} className={mark}>{t(`dashboard.templates.totals.${key}`, { count })}</li>)}
            {messages.length > 0 && <li>{t("dashboard.templates.totals.messages", { count: messages.length })}</li>}
            {!totals.length && !messages.length && <li>{t("dashboard.templates.noChange")}</li>}
        </ul>
        <div className="dcWindow">
            <div className="dcSide">
                {server.banner && <img className="dcBanner" src={server.banner} alt="" />}
                <header className={named.name}>{server.icon ? <img src={server.icon} alt="" width="32" height="32" /> : <span className="dcIcon" aria-hidden="true">{server.name[0]}</span>}<strong>{server.name}</strong></header>
                <ul>{shown.map(({ id, name, type, group, category, access, mark, other }) => {
                    const label = <><i className="dcMark" />{mark && <span className="visually-hidden">{t(`dashboard.templates.marks.${mark}`)} : </span>}{!category && <span className="dcType" aria-hidden="true">{ICONS[type] ?? "#"}</span>}<span className="dcName">{name}</span>{access === "hidden" && <span aria-label={t("dashboard.templates.access.hidden")}>🔒</span>}</>
                    const className = [mark, category && "category", group && "inside", access === "hidden" && "hidden", side === "after" && messages.some(({ channelId }) => channelId === id) && "unread"].filter(Boolean).join(" ")
                    return <li key={id} className={className} title={other && other.name !== name ? `${t(`dashboard.templates.${side === "after" ? "before" : "after"}`)} : ${other.name}` : undefined}>
                        {category ? label : <button type="button" aria-current={id === current?.id || undefined} onClick={() => setChosen(id)}>{label}</button>}
                    </li>
                })}</ul>
            </div>
            <div className="dcMain">
                {current && <header>
                    <strong><span className="dcType" aria-hidden="true">{ICONS[current.type] ?? "#"}</span> {current.name}</strong>
                    {current.topic && <span>{current.topic}</span>}
                </header>}
                {current && <div className="dcFacts">
                    {current.mark && <span className={current.mark}>{t(`dashboard.templates.marks.${current.mark}`)}</span>}
                    {current.other && current.other.name !== current.name && <span>{t(`dashboard.templates.${side === "after" ? "before" : "after"}`)} : {current.other.name}</span>}
                    {current.access !== "open" && <span>{t(`dashboard.templates.access.${current.access}`)}</span>}
                    {current.roles?.length > 0 && <span>{t("dashboard.templates.seenBy")} {current.roles.join(", ")}</span>}
                    {current.slowmode > 0 && <span>{t("dashboard.templates.fields.slowmode")} : {current.slowmode} s</span>}
                    {current.userLimit > 0 && <span>👥 {current.userLimit}</span>}
                </div>}
                <div className="dcMessages">
                    {!sent.length && <p className="dcEmpty">{t(`dashboard.templates.${side === "before" ? "emptyBefore" : "emptyChannel"}`)}</p>}
                    {sent.map((message, index) => {
                        const step = steps[message.step - 1], when = moment(startAt, step), last = sent[index - 1]
                        return <div key={index}>
                            {(!last || last.step !== message.step) && <div className="dcDate"><span>{when}{step?.repeat && `, ${t("dashboard.templates.then")} ${t(`dashboard.templates.repeats.${step.repeat}`).toLowerCase()}`}</span></div>}
                            <Message message={message} bot={after.nickname ?? "Bouns'Bot"} avatar={preview.avatar} />
                        </div>
                    })}
                </div>
            </div>
        </div>
        <h6>{t("dashboard.templates.rolesTitle")}</h6>
        <div className="dcRoles">
            <span className={named.nickname}><i style={{ background: "#5865f2" }} />{server.nickname ?? "Bouns'Bot"}<small>{t("dashboard.templates.theBot")}</small></span>
            {roles[side].filter(({ mark }) => !only || mark).map(({ id, name, color, color2, mark }) => <span key={id} className={mark}><i style={{ background: color2 ? `linear-gradient(90deg, ${color}, ${color2})` : color ?? "#99aab5" }} />{name}</span>)}
        </div>
    </>)
}

/** Demande l'aperçu au bot dès l'affichage. `source` : { id } ou { template }. Rien n'est changé sur le serveur */
export const TemplatePreview = ({ guildId, source, template, onError }) => {
    const { t, i18n } = useTranslation(), { run } = useBot(guildId)
    const [preview, setPreview] = useState(null)
    const [failed, setFailed] = useState(false)
    const alive = useRef(true)
    const load = async () => {
        setFailed(false)
        const result = await run("readPreview", source, { quiet: true, onError: (error) => alive.current && onError?.(error) })
        if (alive.current) result ? setPreview(result) : setFailed(true)
    }
    useEffect(() => { alive.current = true; load(); return () => { alive.current = false } }, [])

    if (!preview) return <LoadingComponent error={failed} errorMessage={t("dashboard.templates.previewFailed")} onRetry={load} />
    const { events, emojis, settings, errors } = preview
    const errorOf = ({ label, code, text }) => `${label} : ${code && i18n.exists(`dashboard.botError.${code}`) ? t(`dashboard.botError.${code}`) : text}`

    return (<div className="tplPreview">
        <p className="hint">{t("dashboard.templates.previewHint")}</p>
        {errors.length > 0 && <div className="offlineBanner" role="status"><div>⚠️ {t("dashboard.templates.previewErrors")}<ul>{errors.map((error, index) => <li key={index}>{errorOf(error)}</li>)}</ul></div></div>}
        <Server preview={preview} template={template} />
        {(events.length > 0 || emojis.length > 0 || settings.length > 0) && <><h6>{t("dashboard.templates.also")}</h6><ul className="tplAlso">
            {events.map(({ name, location }, index) => <li key={index}>📅 <strong>{name}</strong> {location}</li>)}
            {emojis.map(({ name, image }) => <li key={name}><img src={image} alt="" height="20" /> :{name}:</li>)}
            {settings.flatMap((action, index) => Object.entries(action).map(([key, value]) => <li key={index + key}>⚙️ <strong>{t(`dashboard.templates.fields.${key}`)}</strong> {key === "xp" ? `×${value}` : key === "welcomeDesign" ? value + 1 || "⛔️" : key === "rankOverlayOpacity" ? `${Math.round(value * 100)} %` : [value].flat().join(", ")}</li>))}
        </ul></>}
    </div>)
}
