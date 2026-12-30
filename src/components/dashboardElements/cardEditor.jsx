import { useId, useRef, useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import { CardCanvas } from "./cardCanvas";
import { ImageField } from "./imageField";
import { VariableField } from "./variables";
import { CUSTOM, HEIGHT, LINE_HEIGHT, WIDTH } from "../../utils/welcomeCards.mjs";
import "./_cardEditor.css";

/** Mêmes limites que l'API (backend/src/guild/utils/welcomeCard.ts), qui vérifie tout */
const MAX_LAYERS = 30, MAX_IMAGES = 6, MAX_LINES = 5, MIN_SIZE = 12, MAX_SIDE = 2400
const EMOJIS = { avatar: "👤", text: "🔤", shape: "🔷", image: "🖼️" }
const FORMS = ["rect", "round", "circle", "hexagon"], WEIGHTS = [300, 400, 600, 800], ALIGNS = ["left", "center", "right"]

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const mix = (color, amount) => `#${[1, 3, 5].map(at => Math.round((parseInt(color.slice(at, at + 2), 16) || 0) * amount).toString(16).padStart(2, "0")).join("")}`

/** Un texte a la hauteur de ses lignes */
const fitText = (layer) => layer.type === "text" ? { ...layer, h: Math.round(layer.size * LINE_HEIGHT * layer.text.split("\n").length) } : layer
const text = (x, y, w, written, size, weight, align, color = "#ffffff") => fitText({ type: "text", x, y, w, text: written, size, weight, align, color })

/** Points de départ, aux couleurs et avec les textes du serveur */
export const startCards = (t, { colorAmbiance, colorText, background }) => {
    const hex = (color, fallback) => /^#[\da-f]{6}$/i.test(color) ? color : fallback
    const accent = hex(colorAmbiance, "#5865f2"), color = hex(colorText, "#ffffff"), image = /^https:\/\/i\.imgur\.com\/\w+\.(png|jpe?g|gif|webp)$/i.test(background) ? background : null
    const welcome = t("dashboard.welcome.render.welcome"), server = t("dashboard.welcome.render.onGuild", { guild: "{server}" }), member = t("dashboard.welcome.render.youarethe", { number: "{membercount}" })
    return {
        glass: {
            color: "#15171d", image, blur: 6, veil: 0.45, layers: [
                { type: "shape", x: 150, y: 128, w: 900, h: 340, form: "round", color: accent, color2: mix(accent, 0.35), opacity: 0.6, border: 3, borderColor: "#ffffff", shadow: true },
                { type: "avatar", x: 488, y: 26, w: 224, h: 224, form: "circle", color: accent, border: 10, borderColor: color },
                text(200, 262, 800, `${welcome} {user}`, 58, 800, "center", color), text(200, 338, 800, server, 34, 300, "center", color), text(200, 398, 800, member, 26, 600, "center", color),
            ]
        },
        portrait: {
            color: mix(accent, 0.55), color2: "#101218", layers: [
                { type: "shape", x: -40, y: 0, w: 660, h: 660, form: "circle", color: accent, opacity: 0.25 },
                { type: "avatar", x: 22, y: 62, w: 536, h: 536, form: "circle", color: accent, border: 16, borderColor: accent },
                text(640, 80, 500, welcome, 54, 300, "right", color), text(600, 140, 540, "{user}", 90, 800, "right", color), text(640, 256, 500, server, 40, 400, "right", color),
                { type: "shape", x: 760, y: 340, w: 380, h: 60, form: "round", color: accent }, text(775, 351, 350, member, 28, 600, "center", color),
            ]
        },
        polaroid: {
            color: "#15171d", image, blur: 4, veil: 0.5, layers: [
                { type: "shape", x: 165, y: 62, w: 330, h: 400, form: "rect", color: accent, angle: 8, shadow: true }, { type: "shape", x: 105, y: 50, w: 330, h: 400, form: "rect", color: "#fdfcf8", angle: -4, shadow: true },
                { type: "avatar", x: 126, y: 72, w: 286, h: 286, form: "rect", color: accent, angle: -4 }, { ...text(138, 374, 280, "{user}", 36, 400, "center", "#2a2a2a"), angle: -4 },
                text(560, 110, 580, welcome, 96, 800, "left", color), text(562, 250, 570, server, 44, 300, "left", color), text(562, 320, 570, member, 30, 600, "left", color),
            ]
        },
        poster: {
            color: accent, color2: mix(accent, 0.7), layers: [
                { ...text(-40, 90, 1500, welcome.toUpperCase(), 260, 800, "left", color), opacity: 0.12 }, { type: "avatar", x: 800, y: 86, w: 328, h: 328, form: "circle", color: accent, border: 14, borderColor: color },
                text(70, 80, 640, welcome, 50, 300, "left", color), text(66, 140, 690, "{user}", 130, 800, "left", color), { type: "shape", x: 70, y: 322, w: 120, h: 10, form: "rect", color }, text(70, 350, 660, `${server}\n${member}`, 34, 400, "left", color),
            ]
        },
        blank: { color: "#15171d", color2: "#2b2f3a", layers: [] },
    }
}

const turned = (x, y, degrees) => { const angle = degrees * Math.PI / 180; return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)] }
/** L'élément le plus haut sous ce point, rotation comprise */
const layerAt = (layers, x, y) => layers.findLastIndex(({ x: left, y: top, w, h, angle = 0 }) => {
    const [dx, dy] = turned(x - left - w / 2, y - top - h / 2, -angle)
    return Math.abs(dx) <= w / 2 && Math.abs(dy) <= h / 2
})

