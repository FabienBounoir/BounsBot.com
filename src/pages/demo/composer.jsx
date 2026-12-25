import { useState } from "react"
import { useTranslation } from "react-i18next";
import { COMMANDS } from "./commands";

/** « /radio funk » → la commande, la valeur, et ce qu'on peut proposer pour finir la ligne */
export const read = (text) => {
    const [, name, space, value] = text.match(/^\/(\S*)(\s*)(.*)$/s) ?? []
    if (name === undefined) return {}
    const command = COMMANDS.find(command => command.name === name.toLowerCase())
    if (!space) return { command, value: "", list: COMMANDS.filter(command => command.name.includes(name.toLowerCase())).map(command => ({ command })) }
    const choices = command?.option?.choices?.() ?? []
    return { command, value: value.trim(), list: choices.filter(({ value: id, label }) => id !== value.trim() && label.toLowerCase().includes(value.trim().toLowerCase())).map(choice => ({ command, choice })) }
}

/** La barre pour écrire, avec les commandes proposées dès qu'on tape « / » */
export const Composer = ({ channel, onSend, onTyping, error, disabled }) => {
    const { t } = useTranslation();
    const [text, setText] = useState("")
    const [selected, setSelected] = useState(0)
    const [closed, setClosed] = useState(false)

    const { list = [], value } = read(text)
    const shown = closed ? [] : list
    const change = (text) => { setText(text); setSelected(0); setClosed(false) }
    const send = async (line) => { if (await onSend(line) !== false) change("") }
    const choose = ({ command, choice }) => {
        if (choice) return send(`/${command.name} ${choice.value}`)
        if (command.option) return change(`/${command.name} `)
        send(`/${command.name}`)
    }
    const onKeyDown = (event) => {
        if (shown.length && ["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault()
            setSelected((selected + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length)
        }
        else if (event.key === "Escape") setClosed(true)
        else if ((event.key === "Enter" || event.key === "Tab") && !event.nativeEvent.isComposing && shown.length) {
            // un nombre est pris tel quel : « /volume 5 » ne devient pas 50
            if (event.key === "Enter" && /^\d+$/.test(value)) return
            event.preventDefault()
            choose(shown[selected])
        }
    }

    return (
        <form className="composer" onSubmit={(event) => { event.preventDefault(); if (text.trim()) send(text.trim()) }}>
            {shown.length > 0 && <ul className="suggestions" id="demo-suggestions" role="listbox" aria-label={t("demo.suggestions")}>
                {shown.map((item, i) => <li key={item.choice?.value ?? item.command.name} id={`demo-suggestion-${i}`} role="option" aria-selected={i === selected} ref={i === selected ? (node) => node?.scrollIntoView({ block: "nearest" }) : null} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}>
                    {item.choice ? <strong>{item.choice.label}</strong> : <><strong>/{item.command.name}{item.command.option && <i>{t(`demo.options.${item.command.option.name}`)}</i>}</strong><small>{t(`demo.commands.${item.command.name}`)}</small></>}
                </li>)}
            </ul>}
            {error && <p className="composerError" role="alert">{error}</p>}
            <div className="composerLine">
                <button type="button" aria-label={t("demo.suggestions")} title={t("demo.suggestions")} onClick={(event) => { change(text === "/" ? "" : "/"); event.currentTarget.nextSibling.focus() }}>/</button>
                <input type="text" autoComplete="off" maxLength={300} value={text} disabled={disabled} role="combobox" aria-expanded={shown.length > 0} aria-controls="demo-suggestions" aria-activedescendant={shown.length ? `demo-suggestion-${selected}` : undefined}
                    aria-label={t("demo.write", { channel })} placeholder={t("demo.write", { channel })} onKeyDown={onKeyDown} onChange={(event) => { change(event.target.value); if (!event.target.value.startsWith("/")) onTyping() }} />
                <button className="send" disabled={!text.trim()} aria-label={t("demo.send")}>➤</button>
            </div>
        </form>
    )
}
