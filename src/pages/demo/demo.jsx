import "./_demo.css";
import { memo, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next";
import { io } from "socket.io-client";
import Avatar from "../../components/avatar/avatar";
import { avatarUrl } from "./avatar";
import { LEVEL_XP, STATIONS } from "./commands";
import { Composer, read } from "./composer";
import { Button, Buttons, Card } from "./parts";
import { Voice } from "./voice";

const SAVED = "demo"
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? {} } catch { return {} } }

/** La personne connectée au site garde son nom et son avatar, les autres en reçoivent un */
const whoAmI = () => {
    const { id, avatar, username, global_name } = load("user"), saved = load(SAVED)
    return {
        name: saved.name || (global_name || username || `Wumpus ${Math.floor(Math.random() * 9000) + 1000}`).slice(0, 20),
        avatar: avatar ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.webp` : String(Math.floor(Math.random() * 6)),
    }
}

const Icon = ({ path }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
const MIC = "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"
const ICONS = { text: "M4 9h16M3 15h16M10 3 8 21M16 3l-2 18", voice: "M11 5 6 9H3v6h3l5 4V5zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12", mic: MIC, muted: `${MIC}M3 3l18 18`, leave: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9", people: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.8M16 4.2a3.5 3.5 0 0 1 0 6.6" }

/** Un message ; les réponses du bot gardent leur état, donc ne sont jamais redessinées */
const Message = memo(({ author, command, content, at }) => {
    const { i18n } = useTranslation();
    return (
        <li className="message">
            {author ? <img src={avatarUrl(author.avatar)} alt="" width="40" height="40" /> : <Avatar classElement="messageAvatar" width="40" height="40" />}
            <div>
                {command && <p className="usedBy">{command.name} · <b>/{command.used}</b></p>}
                <p className="author"><strong className={author ? "" : "bot"}>{author?.name ?? "Bouns'Bot"}</strong>{!author && <i>APP</i>}<time dateTime={new Date(at).toISOString()}>{new Date(at).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" })}</time></p>
                <div className="content">{content}</div>
            </div>
        </li>
    )
})

const Channel = ({ hidden, messages, children }) => {
    const root = useRef(null), follow = useRef(true)
    useEffect(() => { if (!hidden && follow.current) root.current.scrollTop = root.current.scrollHeight }, [messages, hidden])
    return <div className="messages" ref={root} hidden={hidden} onScroll={({ currentTarget }) => { follow.current = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight < 80 }}>
        <ol aria-live="polite">{children}{messages.map(message => <Message key={message.id} {...message} />)}</ol>
    </div>
}

let lastId = 0
const entry = (values) => ({ id: `local-${++lastId}`, at: Date.now(), ...values })

const Demo = () => {
    const { t } = useTranslation();
    const [me, setMe] = useState(whoAmI)
    const [channel, setChannel] = useState("commands")
    const [messages, setMessages] = useState({ commands: [], ticket: null })
    const [chat, setChat] = useState([])
    const [unread, setUnread] = useState(false)
    const [xp, setXp] = useState(20)
    const [start] = useState(Date.now)
    const [error, setError] = useState(null)
    const [state, setState] = useState("connecting")
    const [myId, setMyId] = useState(null)
    const [people, setPeople] = useState({ online: 0, voice: [] })
    const [typing, setTyping] = useState({})
    const [speaking, setSpeaking] = useState([])
    const [joined, setJoined] = useState(false)
    const [muted, setMuted] = useState(true)
    const [radio, setRadio] = useState({ station: 0, volume: 25, playing: true })

    const socket = useRef(null), voice = useRef(null), audio = useRef(null), timers = useRef([]), lastTyping = useRef(0), heard = useRef(new Map())
    // ce que les réponses du serveur et les minuteurs lisent, toujours à jour
    const now = useRef({})
    now.current = { me, channel, joined, muted }

    useEffect(() => {
        voice.current = new Voice()
        audio.current = new Audio()
        const connection = socket.current = io(`${import.meta.env.VITE_HOSTNAME_BACKEND}/demo`, {
            transports: ["websocket", "polling"], tryAllTransports: true,
            auth: (send) => send(now.current.me),
        })
        connection.on("welcome", ({ id, name, messages, people }) => {
            setState("online")
            setMyId(id)
            setMe(me => ({ ...me, name }))
            setChat(messages)
            setPeople(people)
            // connexion perdue puis revenue : on reprend sa place en vocal
            if (now.current.joined) connection.emit("voice", { joined: true, muted: now.current.muted })
        })
        connection.on("full", () => setState("full"))
        connection.on("connect_error", () => setState("offline"))
        connection.on("disconnect", () => setState(state => state === "full" ? state : "offline"))
        connection.on("people", (next) => setPeople(before => {
            if (now.current.joined && next.voice.length !== before.voice.length) voice.current.chime(next.voice.length > before.voice.length)
            return next
        }))
        connection.on("chat", (message) => {
            setChat(chat => [...chat, message].slice(-100))
            setTyping(({ [message.author.id]: _, ...typing }) => typing)
            if (now.current.channel !== "chat") setUnread(true)
        })
        connection.on("typing", ({ id, name }) => setTyping(typing => ({ ...typing, [id]: { name, until: Date.now() + 4000 } })))
        connection.on("audio", (id, packet) => {
            heard.current.set(id, Date.now())
            voice.current.play(id, packet, connection.io.engine.transport.name === "websocket")
        })
        const clock = setInterval(() => {
            const talking = [...heard.current].filter(([, at]) => Date.now() - at < 300).map(([id]) => id)
            setSpeaking(before => before.join() === talking.join() ? before : talking)
            setTyping(typing => Object.values(typing).some(({ until }) => until < Date.now()) ? Object.fromEntries(Object.entries(typing).filter(([, { until }]) => until > Date.now())) : typing)
        }, 200)
        const running = timers.current

        return () => {
            clearInterval(clock)
            running.forEach(clearTimeout)
            connection.disconnect()
            voice.current.close()
            audio.current.pause()
            audio.current.removeAttribute("src")
        }
    }, [])

    // la radio ne joue qu'en vocal ; en pause, l'adresse est retirée pour ne plus rien télécharger
    useEffect(() => {
        const player = audio.current, source = STATIONS[radio.station][1]
        if (!joined || !radio.playing) {
            player.pause()
            player.removeAttribute("src")
            return
        }
        if (player.src !== source) player.src = source
        player.play().catch(error => { if (error.name !== "AbortError") say("commands", { content: `❌ ${t("demo.radio.broken", { name: STATIONS[radio.station][0] })}` }) })
    }, [joined, radio.playing, radio.station])
    useEffect(() => { audio.current.volume = radio.volume / 100 }, [radio.volume])

    const say = (where, values) => setMessages(messages => messages[where] ? { ...messages, [where]: [...messages[where], entry(values)].slice(-60) } : messages)
    const show = (name) => { setChannel(name); setError(null); if (name === "chat") setUnread(false) }

    const earn = () => {
        const next = xp + 15 + Math.floor(Math.random() * 11)
        setXp(next)
        if (Math.floor(next / LEVEL_XP) > Math.floor(xp / LEVEL_XP)) say("commands", { content: `🎉 ${t("demo.levelUp", { name: me.name, level: Math.floor(next / LEVEL_XP) + 1 })}` })
    }

    const closeTicket = () => { setMessages(messages => ({ ...messages, ticket: null })); show("commands") }
    const openTicket = () => {
        setMessages(messages => messages.ticket ? messages : { ...messages, ticket: [entry({ content: <Card title={`🎫 ${t("demo.ticket.open", { name: now.current.me.name })}`}><p>{t("demo.ticket.hello")}</p><Buttons><Button kind="danger" onClick={closeTicket}>🔒 {t("demo.ticket.close")}</Button></Buttons></Card> })] })
        show("ticket")
    }

    const rename = async (value) => {
        const name = value.slice(0, 20)
        const answer = await socket.current.timeout(4000).emitWithAck("name", name).catch(() => ({ name }))
        if (answer.error) return `❌ ${t(`demo.errors.${answer.error}`)}`
        setMe({ ...me, name: answer.name })
        localStorage.setItem(SAVED, JSON.stringify({ name: answer.name }))
        return `✅ ${t("demo.renamed", { name: answer.name })}`
    }

    const run = async (line) => {
        const { command, value } = read(line)
        show("commands")
        const used = { name: me.name, used: command?.name ?? line.slice(1, 30) }
        if (!command) return say("commands", { command: used, content: `❌ ${t("demo.unknown")}` })
        if (command.option?.required && !value) return say("commands", { command: used, content: `❌ ${t("demo.missing", { option: t(`demo.options.${command.option.name}`) })}` })

        const context = {
            t, me, xp, rename, openTicket,
            use: (name) => now.current.run(`/${name}`),
            clear: () => { setMessages(messages => ({ ...messages, commands: [] })); return `🧹 ${t("demo.cleared")}` },
            later: (delay, content) => timers.current.push(setTimeout(() => say("commands", { content: content() }), delay)),
            radio: { state: { ...radio, joined }, set: (values) => { setRadio(radio => ({ ...radio, ...values })); return { ...radio, ...values, joined } } },
        }
        const content = await command.run(context, value)
        say("commands", { command: used, content })
        earn()
    }
    now.current.run = run

    const send = async (line) => {
        setError(null)
        if (line.startsWith("/")) return run(line)
        if (channel !== "chat") {
            say(channel, { author: me, content: line })
            if (channel === "commands") earn()
            else if (messages.ticket.length === 1) timers.current.push(setTimeout(() => say("ticket", { content: t("demo.ticket.answer") }), 1500))
            return
        }
        const answer = await socket.current.timeout(5000).emitWithAck("chat", line).catch(() => ({ error: "OFFLINE" }))
        if (!answer.error) return
        setError(t(`demo.errors.${answer.error}`))
        return false
    }

    const sendTyping = () => {
        if (channel !== "chat" || Date.now() - lastTyping.current < 2500) return
        lastTyping.current = Date.now()
        socket.current.emit("typing")
    }

    const join = async () => {
        if (joined) return
        voice.current.open()
        const answer = await socket.current.timeout(4000).emitWithAck("voice", { joined: true, muted: true }).catch(() => ({}))
        if (answer.error) return setError(t(`demo.errors.${answer.error}`))
        voice.current.chime(true)
        setJoined(true)
        setRadio(radio => ({ ...radio, playing: true }))
    }
    const leave = () => {
        voice.current.stopMicrophone()
        voice.current.chime(false)
        socket.current.emit("voice", { joined: false })
        setJoined(false)
        setMuted(true)
    }
    const toggleMicrophone = async () => {
        setError(null)
        if (!muted) voice.current.stopMicrophone()
        else {
            try {
                await voice.current.startMicrophone((packet) => {
                    heard.current.set("me", Date.now())
                    // connexion coupée ou trop lente : on saute des paquets au lieu de prendre du retard
                    const { connected, io } = socket.current
                    if (connected && io.engine.writeBuffer.length < 12) socket.current.emit("audio", packet)
                })
            }
            catch (error) {
                console.warn("Microphone", error)
                return setError(t("demo.errors.MICROPHONE"))
            }
            // parti du vocal pendant que le navigateur demandait le micro
            if (!now.current.joined) return voice.current.stopMicrophone()
        }
        socket.current.emit("voice", { joined: true, muted: !muted })
        setMuted(!muted)
    }

    const names = { commands: t("demo.channels.commands"), chat: t("demo.channels.chat"), ticket: t("demo.channels.ticket") }
    const writers = Object.entries(typing).filter(([id]) => Number(id) !== myId).map(([, { name }]) => name)
    const seats = [...(joined ? [{ id: "me", ...me, muted }] : []), ...people.voice.filter(({ id }) => id !== myId)]

    return (
        <div className="demoPage">
            <div className="demo">
                <nav className="rail" aria-label="Discord">
                    <Link to="/" title="Bouns'Bot"><img src="/demo-icone/hub-icone.png" alt="Bouns'Bot" width="48" height="48" /></Link>
                    <hr />
                    <a href="https://discord.gg/KxedRVTutX" target="_blank" rel="noopener noreferrer" title={t("demo.support")}><img src="/demo-icone/bounsguild.png" alt={t("demo.support")} width="48" height="48" /></a>
                    <a href="https://github.com/FabienBounoir" target="_blank" rel="noopener noreferrer" title="GitHub"><img src="/demo-icone/github.png" alt="GitHub" width="48" height="48" /></a>
                </nav>

                <div className="channels">
                    <h1>{t("demo.title")}</h1>
                    <div className="channelList">
                        {Object.entries(names).filter(([name]) => name !== "ticket" || messages.ticket).map(([name, label]) => <button type="button" key={name} className={channel === name ? "active" : ""} aria-current={channel === name} onClick={() => show(name)}><Icon path={ICONS.text} />{label}{name === "chat" && unread && <i className="unread" aria-label={t("demo.unread")} />}</button>)}
                        <button type="button" className={joined ? "active" : ""} disabled={state !== "online"} onClick={join}><Icon path={ICONS.voice} />{t("demo.channels.voice")}</button>
                        <ul className="seats">
                            <li className={joined && radio.playing ? "speaking" : ""}><Avatar classElement="seatAvatar" width="24" height="24" />Bouns'Bot</li>
                            {seats.map(({ id, name, avatar, muted }) => <li key={id} className={speaking.includes(id) ? "speaking" : ""}><img src={avatarUrl(avatar)} alt="" width="24" height="24" /><span>{name}</span>{muted && <Icon path={ICONS.muted} />}</li>)}
                        </ul>
                    </div>
                    {joined && <div className="voicePanel">
                        <div><strong>{t("demo.connected")}</strong><small>📻 {STATIONS[radio.station][0]}</small></div>
                        <button type="button" className={muted ? "off" : ""} aria-pressed={!muted} aria-label={t(muted ? "demo.unmute" : "demo.mute")} title={t(muted ? "demo.unmute" : "demo.mute")} onClick={toggleMicrophone}><Icon path={ICONS[muted ? "muted" : "mic"]} /></button>
                        <button type="button" aria-label={t("demo.leave")} title={t("demo.leave")} onClick={leave}><Icon path={ICONS.leave} /></button>
                    </div>}
                    <div className="mePanel"><img src={avatarUrl(me.avatar)} alt="" width="32" height="32" /><div><strong>{me.name}</strong><small>{t("demo.level", { level: Math.floor(xp / LEVEL_XP) + 1 })}</small></div></div>
                </div>

                <section className="room" aria-label={names[channel]}>
                    <header><Icon path={ICONS.text} /><strong>{names[channel]}</strong><small>{t(`demo.topics.${channel}`)}</small><span className={`online ${state}`}><Icon path={ICONS.people} />{state === "online" ? people.online : t(`demo.states.${state}`)}</span></header>

                    <Channel hidden={channel !== "commands"} messages={messages.commands}>
                        <Message at={start} content={<Card title={`👋 ${t("demo.hello.title")}`}><p>{t("demo.hello.text")}</p><Buttons>{["help", "tictactoe", "giveaway", "rank", "ticket"].map(name => <Button key={name} kind={name === "help" ? "primary" : "secondary"} onClick={() => run(`/${name}`)}>/{name}</Button>)}</Buttons></Card>} />
                    </Channel>
                    <Channel hidden={channel !== "chat"} messages={chat.map(({ text, ...message }) => ({ ...message, content: text }))}>
                        <li className="roomNote">{t("demo.chatNote")}</li>
                    </Channel>
                    {messages.ticket && <Channel hidden={channel !== "ticket"} messages={messages.ticket} />}

                    <p className="typing" aria-live="polite">{channel === "chat" && writers.length > 0 && t("demo.typing", { count: writers.length, names: writers.slice(0, 3).join(", ") })}</p>
                    <Composer key={channel} channel={names[channel]} onSend={send} onTyping={sendTyping} error={error} />
                </section>
            </div>
        </div>
    )
}

export default Demo
