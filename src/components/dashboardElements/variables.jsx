import { createContext, useContext, useId, useRef, useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import { docsUrl } from "../../utils/docs";

const ANY = ["random", "roll", "countdown", "emoji"]
const SERVER = ["server", "membercount", "membersLeft", "memberGoal", "channelNamed", "rules", "voiceCount", "boosts", "boostLevel", "serverAge", "bot", "day", "date", "year", "nextYear", "time", ...ANY]
/** Variables proposées selon le texte réglé, les plus utiles d'abord. Même liste que le bot (src/utils/varReplace.js) et que la page « variables » de la documentation : à tenir à jour ensemble */
const VARIABLES = {
    welcome: ["user", "userMention", "accountAge", ...SERVER, "serverOwner"],
    nickname: ["user", "membercount", "server", "emoji", "random", "roll"],
    level: ["user", "level", "xp", "userMention", "nextLevel", "xpLeft", "messages", "channel", "role", "memberSince", ...SERVER],
    voice: ["user", "number", "role", "server", "emoji", "random", "roll"],
    birthday: ["user", ...SERVER],
    message: SERVER,
    verification: SERVER,
    stat: ["nb", "goal", "left"],
}
/** Celles qui se règlent : l'exemple est sélectionné, prêt à être remplacé */
const WITH_VALUE = { random: ["random", "a,b,c"], roll: ["roll", "1-100"], countdown: ["countdown", "25/12"], channelNamed: ["channel", "general"] }
const written = (name) => `{${WITH_VALUE[name]?.join(":") ?? name}}`

/** Ce que l'on sait du serveur ouvert, pour un aperçu parlant : { user, server, membercount }, et `date` si le texte part un autre jour, et `own` pour les variables d'un template */
export const VariableExamples = createContext({})

const useExamples = (kind) => {
    const { user = "Wumpus", server = "Discord", membercount = 1250, date = new Date(), own } = useContext(VariableExamples), { language } = useTranslation().i18n
    const number = (value) => Number(value).toLocaleString(language), today = (options) => date.toLocaleDateString(language, options), years = (count) => new Intl.RelativeTimeFormat(language).format(-count, "year")
    return {
        user: kind === "birthday" ? `@${user}` : user, pseudo: user, displayname: user, usermention: `@${user}`, server, guild: server, membercount, serverowner: "Wumpus", bot: "@Bouns'Bot",
        accountage: years(3), serverage: years(5), membersince: years(1), membergoal: 2500, membersleft: Math.max(2500 - membercount, 1), rules: "#rules", voicecount: 7, boostlevel: 2, time: new Date().toLocaleTimeString(language, { timeStyle: "short" }), date: today({ dateStyle: "long" }), year: date.getFullYear(), nextyear: date.getFullYear() + 1, day: today({ weekday: "long" }), emoji: "🎉", randomemoji: "🎉",
        level: 5, nextlevel: 6, xpleft: number(475), xp: number(1250), messages: number(84), channel: "#chat", number: 2, role: "VIP", boosts: 9, nb: number(1250), goal: number(2500), left: number(1250), ...own,
    }
}

const DAY = 24 * 60 * 60 * 1000
const daysUntil = (day, month, year) => {
    const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()), date = Date.UTC(year || now.getFullYear(), month - 1, day)
    return Math.max(0, (!year && date < today ? Date.UTC(now.getFullYear() + 1, month - 1, day) : date) - today) / DAY
}

