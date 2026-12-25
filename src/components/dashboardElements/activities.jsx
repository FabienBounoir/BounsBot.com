import { useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useBot, useBotData, useDate, usePeople } from "./bot";
import { Row } from "./settings";

const DECISIONS = { STUDY: "🔎", ACCEPTED: "✅", DONE: "🎉", REFUSED: "✖️" }

export const Activities = ({ guildId, roles }) => {
    const { t } = useTranslation();
    const date = useDate()
    const { data, setData, state, reload } = useBotData(guildId, "readActivities")
    const { busy, run } = useBot(guildId)
    const [answers, setAnswers] = useState({})
    const people = usePeople(guildId, [...(data?.suggestions ?? []).map(({ userId }) => userId), ...(data?.giveaways ?? []).flatMap(({ winners }) => winners)])
    if (!data) return <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />

    const act = async (action, values) => {
        const result = await run(action, values)
        if (result) setData(result)
    }
    const nameOf = (id) => people[id]?.name ?? id
    const see = ({ channelId, messageId }) => messageId && <a className="cancelButton" href={`https://discord.com/channels/${guildId}/${channelId}/${messageId}`} target="_blank" rel="noopener noreferrer">{t("dashboard.tickets.open.see")}</a>
    const button = (label, action, values) => <button type="button" className="cancelButton" disabled={busy} onClick={() => act(action, values)}>{t(`dashboard.activities.${label}`)}</button>
    const gift = ({ type, giftCustom, giftRole, giftXp }) => type === "XP" ? `${giftXp} XP` : type === "ROLE" ? `@${roles.find(({ id }) => id === giftRole)?.name ?? "?"}` : giftCustom
    const empty = (text) => <div className="guildModule"><div>{t(`dashboard.activities.${text}`)}</div></div>

    return (<>
        <div className="block"><h3>💡 {t("dashboard.overview.counts.suggestions")}</h3><div className="modules">
            {!data.suggestions.length && empty("noSuggestion")}
            {data.suggestions.map(item => (
                <Row key={item.id} emoji={item.status === "STUDY" ? "🔎" : "💡"} title={item.title} actions={see(item)}>
                    <p className="messagePreview">{item.text}</p>
                    👍 {item.up} · 👎 {item.down} · {nameOf(item.userId)}
                    <div className="rowActions decision">
                        <Form.Control maxLength={1000} aria-label={t("dashboard.activities.answer")} placeholder={t("dashboard.activities.answer")} value={answers[item.id] ?? item.answer ?? ""} onChange={(event) => setAnswers({ ...answers, [item.id]: event.target.value })} />
                        {Object.entries(DECISIONS).map(([status, emoji]) => <button type="button" key={status} className="cancelButton" disabled={busy || item.status === status} onClick={() => act("decideSuggestion", { id: item.id, status, answer: answers[item.id] ?? item.answer })}>{emoji} {t(`dashboard.activities.${status}`)}</button>)}
                    </div>
                </Row>
            ))}
        </div></div>

        <div className="block"><h3>🎉 {t("dashboard.overview.counts.giveaways")}</h3><div className="modules">
            {!data.giveaways.length && empty("noGiveaway")}
            {data.giveaways.map(item => (
                <Row key={item.id} emoji={item.status === "ACTIVE" ? "🟢" : "🏆"} title={item.title || gift(item)} actions={<>
                    {item.status === "ACTIVE" ? button("end", "actGiveaway", { id: item.id, act: "end" }) : item.count > 0 && button("reroll", "actGiveaway", { id: item.id, act: "reroll" })}{see(item)}
                </>}>
                    🎁 {gift(item)} · {t("dashboard.activities.participants", { count: item.count })} · {date(item.endTimestamp)}
                    {item.winners.length > 0 && <p>🏆 {item.winners.slice(0, 10).map(nameOf).join(", ")}</p>}
                </Row>
            ))}
        </div></div>

        <div className="block"><h3>📊 {t("dashboard.overview.counts.polls")}</h3><div className="modules">
            {!data.polls.length && empty("noPoll")}
            {data.polls.map(item => (
                <Row key={item.id} emoji={{ OPEN: "🟢", CLOSED: "🔒" }[item.status] ?? "🏁"} title={item.question} actions={<>
                    {item.status === "OPEN" && button("close", "actPoll", { id: item.id, act: "close" })}
                    {item.status === "CLOSED" && button("reopen", "actPoll", { id: item.id, act: "open" })}
                    {item.status !== "FINISHED" && button("end", "actPoll", { id: item.id, act: "end" })}{see(item)}
                </>}>
                    {t("dashboard.activities.voters", { count: item.count })}{item.endTimestamp && ` · ${date(item.endTimestamp)}`}
                </Row>
            ))}
        </div></div>
    </>)
}