/** Le coin opposé ne bouge pas. L'avatar reste carré ; un texte change de taille avec sa hauteur */
export const resized = (layer, [sx, sy], moveX, moveY, keepRatio) => {
    const { type, x, y, w, h, angle = 0, size } = layer, [dx, dy] = turned(moveX, moveY, -angle)
    let width = clamp(w + sx * dx, MIN_SIZE, MAX_SIDE), height = clamp(h + sy * dy, MIN_SIZE, MAX_SIDE)
    if (type === "avatar" || keepRatio) { const scale = Math.min(Math.max(width / w, height / h), MAX_SIDE / Math.max(w, h)); width = Math.max(1, w * scale); height = Math.max(1, h * scale) }
    const next = type === "text" ? fitText({ ...layer, w: width, size: clamp(Math.round(size * height / h), 8, 300) }) : { ...layer, w: width, h: height }
    const [cx, cy] = turned(sx * (next.w - w) / 2, sy * (next.h - h) / 2, angle)
    return { ...next, w: Math.round(next.w), h: Math.round(next.h), x: Math.round(x + w / 2 + cx - next.w / 2), y: Math.round(y + h / 2 + cy - next.h / 2) }
}

const Slider = ({ label, value, min, max, step = 1, unit = "", onChange }) => (
    <label className="cardField"><span>{label} <em>{Math.round(value * 100) / 100}{unit}</em></span><Form.Range min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>
)
const Color = ({ label, value, fallback = "#5865f2", onChange, onClear }) => (
    <div className="cardField"><span>{label}</span><div className="cardColor"><input type="color" aria-label={label} value={value || fallback} onChange={(event) => onChange(event.target.value)} />
        {onClear && value && <button type="button" className="cancelButton" aria-label={`✕ ${label}`} onClick={onClear}>✕</button>}</div></div>
)
const Choices = ({ label, value, list, name, onChange }) => (
    <label className="cardField"><span>{label}</span><Form.Select value={value} onChange={(event) => onChange(event.target.value)}>{list.map(item => <option key={item} value={item}>{name(item)}</option>)}</Form.Select></label>
)