/** Même lecture que le bot : une variable inconnue reste telle quelle */
const fill = (text, examples) => text.replace(/\{channel:#?([^{}]+)\}/gi, "#$1").replace(/\{roll:\s*(\d+)\s*-\s*\d+\s*\}/gi, "$1")
    .replace(/\{countdown:\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*\}/gi, (_, day, month, year) => daysUntil(day, month, year))
    .replace(/\{random:((?:[^{}]|\{\w+\})+)\}/gi, (_, list) => list.trim().split(",")[0])
    .replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (found, double, simple) => examples[(double ?? simple).toLowerCase()] ?? found)

/** Remplace les variables d'un texte par leurs exemples */
export const useFilled = (kind) => { const examples = useExamples(kind); return (text) => fill(text, examples) }

/**
 * Champ de texte à variables : « { » ou le petit bouton du coin ouvre la liste, et la variable choisie s'écrit à l'endroit du curseur.
 * Mêmes propriétés que Form.Control, plus `variables` (une clé de VARIABLES) et `inputRef`
 */
export const VariableField = ({ variables, inputRef, onKeyDown, onBlur, ...props }) => {
    const { t } = useTranslation(), id = useId(), own = useRef(null), field = inputRef ?? own, examples = useExamples(variables)
    const [typed, setTyped] = useState(null) // ce qui est tapé depuis « { »
    const [menu, setMenu] = useState(false) // ouverte par le bouton, rien n'est tapé
    const [active, setActive] = useState(0)

    const describe = (name) => t(`dashboard.variables.${name}`)
    const query = typed?.toLowerCase(), starts = (name) => written(name).toLowerCase().startsWith(`{${query}`)
    const matches = typed === null ? (menu ? VARIABLES[variables] : []) : VARIABLES[variables].filter(name => written(name).split(":")[0].toLowerCase().includes(query) || describe(name).toLowerCase().includes(query))
        .sort((a, b) => starts(b) - starts(a))
    const text = props.value ?? props.defaultValue ?? "", preview = fill(text, examples)

    const read = () => {
        const { value, selectionStart, selectionEnd } = field.current
        const found = selectionStart === selectionEnd ? value.slice(0, selectionStart).match(/\{(\p{L}*)$/u)?.[1] ?? null : null
        if (found !== typed) setActive(0)
        setTyped(found)
    }

    const close = () => { setTyped(null); setMenu(false) }
    const toggle = () => {
        const element = field.current
        if (document.activeElement !== element) {
            element.focus()
            element.setSelectionRange(element.value.length, element.value.length)
        }
        if (matches.length) return close()
        setActive(0)
        setMenu(true)
    }

    const insert = (name) => {
        const element = field.current, token = written(name), example = WITH_VALUE[name]?.[1]
        const { value, selectionStart, selectionEnd } = element
        // « {us|er} » : tout le mot est remplacé
        const start = typed === null ? selectionStart : selectionStart - typed.length - 1
        const end = typed === null ? selectionEnd : selectionEnd + (value.slice(selectionEnd).match(/^\w*\}/)?.[0].length ?? 0)
        close()
        if (props.maxLength && value.length - (end - start) + token.length > props.maxLength) return

        element.setSelectionRange(start, end)
        // obsolète mais partout présent, et le seul moyen de garder Ctrl+Z
        if (!document.execCommand("insertText", false, token)) {
            element.setRangeText(token, start, end, "end")
            element.dispatchEvent(new Event("input", { bubbles: true }))
        }
        if (example) element.setSelectionRange(start + token.length - 1 - example.length, start + token.length - 1)
    }

    const keyDown = (event) => {
        const move = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!matches.length || event.nativeEvent.isComposing) return onKeyDown?.(event)
        if (move) setActive((active + move + matches.length) % matches.length)
        else if (event.key === "Enter" || event.key === "Tab") insert(matches[active])
        else if (event.key === "Escape") close()
        else return onKeyDown?.(event)
        event.preventDefault()
    }

    // sans quitter le champ : sa sélection et ce qui n'est pas encore enregistré restent
    const keepFocus = (event) => event.preventDefault()

    return (
        <div className="variableField">
            <div className="variableInput">
                <Form.Control {...props} ref={field} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={matches.length > 0} aria-controls={`${id}-list`} aria-activedescendant={matches.length ? `${id}-${active}` : undefined}
                    onInput={() => { setMenu(false); read() }} onSelect={read} onKeyDown={keyDown} onBlur={(event) => { close(); onBlur?.(event) }} />
                <button type="button" className="variableButton" tabIndex={-1} title={t("dashboard.variables.hint")} aria-label={t("dashboard.variables.hint")} disabled={props.disabled} onMouseDown={keepFocus} onClick={toggle}>{"{ }"}</button>
                {matches.length > 0 && <div className="variableList" onMouseDown={keepFocus}><ul id={`${id}-list`} role="listbox" aria-label={t("dashboard.variables.title")}>
                    {matches.map((name, index) => (
                        <li key={name} id={`${id}-${index}`} role="option" aria-selected={index === active} ref={(element) => { index === active && element?.scrollIntoView({ block: "nearest" }) }}
                            onMouseMove={() => index !== active && setActive(index)} onClick={() => insert(name)}>
                            <code>{written(name)}</code><small>{describe(name)}</small>{!WITH_VALUE[name] && <em>{examples[name.toLowerCase()]}</em>}
                        </li>
                    ))}
                </ul><a href={docsUrl("variables")} target="_blank" rel="noopener noreferrer">📖 {t("dashboard.variables.all")}</a></div>}
            </div>
            {preview !== text && <p className="variablePreview">{t("dashboard.variables.preview")} {preview}</p>}
        </div>
    )
}
