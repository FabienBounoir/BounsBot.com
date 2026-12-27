import { useContext, useEffect, useRef, useState } from "react"
import { Form } from 'react-bootstrap/'
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useBot } from "./bot";
import { CATEGORY, MultiPicker, Picker, usableRoles } from "./settings";
import { DAY, addMinutes, afterOf, atOf, between, fromField, stepDate, tintOf, toField, useMoments } from "./templateParts";
import { TemplatePreview } from "./templatePreview";
import { VariableExamples, VariableField } from "./variables";

const MAX_ACTIONS = 100, MAX_END = 25, MAX_STEPS = 40, MAX_FILE = 700_000, MAX_VARS = 60
/**
 * Champs de chaque action : { champ: contrôle }. Même liste que le bot (READ dans src/utils/templateRead.js), qui vérifie tout
 */
const TYPES = {
    decorate: { emoji: "🎀", fields: { style: "style", emoji: "emoji", exclude: "exclude" }, start: { style: "emoji", emoji: "🎉" } },
    editServer: { emoji: "🏠", fields: { name: "short", nickname: "short", icon: "image", banner: "image" } },
    editChannel: { emoji: "✏️", fields: { target: "channel", name: "short", topic: "short", parent: "category", place: "place", slowmode: "slowmode", userLimit: "number", access: "access", rolesAccess: "access", roles: "roles" } },
    createChannel: { emoji: "#️⃣", fields: { kind: "kind", name: "short", topic: "short", parent: "category", place: "place", slowmode: "slowmode", userLimit: "number", access: "access", rolesAccess: "access", roles: "roles", keep: "switch" }, start: { kind: "text" } },
    deleteChannel: { emoji: "🗑️", fields: { target: "channel" }, danger: true },
    sendMessage: { emoji: "💬", fields: { target: "text", content: "long", title: "short", color: "color", image: "link", buttons: "buttons", reactions: "emojis", pin: "switch", keep: "switch" } },
    editRole: { emoji: "🏷️", fields: { target: "role", name: "short", color: "color", color2: "color", grant: "permissions", revoke: "permissions" } },
    createRole: { emoji: "🆕", fields: { name: "short", color: "color", color2: "color", permissions: "permissions", hoist: "switch", mentionable: "switch", keep: "switch" } },
    deleteRole: { emoji: "🗑️", fields: { target: "role" }, danger: true },
    createGiveaway: { emoji: "🎁", fields: { target: "text", title: "short", description: "long", prize: "prize", gift: "short", amount: "number", role: "role", winners: "number", duration: "duration", keep: "switch" }, start: { prize: "xp", amount: 500, winners: 1, duration: DAY } },
    createPoll: { emoji: "📊", fields: { target: "text", question: "short", choices: "lines", maxVotes: "number", duration: "duration", keep: "switch" }, start: { choices: [], maxVotes: 1, duration: DAY } },
    editSettings: { emoji: "⚙️", fields: {
        welcome: "long", welcomePseudo: "short", voiceName: "short", xp: "xp", levelMessage: "long", birthdayMessage: "long", welcomeImage: "image", welcomeDesign: "design", welcomeColor: "color", welcomeTextColor: "color",
        rankImage: "image", rankColors: "colors", rankOverlayColor: "color", rankOverlayOpacity: "opacity", keep: "switch"
    } },
    createEmoji: { emoji: "😀", fields: { name: "plain", image: "image", keep: "switch" } },
    createEvent: { emoji: "📅", fields: { name: "short", description: "long", location: "short", image: "image" } },
}
/** Rangées comme on les cherche */
const GROUPS = { messages: ["sendMessage", "createGiveaway", "createPoll", "createEvent"], channels: ["decorate", "createChannel", "editChannel", "deleteChannel"], roles: ["createRole", "editRole", "deleteRole"], server: ["editServer", "editSettings", "createEmoji"] }
/** Champs moins courants, repliés tant qu'ils sont vides */
const MORE = {
    createChannel: ["topic", "slowmode", "userLimit", "access", "rolesAccess", "roles"], editChannel: ["topic", "parent", "place", "slowmode", "userLimit", "rolesAccess", "roles"],
    createRole: ["color2", "permissions", "hoist", "mentionable"], editRole: ["color2", "grant", "revoke"], sendMessage: ["image", "reactions", "pin"],
    editSettings: ["welcomeImage", "welcomeDesign", "welcomeColor", "welcomeTextColor", "rankImage", "rankColors", "rankOverlayColor", "rankOverlayOpacity"],
}
/** Sans eux, le bot refuse l'action */
const NEEDED = { decorate: ["style"], editChannel: ["target"], createChannel: ["name"], deleteChannel: ["target"], sendMessage: ["target"], editRole: ["target"], createRole: ["name"], deleteRole: ["target"], createEmoji: ["name", "image"], createEvent: ["name", "location"], createGiveaway: ["target"], createPoll: ["target", "question"] }
const isReady = (action) => (NEEDED[action.type] ?? []).every(name => action[name]) && ({
    decorate: () => action.style !== "emoji" || action.emoji, sendMessage: () => action.content || action.title || action.image,
    createGiveaway: () => action[PRIZES[action.prize]], createPoll: () => new Set(action.choices.map(choice => choice.trim()).filter(Boolean)).size > 1,
}[action.type]?.() ?? true)
const isFilled = (value) => Array.isArray(value) ? value.length > 0 : !!value || value === 0

