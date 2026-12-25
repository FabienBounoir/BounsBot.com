import { useState, useEffect } from "react"
import { Form } from 'react-bootstrap/'
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import * as infractionsAPI from "../../utils/API/infractionsAPI.js";
import { Person, useBot, useDate, usePeople } from "./bot";

const PAGE = 50
const TYPES = ["WARN", "TIMEOUT", "MUTE", "TEMPMUTE", "KICK", "TEMPBAN", "BAN", "AUTOMOD"]
const STATUS = { ACTIVE: "🟢", EXPIRED: "⚪", REVOKED: "↩️" }

const formatDuration = (milliseconds) => {
    const minutes = Math.round(milliseconds / 60000)
    return [[Math.floor(minutes / 1440), "d"], [Math.floor(minutes / 60) % 24, "h"], [minutes % 60, "m"]].filter(([value]) => value).map(([value, unit]) => value + unit).join(" ")
}

export const Infractions = ({ guildId }) => {
    const { t, i18n } = useTranslation();
    const date = useDate()
    const { busy, run } = useBot(guildId)
    const [stats, setStats] = useState(null)
    const [moderators, setModerators] = useState([])
    const [everyone, setEveryone] = useState(false)
    const [filters, setFilters] = useState({})
    const [items, setItems] = useState(null)
    const [more, setMore] = useState(false)
    const [failed, setFailed] = useState(false)
    const [confirm, setConfirm] = useState(null)
    const people = usePeople(guildId, (items ?? []).flatMap(({ userId, moderatorId }) => [userId, moderatorId].filter(Boolean)))

    const loadStats = () => {
        infractionsAPI.stats(guildId).then(setStats).catch(error => console.error("Stats error", error))
        infractionsAPI.moderatorStats(guildId).then(setModerators).catch(error => console.error("Moderator stats error", error))
    }
    useEffect(loadStats, [guildId])

    const read = (page) => infractionsAPI.list(guildId, page, PAGE, filters)
    const load = () => {
        let last = true
        setFailed(false)
        read(0).then(found => { if (last) { setItems(found); setMore(found.length === PAGE) } }).catch(error => { console.error("Infractions error", error); if (last) setFailed(true) })
        return () => { last = false }
    }
    useEffect(load, [guildId, filters])

    const loadMore = async () => {
        const found = await read(Math.floor(items.length / PAGE)).catch(() => null)
        if (!found) return setFailed(true)
        // une sanction effacée entre-temps décale les pages : pas deux fois la même
        setItems([...items, ...found.filter(({ _id }) => !items.some(item => item._id === _id))])
        setMore(found.length === PAGE)
    }
    const filter = (key, value) => setFilters(Object.fromEntries(Object.entries({ ...filters, [key]: value }).filter(([, value]) => value)))
    const remove = async (id) => {
        setConfirm(null)
        if (!await run("deleteInfraction", { id })) return
        setItems(items.filter(item => item.id !== id))
        loadStats()
    }

    const tiles = stats && [["totals", stats.total], ["actives", stats.active], ["ban", stats.ban + stats.tempban], ["mute", stats.mute + stats.tempmute + stats.timeout], ["warn", stats.warn]]

    return (<>
        {tiles && <div className="statTiles">{tiles.map(([name, count]) => <div key={name} className="statTile"><span>{t(`infractions.${name}`)}</span><strong>{count.toLocaleString(i18n.language)}</strong></div>)}</div>}

        {moderators.length > 0 && <div className="block"><h3>{t("infractions.moderatorStats")}</h3><div className="modules">
            {(everyone ? moderators : moderators.slice(0, 3)).map(({ _id, moderator, total, ban, tempban, mute, tempmute, timeout, warn }) => (
                <button type="button" key={_id} className="listRow" onClick={() => filter("moderatorId", filters.moderatorId === _id ? null : _id)} aria-pressed={filters.moderatorId === _id}>
                    <Person id={_id} name={moderator?.displayName ?? moderator?.username} avatar={moderator?.avatarURL} tag={moderator?.tag} />
                    <span title={t("infractions.moderatorStats")}><b>{total}</b> · 🔨 {ban + tempban} · 🔇 {mute + tempmute + timeout} · ⚠️ {warn}</span>
                </button>
            ))}
            {moderators.length > 3 && <button type="button" className="listRow center" onClick={() => setEveryone(!everyone)}>{t(everyone ? "infractions.less" : "infractions.more")}</button>}
        </div></div>}

        <div className="block"><h3>{t("infractions.listInfraction")}</h3>
            <div className="addLine filters">
                <Form.Select aria-label={t("infractions.type")} value={filters.type ?? ""} onChange={(event) => filter("type", event.target.value)}>
                    <option value="">{t("infractions.type")}</option>{TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </Form.Select>
                <Form.Select aria-label={t("infractions.status")} value={filters.status ?? ""} onChange={(event) => filter("status", event.target.value)}>
                    <option value="">{t("infractions.status")}</option>{Object.keys(STATUS).map(status => <option key={status} value={status}>{t(`infractions.states.${status}`)}</option>)}
                </Form.Select>
                <Form.Control type="search" aria-label={t("infractions.userId")} placeholder={t("infractions.userId")} defaultValue="" onChange={(event) => {
                    const id = event.target.value.trim()
                    if (!id || /^\d{17,20}$/.test(id)) filter("userId", id)
                }} />
            </div>
            {failed || !items ? <LoadingComponent error={failed} errorMessage={t("dashboard.error.load")} onRetry={load} /> : <div className="modules">
                {!items.length && <div className="guildModule"><div>{t(Object.keys(filters).length ? "infractions.noResult" : "infractions.noInfractions")}</div></div>}
                {items.map(({ _id, id, userId, moderatorId, type, status, reason, duration, createdAt }) => (
                    <div key={_id} className="listRow">
                        <Link to={`/dashboard/${guildId}/members?user=${userId}`}><Person id={userId} {...people[userId]} /></Link>
                        <div className="listText">
                            <strong><span title={t(`infractions.states.${status}`)}>{STATUS[status]}</span> {type}{duration > 0 && ` · ${formatDuration(duration)}`}</strong>
                            <span>{reason || "—"}</span>
                            <small>{date(createdAt)} · {type === "AUTOMOD" ? "AutoMod" : people[moderatorId]?.name ?? moderatorId}</small>
                        </div>
                        {confirm === id
                            ? <div className="rowActions"><button type="button" className="saveButton dangerButton" onClick={() => remove(id)}>{t("infractions.confirm")}</button><button type="button" className="cancelButton" onClick={() => setConfirm(null)}>{t("dashboard.cancel")}</button></div>
                            : <button type="button" className="cancelButton" disabled={busy} onClick={() => setConfirm(id)}>{t("infractions.remove")}</button>}
                    </div>
                ))}
                {more && <button type="button" className="listRow center" onClick={loadMore}>{t("infractions.more")}</button>}
            </div>}
        </div>
    </>)
}
