import { useEffect, useRef, useState } from "react"
import { Form } from 'react-bootstrap/'
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import * as guildsAPI from "../../utils/API/guildsAPI";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData, useDate, useLocale } from "./bot";
import { Toggle } from "./settings";
import { Editor, targets } from "./templateEditor";
import { Segments, afterOf, splitName, stepDate, tintOf, useMoments } from "./templateParts";
import { TemplatePreview } from "./templatePreview";
import "./_templates.css";

const isEmpty = ({ actions, steps = [] }) => !actions.length && !steps.length
const YEAR = 365 * 86_400_000
/** Le bot répond tout de suite et travaille ensuite */
const WORKS = ["start", "stop", "clean", "test"]
/** Tous les passages d'un template avant `until` */
const passages = ({ startAt, endAt, repeat }, until) => {
    const list = [], start = new Date(startAt), end = new Date(endAt ?? startAt), move = (date) => repeat === "WEEK" ? date.setDate(date.getDate() + 7) : date.setMonth(date.getMonth() + (repeat === "YEAR" ? 12 : 1))
    do { list.push([+start, +end]); move(start); move(end) } while (repeat && start < until)
    return list.filter(([start]) => start < until)
}

/** Les douze mois à venir : ce qui est prévu, et ce qui se chevauche */
const Calendar = ({ templates, onOpen }) => {
    const { t, i18n } = useTranslation(), { short } = useMoments(), now = new Date()
    const months = Array.from({ length: 12 }, (_, index) => new Date(now.getFullYear(), now.getMonth() + index, 1)), from = +months[0], until = +new Date(now.getFullYear() + 1, now.getMonth(), 1)
    const place = (date) => Math.min(100, Math.max(0, (date - from) / (until - from) * 100))
    return (<section className="block tplCalendar" aria-label={t("dashboard.templates.calendar")}>
        <div className="tplMonths" aria-hidden="true">{months.map(month => <span key={+month}>{month.toLocaleDateString(i18n.language, { month: "short" })}</span>)}</div>
        {templates.map(template => {
            const { emoji, title } = splitName(template.name)
            return <button type="button" key={template._id} style={tintOf(template)} className={template.enabled || template.status === "ACTIVE" ? "" : "off"} onClick={() => onOpen(template)} title={`${title} : ${short(template.startAt)}${template.endAt ? ` → ${short(template.endAt)}` : ""}`}>
                <span className="tplCalendarName"><span aria-hidden="true">{emoji}</span> <b>{title}</b></span>
                <span className="tplCalendarTrack"><i className="now" style={{ left: `${place(now)}%` }} />{passages(template, until).map(([start, end]) => <i key={start} style={{ left: `${place(start)}%`, width: `${place(end) - place(start)}%` }} />)}</span>
            </button>
        })}
    </section>)
}

/** Le déroulé d'un template sur une ligne : ses étapes à leur place, et où on en est */
const Track = ({ template: { startAt, endAt, steps = [], status } }) => {
    const { short } = useMoments()
    if (!startAt || !endAt) return null
    const from = +new Date(startAt), length = new Date(endAt) - from, place = (date) => `${Math.min(100, Math.max(0, (date - from) / length * 100))}%`
    return (<div className="tplTrack">
        <div><i style={{ width: status === "ACTIVE" ? place(Date.now()) : 0 }} />{steps.map(step => { const { id } = step, date = stepDate(startAt, afterOf(step, startAt)); return <b key={id} style={{ left: place(date) }} title={short(date)} /> })}</div>
        <span>{short(startAt)}</span><span>{short(endAt)}</span>
    </div>)
}

