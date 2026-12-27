import { useTranslation } from "react-i18next";

export const DAY = 1440 // minutes
const EMOJI = /^\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]*(?:\u200D\p{Extended_Pictographic}\u{FE0F}?)*\s*/u
/** « 🎄 Noël » : l'emoji sert d'icône, le reste de titre */
export const splitName = (name = "") => { const emoji = name.match(EMOJI)?.[0] ?? ""; return { emoji: emoji.trim() || "🎨", title: name.slice(emoji.length) || name } }

const isHex = (color) => /^#[\da-f]{6}$/i.test(color ?? "")
/** La couleur du template, posée sur sa carte : sa première variable de couleur, sinon la première couleur utilisée */
export const tintOf = ({ color, vars = [], actions = [] }) => ({ "--tint": [color, ...vars.filter(({ kind }) => kind === "color").map(({ value }) => value), ...actions.map(({ color }) => color)].find(isHex) ?? "var(--color-principal)" })

/** Date enregistrée <-> champ datetime-local, à l'heure de la personne */
export const toField = (date) => {
    if (!date) return ""
    const local = new Date(date)
    return new Date(local - local.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
export const fromField = (value) => value ? new Date(value).toISOString() : null
/** Minutes entre deux champs datetime-local, à la montre : une étape à 9 h reste à 9 h après le changement d'heure */
export const between = (from, to) => Math.round((Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000)
export const addMinutes = (from, minutes) => new Date(Date.parse(`${from}Z`) + minutes * 60_000).toISOString().slice(0, 16)
export const stepDate = (startAt, after) => startAt ? new Date(addMinutes(toField(startAt), after)) : null

const minutesOf = (time) => { const [hours, minutes] = time.split(":"); return hours * 60 + +minutes }
const clockOf = (startAt) => startAt ? minutesOf(toField(startAt).slice(11)) : 0
/** Une étape part `after` minutes après le début, ou à `at` : { day: 5, time: "21:00" }, le jour 1 étant celui du début */
export const afterOf = ({ after, at }, startAt) => at ? (at.day - 1) * DAY + minutesOf(at.time) - clockOf(startAt) : after
export const atOf = (after, startAt) => {
    const total = after + clockOf(startAt), minutes = total % DAY
    return { day: Math.floor(total / DAY) + 1, time: [Math.floor(minutes / 60), minutes % 60].map(part => String(part).padStart(2, "0")).join(":") }
}

/** Écrit les moments d'un template : « 20 déc. 18:00 », ou « 1 j 3 h après le début » sans date */
export const useMoments = () => {
    const { t, i18n } = useTranslation();
    const short = (date) => new Date(date).toLocaleString(i18n.language, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    const delay = (minutes) => [[Math.floor(minutes / DAY), "d"], [Math.floor(minutes % DAY / 60), "h"], [minutes % 60, "min"]].filter(([count]) => count).map(([count, unit]) => t(`dashboard.templates.units.${unit}`, { count })).join(" ")
    const offset = (after) => after ? t("dashboard.templates.afterStart", { delay: delay(after) }) : t("dashboard.templates.atStart")
    /** `step` absente : le début */
    return { short, offset, moment: (startAt, step = { after: 0 }) => startAt ? short(stepDate(startAt, afterOf(step, startAt))) : step.at ? t("dashboard.templates.onDay", step.at) : offset(step.after) }
}

/** Un choix parmi quelques-uns, tous visibles */
export const Segments = ({ label, items, value, onChange }) => (
    <div className="tplSegments" role="group" aria-label={label}>
        {items.map(({ id, name }) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>{name}</button>)}
    </div>
)
