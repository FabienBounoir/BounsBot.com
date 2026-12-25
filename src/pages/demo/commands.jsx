import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next";
import { docsUrl } from "../../utils/docs";
import { avatarUrl } from "./avatar";
import { Chifumi, Hangman, Minesweeper, Pairs, Quiz, TicTacToe } from "./games";
import { Button, Buttons, Card } from "./parts";

/** Les radios du bot qui passent en https, avec les mêmes noms (src/sound/stations.js chez lui) */
export const STATIONS = [
    ["I Love Hits", "https://streams.ilovemusic.de/iloveradio109.mp3"],
    ["I Love 2 Dance", "https://streams.ilovemusic.de/iloveradio2.mp3"],
    ["I Love Chillhop", "https://streams.ilovemusic.de/iloveradio17.mp3"],
    ["I Love Hip Hop", "https://streams.ilovemusic.de/iloveradio3.mp3"],
    ["I Love Rock", "https://streams.ilovemusic.de/iloveradio4.mp3"],
    ["I Love X-Mas", "https://streams.ilovemusic.de/iloveradio8.mp3"],
    ["I Love Hardstyle", "https://streams.ilovemusic.de/iloveradio21.mp3"],
    ["I Love Party Hard", "https://streams.ilovemusic.de/iloveradio14.mp3"],
    ["I Love US Rap", "https://streams.ilovemusic.de/iloveradio13.mp3"],
    ["Sugar Radio", "https://streams.ilovemusic.de/iloveradio18.mp3"],
    ["Base Radio", "https://baseradiode.stream.laut.fm/baseradiode"],
    ["Allzic 80", "https://allzic08.ice.infomaniak.ch/allzic08.mp3"],
    ["Allzic 90", "https://allzic24.ice.infomaniak.ch/allzic24.mp3"],
    ["Allzic 2000", "https://allzic49.ice.infomaniak.ch/allzic49.mp3"],
    ["4U Classic Rock", "https://str4uice.streamakaci.com/4uclassicrock320.mp3"],
    ["Funk Radio", "https://n07a-eu.rcs.revma.com/cpkhx08pq18uv"],
]

/** Le même calcul pour tous : 100 XP par niveau */
export const LEVEL_XP = 100

const Bar = ({ value, max }) => <div className="botBar"><i style={{ width: `${max ? value / max * 100 : 0}%` }} /></div>

const Rank = ({ me, xp }) => {
    const { t } = useTranslation();
    const level = Math.floor(xp / LEVEL_XP) + 1
    return <div className="botRank"><img src={avatarUrl(me.avatar)} alt="" width="72" height="72" /><div><strong>{me.name}</strong><Bar value={xp % LEVEL_XP} max={LEVEL_XP} /><small>{t("demo.rank", { level, xp: xp % LEVEL_XP, max: LEVEL_XP })}</small></div></div>
}

const Welcome = ({ me }) => {
    const { t } = useTranslation();
    return <div className="botWelcome"><img src={avatarUrl(me.avatar)} alt="" width="88" height="88" /><strong>{t("demo.welcome.title", { name: me.name })}</strong><small>{t("demo.welcome.text")}</small></div>
}

const Poll = () => {
    const { t } = useTranslation();
    const [mine, setMine] = useState(null)
    const votes = [4, 3, 2].map((count, i) => count + (mine === i)), total = votes.reduce((sum, count) => sum + count)
    return <Card title={`📊 ${t("demo.poll.question")}`}>
        {votes.map((count, i) => <div key={i} className="botChoice"><span>{t(`demo.poll.answer${i}`)}</span><b>{Math.round(count / total * 100)}%</b><Bar value={count} max={total} /></div>)}
        <Buttons>{votes.map((_, i) => <Button key={i} kind={mine === i ? "primary" : "secondary"} aria-pressed={mine === i} onClick={() => setMine(mine === i ? null : i)}>{t(`demo.poll.answer${i}`)}</Button>)}</Buttons>
        <p className="muted">{t("demo.poll.votes", { count: total })}</p>
    </Card>
}

const Giveaway = ({ me }) => {
    const { t } = useTranslation();
    const [left, setLeft] = useState(15)
    const [joined, setJoined] = useState(false)
    useEffect(() => {
        if (!left) return
        const timer = setTimeout(() => setLeft(left - 1), 1000)
        return () => clearTimeout(timer)
    }, [left])
    return <Card title={`🎉 ${t("demo.giveaway.title")}`} tone={!left ? "win" : null}>
        <p>{left ? t("demo.giveaway.left", { count: left }) : <strong>{t(joined ? "demo.giveaway.won" : "demo.giveaway.nobody", { name: me.name })}</strong>}</p>
        <Buttons><Button kind={joined ? "success" : "primary"} disabled={!left} aria-pressed={joined} onClick={() => setJoined(!joined)}>🎉 {t(joined ? "demo.giveaway.joined" : "demo.giveaway.join")} · {joined ? 1 : 0}</Button></Buttons>
    </Card>
}

const Suggestion = ({ me, text }) => {
    const { t } = useTranslation();
    const [vote, setVote] = useState(0)
    const yes = 3 + (vote === 1), no = 1 + (vote === -1)
    return <Card title={`💡 ${t("demo.suggestion", { name: me.name })}`}>
        <p>{text}</p><Bar value={yes} max={yes + no} />
        <Buttons><Button kind={vote === 1 ? "success" : "secondary"} aria-pressed={vote === 1} onClick={() => setVote(vote === 1 ? 0 : 1)}>👍 {yes}</Button><Button kind={vote === -1 ? "danger" : "secondary"} aria-pressed={vote === -1} onClick={() => setVote(vote === -1 ? 0 : -1)}>👎 {no}</Button></Buttons>
    </Card>
}

