import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next";
import { Button, Buttons, Card, pick, shuffle } from "./parts";

/** Les jeux du bot, jouables dans la page sans passer par lui */

const Again = ({ onClick }) => {
    const { t } = useTranslation();
    return <Buttons><Button kind="primary" onClick={onClick}>🔁 {t("demo.again")}</Button></Buttons>
}

const HANDS = ["✊", "✋", "✌️"] // chaque main bat celle d'avant
export const Chifumi = () => {
    const { t } = useTranslation();
    const [round, setRound] = useState(null)
    const [score, setScore] = useState([0, 0])
    const play = (mine) => {
        const bot = Math.floor(Math.random() * 3), result = (mine - bot + 3) % 3
        setRound({ mine, bot, result: ["draw", "win", "lose"][result] })
        setScore(([me, him]) => [me + (result === 1), him + (result === 2)])
    }
    return <Card title={`✂️ ${t("demo.games.chifumi")}`} tone={round?.result}>
        <p>{round ? <>{HANDS[round.mine]} ⚔️ {HANDS[round.bot]} — <strong>{t(`demo.${round.result}`)}</strong></> : t("demo.games.chifumiHelp")}</p>
        <p className="muted">{t("demo.games.score", { me: score[0], bot: score[1] })}</p>
        <Buttons>{HANDS.map((hand, i) => <Button key={hand} aria-label={t(`demo.games.hand${i}`)} onClick={() => play(i)}>{hand}</Button>)}</Buttons>
    </Card>
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const lineOf = (board) => LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c])
const botMove = (board) => {
    const free = board.flatMap((cell, i) => cell ? [] : [i])
    const winning = (mark) => free.find(i => lineOf(board.with(i, mark)))
    return winning("⭕") ?? winning("❌") ?? (!board[4] ? 4 : pick(free))
}
export const TicTacToe = () => {
    const { t } = useTranslation();
    const [board, setBoard] = useState(Array(9).fill(null))
    const line = lineOf(board), over = line || board.every(Boolean)
    const play = (i) => {
        const mine = board.with(i, "❌")
        setBoard(lineOf(mine) || mine.every(Boolean) ? mine : mine.with(botMove(mine), "⭕"))
    }
    const result = line ? board[line[0]] === "❌" ? "win" : "lose" : over ? "draw" : null
    return <Card title={`❌ ${t("demo.games.tictactoe")}`} tone={result}>
        <p>{result ? <strong>{t(`demo.${result}`)}</strong> : t("demo.games.yourTurn")}</p>
        <div className="botGrid" style={{ "--columns": 3 }}>{board.map((cell, i) => <Button key={i} kind={line?.includes(i) ? "success" : "secondary"} aria-label={`${i + 1} ${cell ?? ""}`} disabled={!!cell || !!over} onClick={() => play(i)}>{cell}</Button>)}</div>
        {over && <Again onClick={() => setBoard(Array(9).fill(null))} />}
    </Card>
}

const SIDE = 5, BOMBS = 4
const around = (i) => [-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => [i % SIDE + x, Math.floor(i / SIDE) + y])).filter(([x, y]) => x >= 0 && y >= 0 && x < SIDE && y < SIDE).map(([x, y]) => y * SIDE + x).filter(j => j !== i)
export const Minesweeper = () => {
    const { t } = useTranslation();
    const [game, setGame] = useState({ bombs: null, seen: [] })
    const { bombs, seen } = game
    const count = (i, list = bombs) => around(i).filter(j => list.includes(j)).length
    const lost = seen.some(i => bombs?.includes(i)), won = !lost && seen.length === SIDE * SIDE - BOMBS
    const open = (i) => {
        // les bombes sont posées après le premier clic, jamais dessous ni autour
        const list = bombs ?? shuffle([...Array(SIDE * SIDE).keys()].filter(j => j !== i && !around(i).includes(j))).slice(0, BOMBS)
        const next = new Set(seen), queue = [i]
        while (queue.length) {
            const cell = queue.pop()
            if (next.has(cell)) continue
            next.add(cell)
            if (!list.includes(cell) && !count(cell, list)) queue.push(...around(cell))
        }
        setGame({ bombs: list, seen: [...next] })
    }
    const show = (i) => lost || won ? bombs.includes(i) ? "💣" : count(i) || "" : seen.includes(i) ? count(i) || "" : "⬛"
    return <Card title={`💣 ${t("demo.games.minesweeper")}`} tone={won ? "win" : lost ? "lose" : null}>
        <p>{won || lost ? <strong>{t(won ? "demo.win" : "demo.lose")}</strong> : t("demo.games.minesweeperHelp", { count: BOMBS })}</p>
        <div className="botGrid" style={{ "--columns": SIDE }}>{[...Array(SIDE * SIDE).keys()].map(i => <Button key={i} kind={seen.includes(i) ? bombs.includes(i) ? "danger" : "primary" : "secondary"} aria-label={`${i + 1} ${show(i)}`} disabled={seen.includes(i) || lost || won} onClick={() => open(i)}>{show(i)}</Button>)}</div>
        {(won || lost) && <Again onClick={() => setGame({ bombs: null, seen: [] })} />}
    </Card>
}