/** Récompense d'un concours et le champ qui va avec */
const PRIZES = { xp: "amount", role: "role", custom: "gift" }
const LIMITS = { userLimit: [0, 99], winners: [1, 50], amount: [1, 1_000_000], maxVotes: [1, 5] }
/** Durées d'un concours ou d'un sondage, en minutes */
const DURATIONS = [30, 60, 180, 360, 720, DAY, 2 * DAY, 3 * DAY, 4 * DAY, 7 * DAY, 14 * DAY, 30 * DAY]
const SLOWMODES = [0, 5, 10, 30, 60, 300, 900, 3600, 21600]
/** Salons où l'on peut écrire, vocaux compris */
const WRITABLE = [0, 2, 5, 15]
const VOICE = [2, 13], KINDS = { text: 0, voice: 2, category: 4, announcement: 5, forum: 15, stage: 13 }
/** Permissions proposées, les plus courantes. Le bot accepte toutes celles de Discord */
const PERMISSIONS = ["ViewChannel", "SendMessages", "AddReactions", "AttachFiles", "EmbedLinks", "UseExternalEmojis", "CreatePublicThreads", "Connect", "Speak", "Stream", "PrioritySpeaker", "ChangeNickname", "CreateInstantInvite", "MentionEveryone", "ManageMessages", "ManageThreads", "ManageNicknames", "MuteMembers", "DeafenMembers", "MoveMembers", "ModerateMembers", "KickMembers", "BanMembers", "ManageEvents", "ManageGuildExpressions", "ManageChannels", "ManageRoles", "ManageGuild", "Administrator"]
/** Actions qui changent quelque chose d'existant : un champ vide n'y touche pas */
const EDITS = ["editServer", "editChannel", "editRole", "editSettings"]
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), byte => byte.toString(16).padStart(2, "0")).join("")

const permissionNames = (language) => PERMISSIONS.map(id => ({ id, name: language.startsWith("fr") ? FRENCH[id] : id.replace(/(?<=[a-z])(?=[A-Z])/g, " ") }))
const FRENCH = { ViewChannel: "Voir les salons", SendMessages: "Envoyer des messages", AddReactions: "Ajouter des réactions", AttachFiles: "Joindre des fichiers", EmbedLinks: "Intégrer des liens", UseExternalEmojis: "Emojis d'autres serveurs", CreatePublicThreads: "Créer des fils", Connect: "Se connecter en vocal", Speak: "Parler", Stream: "Partager son écran", PrioritySpeaker: "Voix prioritaire", ChangeNickname: "Changer son pseudo", CreateInstantInvite: "Créer une invitation", MentionEveryone: "Mentionner @everyone", ManageMessages: "Gérer les messages", ManageThreads: "Gérer les fils", ManageNicknames: "Gérer les pseudos", MuteMembers: "Rendre muet", DeafenMembers: "Mettre en sourdine", MoveMembers: "Déplacer des membres", ModerateMembers: "Exclure temporairement", KickMembers: "Expulser", BanMembers: "Bannir", ManageEvents: "Gérer les événements", ManageGuildExpressions: "Gérer les emojis", ManageChannels: "Gérer les salons", ManageRoles: "Gérer les rôles", ManageGuild: "Gérer le serveur", Administrator: "Administrateur" }

const ImageField = ({ guildId, label, value, onChange }) => {
    const { t } = useTranslation();
    const { busy, run } = useBot(guildId)
    const send = (event) => {
        const [file] = event.target.files
        event.target.value = ""
        if (!file) return
        if (file.size > MAX_FILE) return toast.error(t("dashboard.templates.fileTooBig"))
        const reader = new FileReader()
        reader.onload = async () => {
            const link = await run("uploadImage", { data: reader.result }, { quiet: true })
            if (link) onChange(link)
        }
        reader.readAsDataURL(file)
    }
    return (
        <div className="templateImage">
            {value && <img src={value} alt="" height="38" />}
            <Form.Control aria-label={label} placeholder="https://i.imgur.com/….png" value={value ?? ""} onChange={(event) => onChange(event.target.value.trim())} />
            <label className="cancelButton">{busy ? "…" : t("dashboard.templates.chooseFile")}<input type="file" hidden accept="image/png,image/jpeg,image/gif" disabled={busy} onChange={send} /></label>
        </div>
    )
}