/** Ce que « Tester » a donné : chaque action, puis ce qui n'a pas marché */
const Trial = ({ report: { at, actions, errors, left, skipped }, errorOf }) => {
    const { t } = useTranslation(), date = useDate(), ok = actions.filter(({ ok }) => ok).length
    return (<details className="tplReport"><summary>🧪 {t("dashboard.templates.trial", { ok, total: actions.length })}, {date(at)}</summary>
        {left > 0 && <p>⚠️ {t("dashboard.templates.trialLeft", { count: left })}</p>}
        {skipped > 0 && <p>{t("dashboard.templates.trialSkipped", { count: skipped })}</p>}
        {errors.length > 0 && <ul>{errors.map((error, index) => <li key={index}>{errorOf(error)}</li>)}</ul>}
        <ol>{actions.map(({ type, label, ok }, index) => <li key={index}><span aria-label={t(`dashboard.templates.${ok ? "trialOk" : "trialFailed"}`)}>{ok ? "✅" : "❌"}</span> {t(`dashboard.templates.types.${type}`)} {label && <b>{label}</b>}</li>)}</ol>
    </details>)
}

/** Ce qui sert moins souvent. Se ferme dès qu'on choisit ou qu'on sort */
const Menu = ({ label, items }) => {
    const menu = useRef(null), close = () => { menu.current.open = false }
    return (<details className="tplMenu" ref={menu} onKeyDown={(event) => { if (event.key === "Escape") { close(); menu.current.querySelector("summary").focus() } }} onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && close()}>
        <summary aria-label={label} title={label}>⋯</summary>
        <div>{items.filter(Boolean).map(({ name, danger, onClick }) => <button type="button" key={name} className={danger ? "danger" : ""} onClick={() => { close(); onClick() }}>{name}</button>)}</div>
    </details>)
}

/** Modèle tout prêt : sa couleur, ses dates et les salons qu'il crée */
const Preset = ({ preset: { name, emoji, about, count, startAt, endAt, channels = [], color }, disabled, onClick }) => {
    const { t, i18n } = useTranslation(), day = (date) => new Date(date).toLocaleDateString(i18n.language, { day: "numeric", month: "short" })
    return (<button type="button" className="tplPreset" style={tintOf({ color })} disabled={disabled} onClick={onClick}>
        <span className="tplPresetTop"><span aria-hidden="true">{emoji}</span>{startAt && <small>{day(startAt)}{endAt && ` → ${day(endAt)}`}</small>}</span>
        <strong>{name}</strong>
        <span className="tplPresetAbout">{about}</span>
        {channels.length > 0 && <span className="tplPresetChannels">{channels.slice(0, 3).map(({ name, kind }, index) => <span key={index}><i aria-hidden="true">{["voice", "stage"].includes(kind) ? "🔊" : "#"}</i>{name}</span>)}{channels.length > 3 && <small>{t("dashboard.templates.moreChannels", { count: channels.length - 3 })}</small>}</span>}
        <small>{t("dashboard.templates.count", { count })}</small>
    </button>)
}

