import { useEffect, useState } from "react"
import { Form } from 'react-bootstrap/'
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import * as guildsAPI from "../../utils/API/guildsAPI";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { Person, errorText, useBot, useDate } from "./bot";

const TYPES = { warn: "⚠️", timeout: "🔇", kick: "👢", ban: "🔨" }
const TIMEOUTS = [60, 300, 600, 3600, 86400, 604800]
const CLEAN = [0, 3600, 86400, 604800]

const useDuration = () => {
    const { t, i18n } = useTranslation();
    return (seconds) => {
        if (!seconds) return t("dashboard.none")
        const [unit, size] = seconds >= 86400 ? ["day", 86400] : seconds >= 3600 ? ["hour", 3600] : ["minute", 60]
        return new Intl.NumberFormat(i18n.language, { style: "unit", unit, unitDisplay: "long" }).format(seconds / size)
    }
}

const Sanction = ({ member, busy, onApply }) => {
    const { t } = useTranslation();
    const duration = useDuration()
    const [form, setForm] = useState({ type: null, reason: "", seconds: 3600 })
    const choose = (type) => setForm({ ...form, type: form.type === type ? null : type, seconds: type === "ban" ? 0 : 3600 })

    return (<>
        <h5>{t("dashboard.members.sanction")}</h5>
        <div className="rowActions">
            {Object.entries(TYPES).map(([type, emoji]) => (
                <button type="button" key={type} aria-pressed={form.type === type} className={form.type === type ? "saveButton" : "cancelButton"} disabled={busy || !member.may[type]} onClick={() => choose(type)}>{emoji} {t(`dashboard.members.types.${type}`)}</button>
            ))}
        </div>
        {!Object.values(member.may).some(Boolean) && <p className="hint">{t("dashboard.members.cantSanction")}</p>}
        {form.type && <div className="addLine">
            <Form.Control maxLength={500} aria-label={t("dashboard.members.reason")} placeholder={t("dashboard.members.reason")} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
            {["timeout", "ban"].includes(form.type) && <Form.Select aria-label={t(`dashboard.members.${form.type === "ban" ? "clean" : "duration"}`)} value={form.seconds} onChange={(event) => setForm({ ...form, seconds: Number(event.target.value) })}>
                {(form.type === "ban" ? CLEAN : TIMEOUTS).map(seconds => <option key={seconds} value={seconds}>{t(`dashboard.members.${form.type === "ban" ? "clean" : "duration"}`)} : {duration(seconds)}</option>)}
            </Form.Select>}
            <button type="button" className="saveButton dangerButton" disabled={busy || (form.type === "warn" && !form.reason.trim())}
                onClick={async () => await onApply("sanctionMember", form) && setForm({ ...form, type: null, reason: "" })}>{t(`dashboard.members.types.${form.type}`)} {member.name}</button>
        </div>}
    </>)
}