/** Couleur : une valeur, ou une variable du template */
const ColorField = ({ label, value, onChange, colors = [], empty }) => (
    <div className="templateColor">
        {!value?.startsWith("var:") && <input type="color" aria-label={label} value={value || "#5865f2"} onChange={(event) => onChange(event.target.value)} />}
        {value ? <button type="button" className="cancelButton" onClick={() => onChange("")}>{value.startsWith("var:") ? `🔧 ${value.slice(4)}` : value} ✕</button> : <span>{empty}</span>}
        {!value && colors.length > 0 && <Form.Select aria-label={`🔧 ${label}`} value="" onChange={(event) => onChange(event.target.value)}><option value="">🔧</option>{colors.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Form.Select>}
    </div>
)

const ButtonsField = ({ value, onChange, roles }) => {
    const { t } = useTranslation();
    const update = (index, changes) => onChange(value.map((button, other) => other === index ? { ...button, ...changes } : button))
    return (<div className="templateButtons">
        {value.map((button, index) => <div key={index} className="templateButton">
            <Form.Control maxLength={80} aria-label={`${t("dashboard.templates.fields.emoji")} : ${button.label}`} placeholder="🎉" value={button.emoji ?? ""} onChange={(event) => update(index, { emoji: event.target.value.trim() || undefined })} />
            <Form.Control maxLength={80} aria-label={t("dashboard.templates.buttonLabel")} placeholder={t("dashboard.templates.buttonLabel")} value={button.label} onChange={(event) => update(index, { label: event.target.value })} />
            <Form.Select aria-label={t("dashboard.templates.fields.buttons")} value={"role" in button ? "role" : "link"} onChange={(event) => update(index, event.target.value === "role" ? { role: "", link: undefined } : { role: undefined, link: "" })}>
                <option value="link">{t("dashboard.templates.buttonLink")}</option><option value="role">{t("dashboard.templates.buttonRole")}</option>
            </Form.Select>
            {"role" in button ? <Picker label={t("dashboard.templates.varKinds.role")} placeholder={t("dashboard.templates.choose")} items={roles} value={button.role} onChange={(role) => update(index, { role: role ?? "" })} />
                : <Form.Control placeholder="https://" aria-label={t("dashboard.templates.buttonLink")} value={button.link ?? ""} onChange={(event) => update(index, { link: event.target.value.trim() })} />}
            <button type="button" className="cancelButton" aria-label={`${t("dashboard.recurrents.delete")} : ${button.label}`} onClick={() => onChange(value.filter((_, other) => other !== index))}>✕</button>
        </div>)}
        {value.length < 10 && <button type="button" className="cancelButton" onClick={() => onChange([...value, { label: "", link: "" }])}>➕ {t("dashboard.templates.addButton")}</button>}
    </div>)
}

/** Nombre entier. Vide : null */
const NumberField = ({ label, value, limits: [min, max], onChange }) => <Form.Control type="number" min={min} max={max} aria-label={label} value={value ?? ""} onChange={(event) => onChange(event.target.value === "" ? null : Math.min(max, Math.max(min, Math.trunc(event.target.value))))} />

const Field = ({ kind, name, type, action, set, items, guildId }) => {
    const { t, i18n } = useTranslation();
    const empty = t(`dashboard.templates.${EDITS.includes(type) ? "unchanged" : "default"}`)
    const value = action[name], label = t([`dashboard.templates.fields.${type}.${name}`, `dashboard.templates.fields.${name}`])
    const choices = (list, translate, none) => (
        <Form.Select aria-label={label} value={value ?? ""} onChange={(event) => set({ [name]: event.target.value })}>
            {none && <option value="">{empty}</option>}
            {list.map(item => <option key={item} value={item}>{translate(item)}</option>)}
        </Form.Select>
    )
    const text = { "aria-label": label, value: value ?? "", onChange: (event) => set({ [name]: event.target.value }) }
    const pick = (list, placeholder = t("dashboard.templates.choose")) => <Picker label={label} placeholder={placeholder} items={list} value={value} onChange={(id) => set({ [name]: id })} />

    if (kind === "switch") return <Form.Check type="switch" id={`${action.id}-${name}`} label={label} checked={!!value} onChange={() => set({ [name]: !value })} />
    if (kind === "emoji" && action.style === "reverse") return null
    // seulement ce qui a un sens : la deuxième couleur après la première, l'accès des rôles une fois les rôles choisis, les places d'un vocal
    if (name === "color2" && !action.color || name === "rolesAccess" && !action.roles?.length) return null
    if (Object.values(PRIZES).includes(name) && type === "createGiveaway" && PRIZES[action.prize] !== name) return null
    const channelType = type === "createChannel" ? KINDS[action.kind] : items.channels.find(({ id }) => id === action.target)?.type
    if (name === "userLimit" && !VOICE.includes(channelType) || ["topic", "slowmode", "parent"].includes(name) && channelType === 4 || name === "topic" && VOICE.includes(channelType)) return null

    const control = {
        short: () => <VariableField variables={{ welcomePseudo: "nickname", voiceName: "voice" }[name] ?? "message"} maxLength={{ topic: 1024, nickname: 32, welcomePseudo: 32, question: 240, gift: 200, title: 200 }[name] ?? 100} {...text} />,
        long: () => <VariableField variables={{ welcome: "welcome", levelMessage: "level", birthdayMessage: "birthday" }[name] ?? "message"} as="textarea" rows={3} maxLength={name === "birthdayMessage" ? 1000 : { createEvent: 1000, createGiveaway: 1000, editSettings: 1800 }[type] ?? (/\{step:/i.test(value) ? 4000 : 2000)} {...text} />,
        plain: () => <Form.Control maxLength={32} {...text} onChange={(event) => set({ [name]: event.target.value.replace(/\W/g, "") })} />,
        emoji: () => <Form.Control maxLength={20} {...text} />,
        link: () => <Form.Control placeholder="https://" {...text} onChange={(event) => set({ [name]: event.target.value.trim() })} />,
        image: () => <ImageField guildId={guildId} label={label} value={value} onChange={(link) => set({ [name]: link })} />,
        color: () => <ColorField label={label} value={value} colors={items.colors} empty={empty} onChange={(color) => set({ [name]: color, ...(name === "color" && !color && { color2: "" }) })} />,
        colors: () => <div className="templateButtons">{[...value ?? [], ""].slice(0, 5).map((color, index, list) => <ColorField key={index} label={`${label} ${index + 1}`} value={color} colors={items.colors} empty={index ? t("dashboard.templates.addColor") : empty} onChange={(next) => set({ [name]: list.map((other, at) => at === index ? next : other).filter(Boolean) })} />)}</div>,
        // non contrôlé : l'espace tapé entre deux emojis ne doit pas disparaître
        emojis: () => <Form.Control aria-label={label} placeholder="👍 👎" defaultValue={(value ?? []).join(" ")} onChange={(event) => set({ [name]: [...new Set(event.target.value.split(/\s+/).filter(Boolean))].slice(0, 20) })} />,
        design: () => <Form.Select aria-label={label} value={value ?? ""} onChange={(event) => set({ [name]: event.target.value === "" ? null : Number(event.target.value) })}><option value="">{empty}</option><option value={-1}>⛔️ {t("dashboard.welcome.guild.dontsendcard")}</option>{[0, 1, 2, 3].map(theme => <option key={theme} value={theme}>🃏 {t("dashboard.welcome.guild.theme")} {theme + 1}</option>)}</Form.Select>,
        opacity: () => <Form.Select aria-label={label} value={value ?? ""} onChange={(event) => set({ [name]: event.target.value === "" ? null : Number(event.target.value) })}><option value="">{empty}</option>{Array.from({ length: 11 }, (_, step) => step / 10).map(part => <option key={part} value={part}>{Math.round(part * 100)} %</option>)}</Form.Select>,
        buttons: () => <ButtonsField value={value ?? []} roles={items.roles} onChange={(buttons) => set({ buttons })} />,
        roles: () => <div className="channelExcluded"><MultiPicker label={label} items={items.roles} values={value ?? []} onChange={(roles) => set({ roles, rolesAccess: roles.length ? action.rolesAccess || "open" : "" })} /></div>,
        permissions: () => <div className="channelExcluded"><MultiPicker label={label} items={permissionNames(i18n.language)} values={value ?? []} onChange={(names) => set({ [name]: names })} /></div>,
        place: () => choices(["top", "bottom"], (item) => t(`dashboard.templates.places.${item}`), true),
        number: () => <NumberField label={label} value={value} limits={LIMITS[name]} onChange={(number) => set({ [name]: number })} />,
        prize: () => choices(Object.keys(PRIZES), (item) => t(`dashboard.templates.prizes.${item}`)),
        lines: () => <Form.Control as="textarea" rows={3} aria-label={label} value={(value ?? []).join("\n")} onChange={(event) => set({ [name]: event.target.value.split("\n").slice(0, 5).map(line => line.slice(0, 100)) })} />,
        duration: () => <Form.Select aria-label={label} value={value ?? ""} onChange={(event) => set({ [name]: event.target.value === "" ? null : Number(event.target.value) })}>
            {type === "createPoll" && <option value="">{t("dashboard.templates.noLimit")}</option>}
            {DURATIONS.map(minutes => <option key={minutes} value={minutes}>{minutes < 60 ? `${minutes} min` : minutes < DAY ? `${minutes / 60} h` : t("dashboard.templates.days", { count: minutes / DAY })}</option>)}
        </Form.Select>,
        xp: () => <Form.Select aria-label={label} value={value ?? ""} onChange={(event) => set({ [name]: event.target.value === "" ? null : Number(event.target.value) })}><option value="">{empty}</option>{[0.5, 1, 1.5, 2, 2.5, 3].map(times => <option key={times} value={times}>×{times}</option>)}</Form.Select>,
        style: () => choices(["emoji", "reverse"], (item) => t(`dashboard.templates.styles.${item}`)),
        kind: () => choices(Object.keys(KINDS), (item) => t(`dashboard.templates.kinds.${item}`)),
        access: () => choices(["open", "readonly", "hidden"], (item) => t(`dashboard.templates.access.${item}`), name === "access"),
        slowmode: () => <Form.Select aria-label={label} value={value ?? ""} onChange={(event) => set({ [name]: event.target.value === "" ? null : Number(event.target.value) })}>
            <option value="">{t("dashboard.templates.unchanged")}</option>
            {SLOWMODES.map(seconds => <option key={seconds} value={seconds}>{seconds < 60 ? `${seconds} s` : seconds < 3600 ? `${seconds / 60} min` : `${seconds / 3600} h`}</option>)}
        </Form.Select>,
        channel: () => pick(items.channels),
        text: () => pick(items.channels.filter(({ type }) => type === undefined || WRITABLE.includes(type))),
        category: () => pick(items.channels.filter(({ type }) => type === undefined || CATEGORY.includes(type)), empty),
        role: () => pick(items.roles),
        exclude: () => <div className="channelExcluded"><MultiPicker label={label} items={items.channels.filter(({ id }) => !id.startsWith("new:"))} values={value ?? []} onChange={(exclude) => set({ exclude })} /></div>,
    }[kind]()

    return <div className={["long", "lines", "image", "exclude", "roles", "permissions", "buttons", "colors"].includes(kind) ? "templateField wide" : "templateField"}><span>{label}</span>{control}</div>
}

/** Ce que fait l'action, sans l'ouvrir : où, puis quoi */
const Summary = ({ action, items, own }) => {
    const { t } = useTranslation(), { type, target, name, title, question, content, nickname, style, emoji, xp } = action
    const fill = (text) => text.replace(/\{(\w+)\}/g, (found, key) => own[key.toLowerCase()] || found)
    // « ✨ salon (template) » dans les listes : ici, le nom suffit
    const where = target && [...items.channels, ...items.roles].find(({ id }) => id === target)?.name.replace(/^✨ (.*) \(.*\)$/, "$1")
    const text = type === "decorate" ? `${style === "emoji" ? fill(emoji ?? "") : ""} ${t(`dashboard.templates.styles.${style}`)}` : name || title || question || content || nickname
    const changed = Object.keys(TYPES[type].fields).filter(field => field !== "target" && isFilled(action[field])).map(field => field === "xp" ? `XP ×${xp}` : t([`dashboard.templates.fields.${type}.${field}`, `dashboard.templates.fields.${field}`]))
    return <small>{where && <b>{where}</b>} {text ? fill(text).split("\n")[0] : changed.join(", ")}</small>
}

/** Une ligne par action, une seule ouverte à la fois. `offset` : les numéros continuent d'une liste à l'autre, le bot s'en sert pour dire quelle action il refuse */
const ActionList = ({ actions, onChange, max, offset = 0, opened, setOpened, own, ...shared }) => {
    const { t } = useTranslation();
    const [adding, setAdding] = useState(!actions.length)
    const dragged = useRef(null)
    const update = (index, changes) => onChange(actions.map((action, other) => other === index ? { ...action, ...changes } : action))
    const move = (from, to) => { const list = [...actions]; list.splice(to, 0, ...list.splice(from, 1)); onChange(list) }
    const add = (action, index = actions.length) => { const id = newId(); onChange([...actions.slice(0, index), { ...action, id }, ...actions.slice(index)]); setOpened(id); setAdding(false) }

    return (<>
        {actions.length > 0 && <ol className="tplActions">{actions.map((action, index) => {
            const { emoji, fields, danger } = TYPES[action.type], title = t(`dashboard.templates.types.${action.type}`), open = opened === action.id
            const names = Object.keys(fields).filter(name => name !== "keep" || !shared.ending), more = names.filter(name => MORE[action.type]?.includes(name))
            const field = (name) => <Field key={name} {...shared} name={name} kind={fields[name]} type={action.type} action={action} set={(changes) => update(index, changes)} />
            return (
                <li key={action.id} className={open ? "open" : ""} draggable={!open} onDragStart={() => { dragged.current = index }} onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => { event.preventDefault(); if (dragged.current !== null && dragged.current !== index) move(dragged.current, index); dragged.current = null }}>
                    <button type="button" className="tplActionRow" aria-expanded={open} onClick={() => setOpened(open ? null : action.id)}>
                        <span className="tplActionIcon" aria-hidden="true">{emoji}</span>
                        <span className="tplActionText"><strong>{title}</strong>{!open && <Summary action={action} items={shared.items} own={own} />}</span>
                        {!isReady(action) && <span className="tplTodo">{t("dashboard.templates.todo")}</span>}
                        <span className="tplNumber">{offset + index + 1}</span>
                    </button>
                    {open && <div className="tplActionBody">
                        {danger && <p className="tplDanger">⚠️ {t(`dashboard.templates.danger.${action.type}`)}</p>}
                        <div className="templateFields">{names.filter(name => !more.includes(name)).map(field)}</div>
                        {more.length > 0 && <details open={more.some(name => isFilled(action[name])) || undefined}><summary>{t("dashboard.templates.more")}</summary><div className="templateFields">{more.map(field)}</div></details>}
                        <div className="tplActionTools">
                            <button type="button" disabled={!index} onClick={() => move(index, index - 1)}>↑ {t("dashboard.templates.up")}</button>
                            <button type="button" disabled={index === actions.length - 1} onClick={() => move(index, index + 1)}>↓ {t("dashboard.templates.down")}</button>
                            {actions.length < max && <button type="button" onClick={() => add(action, index + 1)}>{t("dashboard.templates.copy")}</button>}
                            <button type="button" className="danger" onClick={() => onChange(actions.filter(other => other !== action))}>{t("dashboard.recurrents.delete")}</button>
                        </div>
                    </div>}
                </li>
            )
        })}</ol>}
        {actions.length < max && (adding ? <div className="tplPalette">{Object.entries(GROUPS).map(([group, types]) => <div key={group}>
            <h6>{t(`dashboard.templates.palette.${group}`)}</h6>
            {types.map(type => <button type="button" key={type} onClick={() => add({ type, ...TYPES[type].start })}><span aria-hidden="true">{TYPES[type].emoji}</span>{t(`dashboard.templates.types.${type}`)}</button>)}
        </div>)}</div> : <button type="button" className="tplAdd" onClick={() => setAdding(true)}>＋ {t("dashboard.templates.addAction")}</button>)}
    </>)
}

/** Salons et rôles du serveur, puis ceux que les templates créent (« new:<id de l'action> ») et les variables du template (« var:<nom> ») */
export const targets = (guildId, channels, roles, templates, vars) => {
    const own = (kind) => vars.filter(item => item.kind === kind && item.name).map(({ name, value }) => ({ id: `var:${name}`, name: `🔧 ${name}`, type: kind === "channel" ? channels.find(({ id }) => id === value)?.type : undefined }))
    const made = (type) => templates.flatMap(({ name: from, actions, steps = [], endActions }) => [...actions, ...steps.flatMap(({ actions }) => actions), ...endActions].filter(action => action.type === type).map(({ id, name, kind }) => ({ id: `new:${id}`, name: `✨ ${name || "?"} (${from || "…"})`, type: KINDS[kind] })))
    return { channels: [...own("channel"), ...channels, ...made("createChannel")], roles: [...own("role"), ...usableRoles(roles, guildId), ...made("createRole")], colors: own("color"), real: { channels, roles: usableRoles(roles, guildId) } }
}

const isMissing = ({ kind, value }) => kind !== "text" && !value
/** Une valeur réglée ici sert partout dans le template. `label` et `hint` viennent d'un modèle ou d'un fichier importé */
const Variables = ({ vars, onChange, items }) => {
    const { t } = useTranslation();
    const update = (index, changes) => onChange(vars.map((item, other) => other === index ? { ...item, ...changes } : item))
    return (<>
        <p className="hint">{t("dashboard.templates.variablesHint")}</p>
        {vars.map((item, index) => {
            const { name, kind, value, label, hint } = item, text = label || name || t("dashboard.templates.variableValue")
            return <div key={index} className={isMissing(item) ? "templateVariable missing" : "templateVariable"}>
                <Form.Control maxLength={20} aria-label={t("dashboard.templates.variableName")} placeholder={t("dashboard.templates.variableName")} value={name} onChange={(event) => update(index, { name: event.target.value.normalize("NFD").replace(/\W/g, "") })} />
                <Form.Select aria-label={`${t("dashboard.templates.fields.kind")} : ${name}`} value={kind} onChange={(event) => update(index, { kind: event.target.value, value: "" })}>{["text", "channel", "role", "color"].map(kind => <option key={kind} value={kind}>{t(`dashboard.templates.varKinds.${kind}`)}</option>)}</Form.Select>
                {kind === "text" ? <Form.Control maxLength={1000} aria-label={text} placeholder={text} value={value} onChange={(event) => update(index, { value: event.target.value })} />
                    : kind === "color" ? <ColorField label={text} value={value} empty={t("dashboard.templates.choose")} onChange={(value) => update(index, { value })} />
                        : <Picker label={text} placeholder={t("dashboard.templates.choose")} items={items.real[`${kind}s`]} value={value} onChange={(id) => update(index, { value: id ?? "" })} />}
                <button type="button" className="cancelButton" aria-label={`${t("dashboard.recurrents.delete")} : ${name}`} onClick={() => onChange(vars.filter((_, other) => other !== index))}>✕</button>
                {(label || hint && !value) && <small>{label || `${t("dashboard.templates.was")} ${hint}`}</small>}
            </div>
        })}
        {vars.length < MAX_VARS && <button type="button" className="cancelButton templateAdd" onClick={() => onChange([...vars, { name: "", kind: "text", value: "" }])}>➕ {t("dashboard.templates.addVariable")}</button>}
    </>)
}

/** Quand part une étape : à une date si le template en a une, sinon un délai après son lancement */
const StepDate = ({ startAt, step, onChange }) => {
    const { t } = useTranslation(), after = afterOf(step, startAt), move = (minutes) => onChange(step.at ? { at: atOf(minutes, startAt) } : { after: minutes })
    if (startAt) {
        const start = toField(startAt)
        return <label className="templateField"><span>{t("dashboard.templates.stepAt")}</span><Form.Control type="datetime-local" min={start} value={addMinutes(start, after)} onChange={(event) => event.target.value && move(Math.min(366 * DAY, Math.max(0, between(start, event.target.value))))} /></label>
    }
    const parts = { days: Math.floor(after / DAY), hours: Math.floor(after % DAY / 60), minutes: after % 60 }, max = { days: 365, hours: 23, minutes: 59 }
    const set = (name) => (value) => { const next = { ...parts, [name]: value ?? 0 }; move(next.days * DAY + next.hours * 60 + next.minutes) }
    const how = <Form.Select aria-label={t("dashboard.templates.stepWhen")} value={step.at ? "at" : "after"} onChange={(event) => onChange(event.target.value === "at" ? { at: atOf(after), after: undefined } : { after, at: undefined })}>
        <option value="after">{t("dashboard.templates.stepAfter")}</option><option value="at">{t("dashboard.templates.stepClock")}</option>
    </Form.Select>
    if (step.at) return <div className="templateField">{how}<div className="templateDelay">
        <label>{t("dashboard.templates.day")} <NumberField label={t("dashboard.templates.day")} value={step.at.day} limits={[1, 367]} onChange={(day) => onChange({ at: { ...step.at, day: day ?? 1 } })} /></label>
        <Form.Control type="time" aria-label={t("dashboard.templates.time")} value={step.at.time} onChange={(event) => event.target.value && onChange({ at: { ...step.at, time: event.target.value } })} />
    </div></div>
    return <div className="templateField">{how}<div className="templateDelay">
        {Object.keys(parts).map(name => <label key={name}><NumberField label={t(`dashboard.templates.delays.${name}`)} value={parts[name]} limits={[0, max[name]]} onChange={set(name)} /> {t(`dashboard.templates.delays.${name}`)}</label>)}
    </div></div>
}

/** Une étape : sa date, sa répétition */
const StepSettings = ({ step, template, onChange }) => {
    const { t } = useTranslation(), { offset } = useMoments(), { repeat, times } = step
    return (<>
        <div className="templateFields">
            <StepDate startAt={template.startAt} step={step} onChange={onChange} />
            <label className="templateField"><span>{t("dashboard.templates.repeat")}</span><Form.Select value={repeat ?? ""} onChange={(event) => onChange({ repeat: event.target.value || undefined, ...(!event.target.value && { times: undefined }) })}>
                <option value="">{t("dashboard.templates.repeats.NEVER")}</option>
                {["DAY", "WEEK"].map(period => <option key={period} value={period}>{t(`dashboard.templates.repeats.${period}`)}</option>)}
            </Form.Select></label>
            {repeat && <div className="templateField"><span>{t("dashboard.templates.times")}</span><NumberField label={t("dashboard.templates.times")} value={times} limits={[1, 366]} onChange={(times) => onChange({ times })} /></div>}
        </div>
        {template.startAt && <p className="hint">{offset(afterOf(step, template.startAt))}{template.repeat && `, ${t(`dashboard.templates.repeats.${template.repeat}`).toLowerCase()}. ${t("dashboard.templates.follows")}`}</p>}
        {repeat && <p className="hint">{t("dashboard.templates.repeatHint")}</p>}
    </>)
}

const Dates = ({ draft: { startAt, endAt, repeat, enabled }, set }) => {
    const { t } = useTranslation();
    return (<>
        <div className="templateFields">
            <label className="templateField"><span>{t("dashboard.templates.startAt")}</span><Form.Control type="datetime-local" value={toField(startAt)} onChange={(event) => set({ startAt: fromField(event.target.value), ...(!event.target.value && { enabled: false, repeat: null }) })} /></label>
            <label className="templateField"><span>{t("dashboard.templates.endAt")}</span><Form.Control type="datetime-local" value={toField(endAt)} onChange={(event) => set({ endAt: fromField(event.target.value), ...(!event.target.value && { repeat: null }) })} /></label>
            <label className="templateField"><span>{t("dashboard.templates.repeat")}</span><Form.Select disabled={!startAt || !endAt} value={repeat ?? ""} onChange={(event) => set({ repeat: event.target.value || null })}>
                <option value="">{t("dashboard.templates.repeats.NEVER")}</option>
                {["WEEK", "MONTH", "YEAR"].map(period => <option key={period} value={period}>{t(`dashboard.templates.repeats.${period}`)}</option>)}
            </Form.Select></label>
        </div>
        <div className="tplSwitch"><Form.Check type="switch" id="templateEnabled" label={t("dashboard.templates.enabled")} disabled={!startAt} checked={enabled} onChange={() => set({ enabled: !enabled })} />
            <p className="hint">{t(startAt ? `dashboard.templates.${enabled ? "enabledHint" : "disabledHint"}` : "dashboard.templates.noDateHint")}</p></div>
        <p className="hint">{t(endAt ? "dashboard.templates.endHint" : "dashboard.templates.noEndHint")}</p>
    </>)
}

/** Un moment de la ligne du temps */
const Moment = ({ active, onClick, when, title, todo, dot = true }) => (
    <button type="button" className={dot ? "tplMoment dot" : "tplMoment"} aria-current={active || undefined} onClick={onClick}>
        <strong>{title}</strong>{when && <small>{when}</small>}{todo > 0 && <span className="tplTodo" title={String(todo)}>{todo}</span>}
    </button>
)

/** À gauche le déroulé du template, à droite le moment choisi : un seul à la fois */
export const Editor = ({ draft, setDraft, busy, onSave, onCancel, ...shared }) => {
    const { t } = useTranslation(), { moment } = useMoments(), examples = useContext(VariableExamples)
    const set = (changes) => setDraft({ ...draft, ...changes })
    const { _id, startAt, endAt, repeat, vars, actions, steps, endActions } = draft, { items, guildId } = shared
    const missing = vars.filter(isMissing).length
    // un modèle s'ouvre sur ce qu'il donne, un import sur ce qui manque
    const [view, setView] = useState(missing ? "vars" : _id ? "start" : actions.length ? "preview" : "dates")
    const [opened, setOpened] = useState(null)
    const [leaving, setLeaving] = useState(false)
    const initial = useRef(JSON.stringify(draft)), panel = useRef(null)
    useEffect(() => {
        panel.current?.closest(".config")?.scrollTo({ top: 0 })
        // téléphone : la ligne du temps défile, le moment choisi reste visible
        const nav = panel.current?.querySelector(".tplNav"), chosen = nav?.querySelector("[aria-current]")
        if (chosen) nav.scrollTo({ left: chosen.offsetLeft - 60, behavior: "smooth" })
    }, [view])

    const own = Object.fromEntries(vars.filter(({ name, value }) => name && value).map(({ name, kind, value }) => [name.toLowerCase(), kind === "channel" || kind === "role" ? `${kind === "role" ? "@" : "#"}${items.real[`${kind}s`].find(({ id }) => id === value)?.name ?? "?"}` : value]))
    const step = steps.find(({ id }) => id === view), stepsEnd = steps.reduce((total, { actions }) => total + actions.length, actions.length)
    const setStep = (changes) => set({ steps: steps.map(other => other === step ? { ...step, ...changes } : other) })
    const todo = (list) => list.filter(action => !isReady(action)).length
    const addStep = () => { const id = newId(); set({ steps: [...steps, { id, after: DAY, actions: [] }] }); setView(id) }
    const nameOf = ({ actions: [first], repeat, times, ...step }) => `${first ? `${TYPES[first.type].emoji} ${first.title || t(`dashboard.templates.types.${first.type}`)}` : t("dashboard.templates.step")}${repeat && times ? ` ×${times}` : ""}`.replace(/\{(\w+)\}/g, (found, key) => ({ step: 1, year: (stepDate(startAt, afterOf(step, startAt)) ?? new Date()).getFullYear(), ...own })[key.toLowerCase()] || found)

    /** Le bot a refusé l'action n° 12 : on l'ouvre */
    const showError = (error) => {
        const number = Number(String(error.message).split(":")[1])
        const [place, action] = [["start", actions], ...steps.map(({ id, actions }) => [id, actions]), ["end", endActions]].flatMap(([place, list]) => list.map(action => [place, action]))[number - 1] ?? []
        if (action) { setView(place); setOpened(action.id) }
    }
    const list = (at, props) => <VariableExamples.Provider value={{ ...examples, own, ...(at && { date: new Date(at) }) }}><ActionList key={view} {...shared} own={own} opened={opened} setOpened={setOpened} {...props} /></VariableExamples.Provider>
    const go = (id, props) => <Moment key={id} active={view === id} onClick={() => setView(id)} {...props} />
    const leave = () => JSON.stringify(draft) === initial.current ? onCancel() : setLeaving(true)

    const panels = {
        dates: () => <><h5>{t("dashboard.templates.dates")}</h5><Dates draft={draft} set={set} /></>,
        vars: () => <><h5>{t("dashboard.templates.variables")}</h5><Variables vars={vars} onChange={(vars) => set({ vars })} items={items} /></>,
        start: () => <><h5>{t("dashboard.templates.actions")}</h5><p className="hint">{t("dashboard.templates.actionsHint")}</p>{list(startAt, { max: MAX_ACTIONS, actions, onChange: (actions) => set({ actions }) })}</>,
        end: () => <><h5>{t("dashboard.templates.endActions")}</h5><p className="hint">{t("dashboard.templates.endActionsHint")}</p>{list(endAt, { ending: true, offset: stepsEnd, max: MAX_END, actions: endActions, onChange: (endActions) => set({ endActions }) })}</>,
        preview: () => <><h5>{t("dashboard.templates.preview")}</h5><TemplatePreview guildId={guildId} source={{ template: draft }} template={draft} onError={showError} /></>,
    }
    const showStep = () => <>
        <div className="tplPanelHead"><h5>{t("dashboard.templates.step")}</h5><button type="button" className="tplQuiet danger" onClick={() => { set({ steps: steps.filter(other => other !== step) }); setView("start") }}>{t("dashboard.templates.removeStep")}</button></div>
        <StepSettings step={step} template={draft} onChange={setStep} />
        {list(stepDate(startAt, afterOf(step, startAt)), { offset: steps.slice(0, steps.indexOf(step)).reduce((total, { actions }) => total + actions.length, actions.length), max: MAX_END, actions: step.actions, onChange: (actions) => setStep({ actions }) })}
    </>

    return (<div className="tplEditor" style={tintOf(draft)} ref={panel}>
        <div className="tplBar">
            <button type="button" className="tplQuiet" onClick={leave}>← {t("dashboard.templates.back")}</button>
            <Form.Control maxLength={50} aria-label={t("dashboard.templates.name")} placeholder={t("dashboard.templates.name")} value={draft.name} onChange={(event) => set({ name: event.target.value })} />
            <button type="button" className="saveButton" disabled={busy || !draft.name.trim()} onClick={() => onSave(showError)}>{t("dashboard.save")}</button>
        </div>
        {leaving && <div className="tplAsk" role="alert"><p>{t("dashboard.templates.leave")}</p><div>
            <button type="button" className="saveButton" onClick={onCancel}>{t("dashboard.templates.leaveYes")}</button><button type="button" className="cancelButton" onClick={() => setLeaving(false)}>{t("dashboard.templates.leaveNo")}</button>
        </div></div>}
        <div className="tplLayout">
            <nav className="tplNav" aria-label={t("dashboard.templates.timeline")}>
                {go("preview", { dot: false, title: `👁️ ${t("dashboard.templates.preview")}` })}
                {go("dates", { dot: false, title: `📅 ${t("dashboard.templates.dates")}`, when: repeat ? t(`dashboard.templates.repeats.${repeat}`) : null })}
                {go("vars", { dot: false, title: `🔧 ${t("dashboard.templates.variables")}`, todo: missing })}
                <div className="tplRail">
                    {go("start", { title: t("dashboard.templates.actions"), when: startAt ? moment(startAt) : t("dashboard.templates.byHand"), todo: todo(actions) })}
                    {[...steps].sort((a, b) => afterOf(a, startAt) - afterOf(b, startAt)).map(item => go(item.id, { title: nameOf(item), when: `${moment(startAt, item)}${item.repeat ? `, ${t("dashboard.templates.then")} ${t(`dashboard.templates.repeats.${item.repeat}`).toLowerCase()}` : ""}`, todo: todo(item.actions) || +!item.actions.length }))}
                    {steps.length < MAX_STEPS && <button type="button" className="tplAddStep" onClick={addStep}>＋ {t("dashboard.templates.addStep")}</button>}
                    {go("end", { title: t("dashboard.templates.endActions"), when: endAt ? moment(endAt) : t("dashboard.templates.byHand"), todo: todo(endActions) })}
                </div>
            </nav>
            <section className="tplPanel recurrentForm">{step ? showStep() : (panels[view] ?? panels.start)()}</section>
        </div>
    </div>)
}