/** Éditeur du visuel de bienvenue. `value` : welcome.guild.custom, enregistré avec le reste de la page */
export const CardEditor = ({ guildId, guild, user, name, onChange }) => {
    const { t } = useTranslation(), tr = (key) => t(`dashboard.welcome.editor.${key}`), textId = useId()
    const [draft, setDraft] = useState(null) // pendant un glissement, rien n'est encore enregistré
    const [selected, setSelected] = useState(-1)
    const [guides, setGuides] = useState([false, false])
    const stage = useRef(null), drag = useRef(null), past = useRef([]), future = useRef([]), lastEdit = useRef({})

    const card = draft ?? guild.custom, { layers } = card, layer = layers[selected]
    const images = layers.filter(({ type }) => type === "image").length

    /** `key` : plusieurs changements de suite du même réglage ne font qu'une étape à annuler */
    const commit = (next, key) => {
        const now = Date.now(), same = key && key === lastEdit.current.key && now - lastEdit.current.at < 1000
        if (!same) past.current = [...past.current.slice(-49), guild.custom]
        lastEdit.current = { key, at: now }
        future.current = []
        onChange(next)
    }
    const travel = (from, to) => {
        if (!from.current.length) return
        to.current = [...to.current, guild.custom]
        lastEdit.current = {}
        onChange(from.current.pop())
        setSelected(-1)
    }
    const setBackground = (changes) => commit({ ...card, ...changes }, `background-${Object.keys(changes)}`)
    const replace = (index, next) => ({ ...card, layers: layers.map((other, at) => at === index ? next : other) })
    const setLayer = (changes) => commit(replace(selected, fitText({ ...layer, ...changes })), `${selected}-${Object.keys(changes)}`)

    const add = (type) => {
        const box = { type, x: 500, y: 150, w: 200, h: 200 }, color = /^#[\da-f]{6}$/i.test(guild.colorAmbiance) ? guild.colorAmbiance : "#5865f2"
        const created = {
            avatar: { ...box, form: "circle", color, border: 8, borderColor: "#ffffff" }, text: text(350, 215, 500, "{user}", 56, 800, "center"),
            shape: { ...box, x: 400, y: 190, w: 400, h: 120, form: "round", color }, image: { ...box, form: "rect", image: null },
        }[type]
        commit({ ...card, layers: [...layers, created] })
        setSelected(layers.length)
    }
    const remove = (index) => { commit({ ...card, layers: layers.filter((_, at) => at !== index) }); setSelected(-1) }
    const copy = (index) => { commit({ ...card, layers: [...layers, { ...layers[index], x: layers[index].x + 20, y: layers[index].y + 20 }] }); setSelected(layers.length) }
    const move = (index, step) => {
        const next = [...layers], [moved] = next.splice(index, 1)
        next.splice(index + step, 0, moved)
        commit({ ...card, layers: next })
        setSelected(index + step)
    }

    const pointOf = ({ clientX, clientY }) => { const { left, top, width, height } = stage.current.getBoundingClientRect(); return [(clientX - left) * WIDTH / width, (clientY - top) * HEIGHT / height] }
    const press = (event) => {
        if (event.button) return
        const start = pointOf(event), handle = event.target.dataset.handle?.split(",").map(Number)
        // l'élément choisi se déplace même s'il est sous un autre
        const index = handle || event.target.dataset.box ? selected : layerAt(layers, ...start)
        setSelected(index)
        if (index < 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { start, handle, index, layer: layers[index] }
    }
    const slide = (event) => {
        if (!drag.current) return
        const { start, handle, index, layer } = drag.current, [x, y] = pointOf(event), dx = x - start[0], dy = y - start[1]
        if (!drag.current.moved && Math.hypot(dx, dy) < 3) return
        drag.current.moved = true
        if (handle) return setDraft(replace(index, resized(layer, handle, dx, dy, event.shiftKey)))

        // aimanté au milieu de la carte
        let left = clamp(layer.x + dx, -layer.w + 10, WIDTH - 10), top = clamp(layer.y + dy, -layer.h + 10, HEIGHT - 10)
        const near = [Math.abs(left + layer.w / 2 - WIDTH / 2) < 8, Math.abs(top + layer.h / 2 - HEIGHT / 2) < 8]
        if (near[0]) left = (WIDTH - layer.w) / 2
        if (near[1]) top = (HEIGHT - layer.h) / 2
        setGuides(near)
        setDraft(replace(index, { ...layer, x: Math.round(left), y: Math.round(top) }))
    }
    const release = () => {
        if (drag.current?.moved && draft) commit(draft)
        drag.current = null
        setDraft(null)
        setGuides([false, false])
    }

    const keyDown = (event) => {
        const step = event.shiftKey ? 10 : 1, arrow = { ArrowLeft: ["x", -step], ArrowRight: ["x", step], ArrowUp: ["y", -step], ArrowDown: ["y", step] }[event.key], letter = event.key.toLowerCase()
        if ((event.ctrlKey || event.metaKey) && (letter === "z" || letter === "y")) letter === "y" || event.shiftKey ? travel(future, past) : travel(past, future)
        else if (layer && arrow) setLayer({ [arrow[0]]: clamp(layer[arrow[0]] + arrow[1], -MAX_SIDE, MAX_SIDE) })
        else if (layer && (event.key === "Delete" || event.key === "Backspace")) remove(selected)
        else if (event.key === "Escape") setSelected(-1)
        else return
        event.preventDefault()
    }

    const label = ({ type, text }) => type === "text" && text.trim() ? text.split("\n")[0] : tr(type)
    const percent = (value, whole) => `${value * 100 / whole}%`

    return (
        <div className="cardEditor">
            <div className="cardBar">
                {Object.keys(EMOJIS).map(type => <button key={type} type="button" className="cancelButton" disabled={layers.length >= MAX_LAYERS || type === "image" && images >= MAX_IMAGES} onClick={() => add(type)}>{EMOJIS[type]} {tr(type)}</button>)}
                <span className="cardSpace" />
                <button type="button" className="cancelButton" aria-label={tr("undo")} title={tr("undo")} disabled={!past.current.length} onClick={() => travel(past, future)}>↩️</button>
                <button type="button" className="cancelButton" aria-label={tr("redo")} title={tr("redo")} disabled={!future.current.length} onClick={() => travel(future, past)}>↪️</button>
                <Form.Select className="cardStart" aria-label={tr("start")} value="" onChange={(event) => { commit(startCards(t, guild)[event.target.value]); setSelected(-1) }}>
                    <option value="" disabled>✨ {tr("start")}</option>
                    {["glass", "portrait", "polaroid", "poster", "blank"].map(id => <option key={id} value={id}>{tr(`starts.${id}`)}</option>)}
                </Form.Select>
            </div>

            <div className="cardStage" ref={stage} tabIndex={0} role="application" aria-label={tr("stage")} onKeyDown={keyDown} onPointerDown={press} onPointerMove={slide} onPointerUp={release} onPointerCancel={release}>
                <CardCanvas guild={draft ? { ...guild, design: CUSTOM, custom: draft } : guild} user={user} name={name} />
                {guides[0] && <i className="cardGuide vertical" />}{guides[1] && <i className="cardGuide horizontal" />}
                {layer && <div className="cardBox" data-box style={{ left: percent(layer.x, WIDTH), top: percent(layer.y, HEIGHT), width: percent(layer.w, WIDTH), height: percent(layer.h, HEIGHT), transform: `rotate(${layer.angle ?? 0}deg)` }}>
                    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => <b key={`${x}${y}`} data-handle={`${x},${y}`} style={{ left: x < 0 ? 0 : "100%", top: y < 0 ? 0 : "100%", cursor: x === y ? "nwse-resize" : "nesw-resize" }} />)}
                </div>}
            </div>
            <p className="cardHelp">{tr("help")}</p>

            <div className="cardPanels">
                <section>
                    <h6>{tr("layers")} <em>{layers.length}/{MAX_LAYERS}</em></h6>
                    <ul className="cardLayers">
                        {layers.map((item, index) => (
                            <li key={index} className={index === selected ? "active" : ""}>
                                <button type="button" className="cardName" aria-pressed={index === selected} onClick={() => setSelected(index)}>{EMOJIS[item.type]} {label(item)}</button>
                                <button type="button" aria-label={tr("up")} title={tr("up")} disabled={index === layers.length - 1} onClick={() => move(index, 1)}>▲</button>
                                <button type="button" aria-label={tr("down")} title={tr("down")} disabled={index === 0} onClick={() => move(index, -1)}>▼</button>
                                <button type="button" aria-label={tr("copy")} title={tr("copy")} disabled={layers.length >= MAX_LAYERS || item.type === "image" && images >= MAX_IMAGES} onClick={() => copy(index)}>⧉</button>
                                <button type="button" aria-label={tr("remove")} title={tr("remove")} onClick={() => remove(index)}>✕</button>
                            </li>
                        )).reverse()}
                        <li className={layer ? "" : "active"}><button type="button" className="cardName" aria-pressed={!layer} onClick={() => setSelected(-1)}>🎨 {tr("background")}</button></li>
                    </ul>
                </section>

                <section className="cardFields">
                    <h6>{layer ? `${EMOJIS[layer.type]} ${tr(layer.type)}` : `🎨 ${tr("background")}`}</h6>
                    {!layer && <>
                        <Color label={tr("color")} value={card.color} onChange={(color) => setBackground({ color })} />
                        <Color label={tr("color2")} value={card.color2} fallback={card.color} onChange={(color2) => setBackground({ color2 })} onClear={() => setBackground({ color2: null })} />
                        <div className="cardField wide"><span>{tr("image")}</span><ImageField guildId={guildId} label={tr("image")} value={card.image} onChange={(image) => setBackground({ image: image || null })} /></div>
                        {card.image && <Slider label={tr("blur")} value={card.blur ?? 0} min={0} max={40} onChange={(blur) => setBackground({ blur })} />}
                        <Slider label={tr("veil")} value={(card.veil ?? 0) * 100} min={0} max={90} step={5} unit=" %" onChange={(veil) => setBackground({ veil: veil / 100 })} />
                    </>}

                    {layer?.type === "text" && <>
                        <div className="cardField wide"><label htmlFor={textId}>{tr("text")}</label><VariableField key={selected} id={textId} variables="welcome" as="textarea" rows={2} maxLength={300} value={layer.text} onChange={(event) => setLayer({ text: event.target.value.split("\n").slice(0, MAX_LINES).join("\n") })} /></div>
                        <Slider label={tr("size")} value={layer.size} min={8} max={300} onChange={(size) => setLayer({ size })} />
                        <Choices label={tr("weight")} value={layer.weight} list={WEIGHTS} name={(weight) => tr(`weights.${weight}`)} onChange={(weight) => setLayer({ weight: Number(weight) })} />
                        <Choices label={tr("align")} value={layer.align} list={ALIGNS} name={(align) => tr(`aligns.${align}`)} onChange={(align) => setLayer({ align })} />
                    </>}
                    {layer?.type === "image" && <div className="cardField wide"><span>{tr("image")}</span><ImageField guildId={guildId} label={tr("image")} value={layer.image} onChange={(image) => setLayer({ image: image || null })} /></div>}
                    {layer && layer.type !== "text" && <Choices label={tr("form")} value={layer.form} list={FORMS} name={(form) => tr(`forms.${form}`)} onChange={(form) => setLayer({ form })} />}
                    {layer && layer.type !== "image" && <Color label={tr("color")} value={layer.color} onChange={(color) => setLayer({ color })} />}
                    {layer?.type === "shape" && <Color label={tr("color2")} value={layer.color2} fallback={layer.color} onChange={(color2) => setLayer({ color2 })} onClear={() => setLayer({ color2: null })} />}
                    {layer && layer.type !== "text" && <>
                        <Slider label={tr("border")} value={layer.border ?? 0} min={0} max={60} onChange={(border) => setLayer({ border })} />
                        {layer.border > 0 && <Color label={tr("borderColor")} value={layer.borderColor ?? "#ffffff"} onChange={(borderColor) => setLayer({ borderColor })} />}
                    </>}
                    {layer && <>
                        <Slider label={tr("angle")} value={layer.angle ?? 0} min={-180} max={180} unit="°" onChange={(angle) => setLayer({ angle })} />
                        <Slider label={tr("opacity")} value={(layer.opacity ?? 1) * 100} min={5} max={100} step={5} unit=" %" onChange={(opacity) => setLayer({ opacity: opacity / 100 })} />
                        <Form.Check type="switch" label={tr("shadow")} checked={!!layer.shadow} onChange={(event) => setLayer({ shadow: event.target.checked })} />
                    </>}
                </section>
            </div>
        </div>
    )
}