export const Templates = ({ guildId, channels, roles, reloadGuild }) => {
    const { t, i18n } = useTranslation();
    const date = useDate(), locale = useLocale(), { short } = useMoments()
    const { data, setData, state, reload } = useBotData(guildId, "readTemplates")
    const { busy, run } = useBot(guildId)
    const [draft, setDraft] = useState(null)
    const [preview, setPreview] = useState(null) // template enregistré, regardé sans l'ouvrir
    const [asked, setAsked] = useState(null) // { id, act } : à confirmer sur sa carte
    const [group, setGroup] = useState("season")
    const [importing, setImporting] = useState(() => new URLSearchParams(window.location.search).has("code"))
    const [shared, setShared] = useState(null)
    const [code, setCode] = useState(() => new URLSearchParams(window.location.search).get("code") ?? "")
    const file = useRef(null)
    const working = !!data?.templates.some(({ status }) => status === "RUNNING")

    // le bot travaille en arrière-plan : on suit jusqu'à la fin, puis les salons et rôles ont changé
    useEffect(() => {
        if (!working) return
        const timer = setInterval(() => guildsAPI.bot(guildId, "readTemplates", { locale }).then(setData).catch(() => { }), 4000)
        return () => { clearInterval(timer); reloadGuild() }
    }, [working, guildId])

    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const act = async (act, template, onError) => {
        setAsked(null)
        const result = await run("changeTemplate", { act, template, locale }, { quiet: WORKS.includes(act), onError })
        // le bot a répondu avant d'avoir commencé
        if (result) setData(WORKS.includes(act) ? { ...result, templates: result.templates.map(item => item._id === template ? { ...item, status: "RUNNING", progress: null } : item) } : result)
        return result
    }
    const save = async (onError) => {
        const { _id, name, enabled, startAt, endAt, repeat, vars, actions, steps, endActions } = draft
        if (await act("save", { _id, name, enabled, startAt, endAt, repeat, vars, actions, steps, endActions }, onError)) close()
    }
    const open = (template) => { setPreview(null); setDraft(structuredClone({ vars: [], steps: [], ...template })) }
    const close = () => { setPreview(null); setDraft(null) }
    const startFrom = async (key) => { const preset = await run("readPreset", { key, locale }, { quiet: true }); if (preset) open(preset) }
    const download = async ({ _id, name }) => {
        const content = await run("readExport", { id: _id }, { quiet: true })
        if (!content) return
        const link = document.createElement("a")
        link.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }))
        link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "template"}.json`
        link.click()
        URL.revokeObjectURL(link.href)
    }
    const upload = async (event) => {
        const [chosen] = event.target.files
        event.target.value = ""
        if (!chosen) return
        let content = null
        try { if (chosen.size < 900_000) content = JSON.parse(await chosen.text()) } catch { /* pas du JSON : le message ci-dessous */ }
        if (!content) return toast.error(t("dashboard.templates.importError"))
        await bring({ file: content })
    }
    const bring = async (source) => {
        const imported = await run("readImport", source, { quiet: true })
        if (!imported) return
        open(imported)
        toast.info(t("dashboard.templates.importHint"), { duration: 10_000 })
    }
    const share = async (id) => { const result = await run("shareByCode", { id, locale }, { quiet: true }); if (result) { setData(result); setShared(id) } }
    const copyCode = (code) => navigator.clipboard.writeText(code).then(() => toast.success(t("dashboard.templates.copied"))).catch(() => { })
    const start = (_id) => { setPreview(null); setAsked({ id: _id, act: "start" }) }

    if (draft) return <Editor draft={draft} setDraft={setDraft} busy={busy} onSave={save} onCancel={close} guildId={guildId} items={targets(guildId, channels, roles, [...data.templates.filter(({ _id }) => _id !== draft._id), draft], draft.vars)} />
    if (preview) return (<div className="tplEditor" style={tintOf(preview)}>
        <div className="tplBar"><button type="button" className="tplQuiet" onClick={() => setPreview(null)}>← {t("dashboard.templates.back")}</button><h5>{preview.name}</h5>
            <button type="button" className="cancelButton" onClick={() => open(preview)}>{t("dashboard.templates.edit")}</button><button type="button" className="saveButton" disabled={busy || working || isEmpty(preview)} onClick={() => start(preview._id)}>{t("dashboard.templates.start")}</button></div>
        <TemplatePreview guildId={guildId} source={{ id: preview._id }} template={preview} />
    </div>)

    const relative = (when) => {
        const minutes = Math.round((new Date(when) - Date.now()) / 60_000), [unit, size] = [["day", 1440], ["hour", 60], ["minute", 1]].find(([, size]) => Math.abs(minutes) >= size) ?? ["minute", 1]
        return new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(unit === "day" ? Math.round((new Date(when).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000) : Math.round(minutes / size), unit)
    }
    const stateOf = ({ status, enabled, startAt, progress }) => status === "RUNNING" ? ["running", `${t("dashboard.templates.running")}${progress?.total ? ` ${progress.done} / ${progress.total}` : ""}`]
        : status === "ACTIVE" ? ["active", t("dashboard.templates.active")] : enabled ? ["planned", `${t("dashboard.templates.starts")} ${relative(startAt)}`] : ["off", t("dashboard.templates.manual")]
    const errorOf = ({ label, code, text }) => `${label} : ${code && i18n.exists(`dashboard.botError.${code}`) ? t(`dashboard.botError.${code}`) : text}`
    const questions = { start: ({ kept, actions, steps = [] }) => kept > 0 ? t("dashboard.templates.alreadyThere") : t("dashboard.templates.sureStart", { count: actions.length + steps.reduce((total, { actions }) => total + actions.length, 0) }), clean: ({ kept }) => t("dashboard.templates.sureClean", { count: kept }), test: () => t("dashboard.templates.sureTest"), delete: ({ name }) => t("dashboard.templates.sureDelete", { name }) }
    const answers = { start: "start", clean: "clean", test: "test", delete: "remove" }
    const dated = data.templates.filter(({ startAt, endAt, repeat }) => startAt && (repeat || new Date(endAt ?? startAt) > Date.now() - 86_400_000) && new Date(startAt) < Date.now() + YEAR).sort((a, b) => new Date(a.startAt) - new Date(b.startAt))
    const presets = data.presets.filter(preset => preset.group === group).sort((a, b) => new Date(a.startAt ?? 0) - new Date(b.startAt ?? 0))

    return (<>
        <p className="hint">{t("dashboard.templates.hint")} {t("dashboard.templates.backupHint")}</p>
        {data.missing.length > 0 && <div className="offlineBanner" role="status">⚠️ {t("dashboard.templates.missing")} {data.missing.map(name => t(`dashboard.permissions.${name}`)).join(", ")}</div>}

        {dated.length > 0 && <Calendar templates={dated} onOpen={open} />}

        <div className="tplCards">
            {data.templates.map(template => {
                const { _id, name, status, enabled, startAt, repeat, actions, steps = [], endAt, nextStep, report, kept, progress, code } = template
                const { emoji, title } = splitName(name), [state, text] = stateOf(template), question = asked?.id === _id && status === "IDLE" && asked.act
                return (<article key={_id} className="tplCard" style={tintOf(template)} aria-label={title}>
                    <div className="tplCardTop">
                        <span className="tplIcon" aria-hidden="true">{emoji}</span>
                        <div><h5>{title}</h5><p><span className={`tplState ${state}`}>{text}</span>{repeat && <span>🔁 {t(`dashboard.templates.repeats.${repeat}`)}</span>}<span>{t("dashboard.templates.count", { count: actions.length })}</span>{steps.length > 0 && <span>{t("dashboard.templates.stepCount", { count: steps.length })}</span>}</p></div>
                        <div className="rowActions">
                            {status === "ACTIVE"
                                ? <button type="button" className="saveButton" disabled={busy || working} onClick={() => act("stop", _id)}>{t("dashboard.templates.stop")}</button>
                                : <button type="button" className="saveButton" disabled={busy || working || isEmpty(template)} onClick={() => start(_id)}>{t("dashboard.templates.start")}</button>}
                            {status === "IDLE" && <button type="button" className="cancelButton" onClick={() => setPreview(template)}>{t("dashboard.templates.preview")}</button>}
                            <button type="button" className="cancelButton" disabled={busy} onClick={() => open(template)}>{t("dashboard.templates.edit")}</button>
                            <Menu label={`${t("dashboard.templates.moreActions")} : ${title}`} items={[
                                { name: t("dashboard.templates.share"), onClick: () => share(_id) }, { name: t("dashboard.templates.copy"), onClick: () => act("copy", _id) }, { name: t("dashboard.templates.export"), onClick: () => download(template) },
                                status === "IDLE" && !isEmpty(template) && !working && { name: t("dashboard.templates.test"), onClick: () => setAsked({ id: _id, act: "test" }) },
                                kept > 0 && { name: t("dashboard.templates.clean"), danger: true, onClick: () => setAsked({ id: _id, act: "clean" }) }, status === "IDLE" && { name: t("dashboard.templates.remove"), danger: true, onClick: () => setAsked({ id: _id, act: "delete" }) },
                            ]} />
                        </div>
                    </div>
                    {progress?.total > 0 ? <><progress className="tplProgress" value={progress.done} max={progress.total} aria-label={title} />{progress.waiting > 0 && <p className="hint">{t("dashboard.templates.waiting")}</p>}</> : <Track template={template} />}
                    {status === "ACTIVE" && nextStep && <p className="hint">{t("dashboard.templates.nextStep")} {short(nextStep)}</p>}
                    {startAt && status === "IDLE" && <label className="tplAuto"><Toggle label={`${t("dashboard.templates.enabled")} : ${title}`} checked={enabled} disabled={busy} onChange={(on) => act(on ? "on" : "off", _id)} /> {t("dashboard.templates.enabled")}</label>}
                    {question && <div className={["start", "test"].includes(question) ? "tplAsk" : "tplAsk danger"} role="alert"><p>{questions[question](template)}</p><div>
                        <button type="button" className="saveButton" disabled={busy || working} onClick={() => act(question, _id)}>{t(`dashboard.templates.${answers[question]}`)}</button>
                        {question === "start" && <button type="button" className="cancelButton" onClick={() => setPreview(template)}>{t("dashboard.templates.preview")}</button>}
                        <button type="button" className="cancelButton" onClick={() => setAsked(null)}>{t("dashboard.cancel")}</button>
                    </div></div>}
                    {code && shared === _id && <div className="tplAsk"><p>{t("dashboard.templates.codeHint")}</p><div><button type="button" className="tplCode" onClick={() => copyCode(code)}>{code}<span>{t("dashboard.templates.copyCode")}</span></button></div></div>}
                    {report?.test && status !== "RUNNING" && <Trial report={report} errorOf={errorOf} />}
                    {report?.total > 0 && !report.test && status !== "RUNNING" && <details className="tplReport"><summary>⚠️ {t("dashboard.templates.errors", { count: report.total })}, {date(report.at)}</summary>
                        <ul>{report.errors.map((error, index) => <li key={index}>{errorOf(error)}</li>)}</ul>
                    </details>}
                </article>)
            })}
        </div>

        <section className="tplGallery">
            <div className="tplGalleryHead"><h4>{t(`dashboard.templates.${data.templates.length ? "new" : "first"}`)}</h4>
                <div className="rowActions">
                    <button type="button" className="saveButton" onClick={() => open({ name: "", enabled: false, startAt: null, endAt: null, repeat: null, vars: [], actions: [], steps: [], endActions: [] })}>{t("dashboard.templates.blank")}</button>
                    <button type="button" className="cancelButton" aria-expanded={importing} onClick={() => setImporting(!importing)}>{t("dashboard.templates.bring")}</button>
                </div>
            </div>
            {importing && <div className="tplImport">
                <form onSubmit={(event) => { event.preventDefault(); bring({ code }) }}>
                    <Form.Control maxLength={30} aria-label={t("dashboard.templates.useCode")} placeholder={t("dashboard.templates.useCode")} value={code} onChange={(event) => setCode(event.target.value)} />
                    <button type="submit" className="saveButton" disabled={busy || !code.trim()}>{t("dashboard.templates.openCode")}</button>
                </form>
                <span>{t("dashboard.templates.or")}</span>
                <button type="button" className="cancelButton" disabled={busy} onClick={() => file.current.click()}>{t("dashboard.templates.import")}</button>
                <input ref={file} type="file" hidden accept="application/json,.json" onChange={upload} />
            </div>}
            <Segments label={t("dashboard.templates.new")} value={group} onChange={setGroup} items={["season", "event", "setup"].map(id => ({ id, name: t(`dashboard.templates.groups.${id}`) }))} />
            <div className="tplPresets">{presets.map(preset => <Preset key={preset.key} preset={preset} disabled={busy} onClick={() => startFrom(preset.key)} />)}</div>
        </section>
    </>)
}