const Member = ({ guildId, id, onClose }) => {
    const { t, i18n } = useTranslation();
    const date = useDate()
    const { busy, run } = useBot(guildId)
    const [member, setMember] = useState(null)
    const [error, setError] = useState(null)
    const [amount, setAmount] = useState("")

    const load = () => guildsAPI.bot(guildId, "readMember", { id }).then(setMember).catch(setError)
    useEffect(() => { setMember(null); setError(null); load() }, [guildId, id])

    const act = async (action, data) => {
        const done = await run(action, { id, ...data })
        if (done) await load()
        return done
    }
    const changeXp = async (sign) => await act("changeXp", { amount: sign * Math.trunc(amount) }) && setAmount("")
    const back = <button type="button" className="linkButton" onClick={onClose}>← {t("dashboard.members.back")}</button>
    if (!member) return <>{back}<LoadingComponent error={!!error} errorMessage={error && errorText(t, i18n, error)} onRetry={() => { setError(null); load() }} /></>

    return (<>
        {back}
        <div className="block padding-1 stack">
            <Person {...member}>{member.tag} · {member.id}</Person>
            <div className="facts">
                <span>📅 {t("dashboard.members.created")} <b>{date(member.createdAt)}</b></span>
                <span>🚪 {member.joinedAt ? <>{t("dashboard.members.joined")} <b>{date(member.joinedAt)}</b></> : t("dashboard.members.left")}</span>
                {member.timeoutUntil && <span>🔇 {t("dashboard.members.timeoutUntil")} <b>{date(member.timeoutUntil)}</b></span>}
                {member.notes > 0 && <span>🗒️ {t("dashboard.members.notes", { count: member.notes })}</span>}
            </div>
            {member.roles.length > 0 && <div className="chips">{member.roles.map(({ id, name, color }) => <span key={id} className="chip"><i style={{ background: color === "#000000" ? "var(--dc-muted)" : color }} />{name}</span>)}</div>}
        </div>

        {member.joinedAt && !member.bot && <div className="block padding-1 stack">
            <h5>⭐ {t("dashboard.members.level", { level: member.level })} · {member.xp.toLocaleString(i18n.language)} XP · {t("dashboard.members.messages", { count: member.messages })}</h5>
            <div className="addLine">
                <Form.Control type="number" min="1" aria-label={t("dashboard.members.amount")} placeholder={t("dashboard.members.amount")} value={amount} onChange={(event) => setAmount(event.target.value)} />
                <button type="button" className="cancelButton" disabled={busy || !(amount >= 1)} onClick={() => changeXp(1)}>📈 {t("dashboard.members.addXp")}</button>
                <button type="button" className="cancelButton" disabled={busy || !(amount >= 1)} onClick={() => changeXp(-1)}>📉 {t("dashboard.members.removeXp")}</button>
            </div>
        </div>}

        <div className="block padding-1 stack"><Sanction key={id} member={member} busy={busy} onApply={act} /></div>

        <div className="block"><h3>{t("dashboard.menu.infractions")} ({member.infractions.length})</h3><div className="modules">
            {!member.infractions.length && <div className="guildModule"><div>{t("dashboard.members.noInfraction")}</div></div>}
            {member.infractions.map(({ id, type, reason, status, createdAt }) => (
                <div key={id} className="listRow"><div className="listText"><strong>{type} · {t(`infractions.states.${status}`)}</strong><span>{reason || "—"}</span></div><time>{date(createdAt)}</time></div>
            ))}
        </div></div>
    </>)
}

export const Members = ({ guildId }) => {
    const { t, i18n } = useTranslation();
    const [params, setParams] = useSearchParams()
    const [query, setQuery] = useState("")
    const [members, setMembers] = useState(null)
    const [failed, setFailed] = useState(0)
    const [attempt, setAttempt] = useState(0)
    const user = params.get("user")

    useEffect(() => {
        if (user) return
        let last = true
        const timer = setTimeout(() => {
            setFailed(false)
            guildsAPI.bot(guildId, "searchMembers", { query }).then(found => last && setMembers(found)).catch(error => { console.error("Search members error", error); if (last) setFailed(true) })
        }, query ? 400 : 0)
        return () => { last = false; clearTimeout(timer) }
    }, [guildId, query, user, attempt])

    if (user) return <Member guildId={guildId} id={user} onClose={() => setParams({})} />

    return (<>
        <Form.Control type="search" maxLength={100} aria-label={t("dashboard.members.search")} placeholder={t("dashboard.members.search")} value={query} onChange={(event) => setQuery(event.target.value)} />
        {failed || !members ? <LoadingComponent error={failed} errorMessage={t("dashboard.error.bot")} onRetry={() => setAttempt(attempt + 1)} /> :
            <div className="block"><h3>{t(query ? "dashboard.members.results" : "dashboard.members.top")}</h3><div className="modules">
                {!members.length && <div className="guildModule"><div>{t("dashboard.members.none")}</div></div>}
                {members.map(member => (
                    <button type="button" key={member.id} className="listRow" onClick={() => setParams({ user: member.id })}>
                        <Person {...member} />
                        <span>{member.bot ? "BOT" : <>{t("dashboard.members.level", { level: member.level })} · {member.xp.toLocaleString(i18n.language)} XP</>}</span>
                    </button>
                ))}
            </div></div>}
    </>)
}