const LIVES = 7
export const Hangman = () => {
    const { t } = useTranslation();
    const words = t("demo.games.words", { returnObjects: true })
    const [game, setGame] = useState(() => ({ word: pick(words), letters: [] }))
    const { word, letters } = game
    const lives = LIVES - letters.filter(letter => !word.includes(letter)).length, won = [...word].every(letter => letters.includes(letter)), over = won || !lives
    return <Card title={`🪢 ${t("demo.games.hangman")}`} tone={won ? "win" : over ? "lose" : null}>
        <p className="botWord" aria-live="polite">{[...word].map((letter, i) => <span key={i}>{over || letters.includes(letter) ? letter : "_"}</span>)}</p>
        <p>{over ? <strong>{t(won ? "demo.win" : "demo.lose")}</strong> : "❤️".repeat(lives)}</p>
        {over ? <Again onClick={() => setGame({ word: pick(words), letters: [] })} />
            : <div className="botLetters">{[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(letter => <Button key={letter} kind={letters.includes(letter) ? word.includes(letter) ? "success" : "danger" : "secondary"} disabled={letters.includes(letter)} onClick={() => setGame({ word, letters: [...letters, letter] })}>{letter}</Button>)}</div>}
    </Card>
}

const newDeck = () => shuffle([..."🍕🎮🚀🐸🎸🌵🍩🦊"].flatMap(icon => [icon, icon]))
export const Pairs = () => {
    const { t } = useTranslation();
    const [deck, setDeck] = useState(newDeck)
    const [found, setFound] = useState([])
    const [open, setOpen] = useState([])
    const [tries, setTries] = useState(0)
    const timer = useRef(null)
    useEffect(() => () => clearTimeout(timer.current), [])
    const won = found.length === deck.length
    const flip = (i) => {
        if (open.length !== 1) return setOpen([i])
        const pair = [open[0], i]
        setOpen(pair)
        setTries(tries + 1)
        timer.current = setTimeout(() => {
            if (deck[pair[0]] === deck[i]) setFound(found => [...found, ...pair])
            setOpen([])
        }, deck[pair[0]] === deck[i] ? 200 : 800)
    }
    const again = () => { setDeck(newDeck()); setFound([]); setOpen([]); setTries(0) }
    return <Card title={`🃏 ${t("demo.games.pairs")}`} tone={won ? "win" : null}>
        <p>{won ? <strong>{t("demo.games.pairsWon", { count: tries })}</strong> : t("demo.games.pairsHelp")}</p>
        <div className="botGrid" style={{ "--columns": 4 }}>{deck.map((icon, i) => {
            const seen = found.includes(i) || open.includes(i)
            return <Button key={i} kind={found.includes(i) ? "success" : seen ? "primary" : "secondary"} aria-label={`${i + 1} ${seen ? icon : ""}`} disabled={seen || open.length === 2} onClick={() => flip(i)}>{seen ? icon : "❔"}</Button>
        })}</div>
        {won && <Again onClick={again} />}
    </Card>
}

export const Quiz = () => {
    const { t } = useTranslation();
    // la première réponse des textes est la bonne
    const [questions, setQuestions] = useState(null)
    const [state, setState] = useState({ at: 0, chosen: null, points: 0 })
    const start = () => {
        setQuestions(shuffle(t("demo.games.questions", { returnObjects: true })).slice(0, 3).map(([question, good, ...others]) => ({ question, good, answers: shuffle([good, ...others]) })))
        setState({ at: 0, chosen: null, points: 0 })
    }
    if (!questions) return <Card title={`💡 ${t("demo.games.quiz")}`}><p>{t("demo.games.quizHelp")}</p><Buttons><Button kind="primary" onClick={start}>▶️ {t("demo.games.start")}</Button></Buttons></Card>

    const { at, chosen, points } = state, current = questions[at]
    if (!current) return <Card title={`💡 ${t("demo.games.quiz")}`} tone="win"><p><strong>{t("demo.games.quizEnd", { points, total: questions.length })}</strong></p><Again onClick={start} /></Card>
    return <Card title={`💡 ${t("demo.games.quiz")} · ${at + 1}/${questions.length}`}>
        <p>{current.question}</p>
        <Buttons>{current.answers.map(answer => <Button key={answer} kind={chosen ? answer === current.good ? "success" : answer === chosen ? "danger" : "secondary" : "secondary"} disabled={!!chosen} onClick={() => setState({ at, chosen: answer, points: points + (answer === current.good) })}>{answer}</Button>)}</Buttons>
        {chosen && <Buttons><Button kind="primary" onClick={() => setState({ at: at + 1, chosen: null, points })}>{t("demo.games.next")} →</Button></Buttons>}
    </Card>
}
