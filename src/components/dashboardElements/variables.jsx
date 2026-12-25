import { createContext, useContext, useId, useRef, useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";

/** Variables proposées selon le texte réglé. Même liste que le bot (src/utils/varReplace.js) : à tenir à jour ensemble */
const VARIABLES = {
    welcome: ["user", "userMention", "server", "membercount", "accountAge", "serverOwner", "bot", "date", "emoji", "random"],
    nickname: ["user", "membercount", "server", "emoji", "random"],
    level: ["level", "user", "userMention", "xp", "messages", "channel", "server", "emoji", "random"],
    voice: ["user", "number", "role", "server", "emoji", "random"],
    birthday: ["user", "server", "membercount", "emoji", "random"],
    message: ["server", "membercount", "boosts", "day", "date", "emoji", "random"],
    verification: ["server", "emoji"],
    stat: ["nb", "goal"],
}
const RANDOM = "a,b,c"
const written = (name) => name === "random" ? `{random:${RANDOM}}` : `{${name}}`

/** Ce que l'on sait du serveur ouvert, pour un aperçu parlant : { user, server, membercount } */
export const VariableExamples = createContext({})

const useExamples = (kind) => {
    const { user = "Wumpus", server = "Discord", membercount = 1250 } = useContext(VariableExamples), { language } = useTranslation().i18n
    const number = (value) => Number(value).toLocaleString(language), today = (options) => new Date().toLocaleDateString(language, options)
    return {
        user: kind === "birthday" ? `@${user}` : user, pseudo: user, displayname: user, usermention: `@${user}`, server, guild: server, membercount, serverowner: "Wumpus", bot: "@Bouns'Bot",
        accountage: new Intl.RelativeTimeFormat(language).format(-3, "year"), date: today({ dateStyle: "long" }), day: today({ weekday: "long" }), emoji: "🎉", randomemoji: "🎉",
        level: 5, xp: number(1250), messages: number(84), channel: "#chat", number: 2, role: "VIP", boosts: 9, nb: number(1250), goal: number(2500),
    }
}

/** Même lecture que le bot : une variable inconnue reste telle quelle */
const fill = (text, examples) => text.replace(/\{random:((?:[^{}]|\{\w+\})+)\}/gi, (_, list) => list.trim().split(",")[0])
    .replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (found, double, simple) => examples[(double ?? simple).toLowerCase()] ?? found)

/**
 * Champ de texte à variables : « { » ouvre la liste, un clic sur une étiquette l'écrit à l'endroit du curseur.
 * Mêmes propriétés que Form.Control, plus `variables` (une clé de VARIABLES) et `inputRef`
 */
export const VariableField = ({ variables, inputRef, onKeyDown, onBlur, ...props }) => {
    const { t } = useTranslation(), id = useId(), own = useRef(null), field = inputRef ?? own, examples = useExamples(variables)
    const [typed, setTyped] = useState(null) // ce qui est tapé depuis « { »
    const [active, setActive] = useState(0)

    const describe = (name) => t(`dashboard.variables.${name}`)
    const query = typed?.toLowerCase()
    const matches = typed === null ? [] : VARIABLES[variables].filter(name => name.toLowerCase().includes(query) || describe(name).toLowerCase().includes(query))
    const text = props.value ?? props.defaultValue ?? "", preview = fill(text, examples)

    const read = () => {
        const { value, selectionStart, selectionEnd } = field.current
        const found = selectionStart === selectionEnd ? value.slice(0, selectionStart).match(/\{(\p{L}*)$/u)?.[1] ?? null : null
        if (found !== typed) setActive(0)
        setTyped(found)
    }

    const insert = (name) => {
        const element = field.current, token = written(name)
        if (document.activeElement !== element) {
            element.focus()
            element.setSelectionRange(element.value.length, element.value.length)
        }
        const { value, selectionStart, selectionEnd } = element
        // « {us|er} » : tout le mot est remplacé
        const start = typed === null ? selectionStart : selectionStart - typed.length - 1
        const end = typed === null ? selectionEnd : selectionEnd + (value.slice(selectionEnd).match(/^\w*\}/)?.[0].length ?? 0)
        setTyped(null)
        if (props.maxLength && value.length - (end - start) + token.length > props.maxLength) return

        element.setSelectionRange(start, end)
        // obsolète mais partout présent, et le seul moyen de garder Ctrl+Z
        if (!document.execCommand("insertText", false, token)) {
            element.setRangeText(token, start, end, "end")
            element.dispatchEvent(new Event("input", { bubbles: true }))
        }
        if (name === "random") element.setSelectionRange(start + token.length - 1 - RANDOM.length, start + token.length - 1)
    }

    const keyDown = (event) => {
        const move = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!matches.length || event.nativeEvent.isComposing) return onKeyDown?.(event)
        if (move) setActive((active + move + matches.length) % matches.length)
        else if (event.key === "Enter" || event.key === "Tab") insert(matches[active])
        else if (event.key === "Escape") setTyped(null)
        else return onKeyDown?.(event)
        event.preventDefault()
    }

    // sans quitter le champ : sa sélection et ce qui n'est pas encore enregistré restent
    const keepFocus = (event) => event.preventDefault()

    return (
        <div className="variableField">
            <div className="variableInput">
                <Form.Control {...props} ref={field} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={matches.length > 0} aria-controls={`${id}-list`} aria-activedescendant={matches.length ? `${id}-${active}` : undefined}
                    onInput={read} onSelect={read} onKeyDown={keyDown} onBlur={(event) => { setTyped(null); onBlur?.(event) }} />
                {matches.length > 0 && <ul id={`${id}-list`} role="listbox" aria-label={t("dashboard.variables.title")} className="variableList">
                    {matches.map((name, index) => (
                        <li key={name} id={`${id}-${index}`} role="option" aria-selected={index === active} ref={(element) => { index === active && element?.scrollIntoView({ block: "nearest" }) }}
                            onMouseDown={keepFocus} onMouseMove={() => index !== active && setActive(index)} onClick={() => insert(name)}>
                            <code>{written(name)}</code><span>{describe(name)}</span>{name !== "random" && <em>{examples[name.toLowerCase()]}</em>}
                        </li>
                    ))}
                </ul>}
            </div>
            <div className="variableChips">
                <span>✨ {t("dashboard.variables.hint")}</span>
                {VARIABLES[variables].map(name => <button type="button" key={name} title={describe(name)} aria-label={`${written(name)} : ${describe(name)}`} disabled={props.disabled} onMouseDown={keepFocus} onClick={() => insert(name)}>{written(name)}</button>)}
            </div>
            {preview !== text && <p className="variablePreview"><span>{t("dashboard.variables.preview")}</span> {preview}</p>}
        </div>
    )
}