const Warn = ({ me, member }) => {
    const { t } = useTranslation();
    const [cancelled, setCancelled] = useState(false)
    return <Card title={`⚠️ ${t("demo.warn.title", { member })}`} tone={cancelled ? null : "lose"}>
        <p>{cancelled ? t("demo.warn.cancelled") : t("demo.warn.text", { moderator: me.name })}</p>
        {!cancelled && <Buttons><Button onClick={() => setCancelled(true)}>↩️ {t("demo.warn.undo")}</Button></Buttons>}
        <p className="muted">{t("demo.warn.note")}</p>
    </Card>
}

const Ticket = ({ open }) => {
    const { t } = useTranslation();
    return <Card title={`🎫 ${t("demo.ticket.title")}`}><p>{t("demo.ticket.text")}</p><Buttons>{["help", "report"].map(kind => <Button key={kind} kind="primary" onClick={open}>{t(`demo.ticket.${kind}`)}</Button>)}</Buttons></Card>
}

const Help = ({ use }) => {
    const { t } = useTranslation();
    return <Card title={`📖 ${t("demo.help.title")}`}>
        <p>{t("demo.help.text")}</p>
        {["games", "server", "music", "you"].map(group => <div key={group} className="botHelp"><h5>{t(`demo.help.${group}`)}</h5><div>{COMMANDS.filter(command => command.group === group).map(({ name }) => <button type="button" key={name} title={t(`demo.commands.${name}`)} onClick={() => use(name)}>/{name}</button>)}</div></div>)}
        <Buttons><a className="botButton secondary" href="/commands">{t("demo.help.all")}</a><a className="botButton secondary" href={docsUrl()} target="_blank" rel="noopener noreferrer">{t("docs.title")}</a></Buttons>
    </Card>
}

const Player = ({ station, volume, playing, joined }) => {
    const { t } = useTranslation();
    return <Card title={`📻 ${STATIONS[station][0]}`}><p>{t(!joined ? "demo.radio.join" : playing ? "demo.radio.playing" : "demo.radio.paused")}</p><p className="muted">🔊 {volume} %</p></Card>
}

const texts = (values) => () => values.map(value => ({ value: String(value), label: String(value) }))

/**
 * option : ce qui s'écrit après la commande. choices : valeurs proposées ; required : la commande attend une réponse.
 * run : reçoit la page (voir demo.jsx) et la valeur, et renvoie la réponse du bot
 */
export const COMMANDS = [
    { name: "help", group: "you", run: ({ use }) => <Help use={use} /> },
    { name: "rank", group: "you", run: ({ me, xp }) => <Rank me={me} xp={xp} /> },
    { name: "nick", group: "you", option: { name: "name", required: true }, run: ({ rename }, name) => rename(name) },
    { name: "remind", group: "you", option: { name: "seconds", choices: texts([10, 30, 60]), required: true }, run: ({ t, later, me }, value) => {
        const seconds = Math.min(600, Math.max(5, parseInt(value) || 10))
        later(seconds * 1000, () => <Card title={`⏰ ${t("demo.remind.title")}`}><p><mark>@{me.name}</mark> {t("demo.remind.text")}</p></Card>)
        return t("demo.remind.set", { count: seconds })
    } },
    { name: "clear", group: "server", run: ({ clear }) => clear() },

    { name: "chifumi", group: "games", run: () => <Chifumi /> },
    { name: "tictactoe", group: "games", run: () => <TicTacToe /> },
    { name: "minesweeper", group: "games", run: () => <Minesweeper /> },
    { name: "pendu", group: "games", run: () => <Hangman /> },
    { name: "pairs", group: "games", run: () => <Pairs /> },
    { name: "quiz", group: "games", run: () => <Quiz /> },

    { name: "ticket", group: "server", run: ({ openTicket }) => <Ticket open={openTicket} /> },
    { name: "poll", group: "server", run: () => <Poll /> },
    { name: "giveaway", group: "server", run: ({ me }) => <Giveaway me={me} /> },
    { name: "suggestion", group: "server", option: { name: "text", required: true }, run: ({ me }, text) => <Suggestion me={me} text={text} /> },
    { name: "welcome", group: "server", run: ({ me }) => <Welcome me={me} /> },
    { name: "warn", group: "server", option: { name: "member", choices: texts(["Lina", "Max", "Noé"]), required: true }, run: ({ me }, member) => <Warn me={me} member={member} /> },

    { name: "radio", group: "music", option: { name: "station", choices: () => STATIONS.map(([label], i) => ({ value: String(i + 1), label })), required: true }, run: ({ t, radio }, value) => {
        const index = STATIONS.findIndex(([name], i) => String(i + 1) === value || name.toLowerCase() === value.toLowerCase())
        if (index < 0) return `❌ ${t("demo.radio.unknown", { count: STATIONS.length })}`
        return <Player {...radio.set({ station: index, playing: true })} />
    } },
    { name: "nowplaying", group: "music", run: ({ radio }) => <Player {...radio.state} /> },
    { name: "pause", group: "music", run: ({ radio }) => <Player {...radio.set({ playing: false })} /> },
    { name: "resume", group: "music", run: ({ radio }) => <Player {...radio.set({ playing: true })} /> },
    { name: "volume", group: "music", option: { name: "percent", choices: texts([10, 25, 50, 100]), required: true }, run: ({ t, radio }, value) => {
        const volume = Number(value)
        if (!(volume >= 0 && volume <= 100)) return `❌ ${t("demo.radio.volume")}`
        return <Player {...radio.set({ volume: Math.round(volume) })} />
    } },
]
