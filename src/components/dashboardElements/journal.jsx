import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next";
import * as guildsAPI from "../../utils/API/guildsAPI";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { Person, useDate, usePeople } from "./bot";

export const Journal = ({ guildId }) => {
    const { t } = useTranslation();
    const date = useDate()
    const [entries, setEntries] = useState(null)
    const [failed, setFailed] = useState(false)
    const people = usePeople(guildId, (entries ?? []).map(({ userId }) => userId))

    const load = () => {
        setFailed(false)
        guildsAPI.journal(guildId).then(setEntries).catch(error => { console.error("Journal error", error); setFailed(true) })
    }
    useEffect(load, [guildId])
    if (!entries) return <LoadingComponent error={failed} errorMessage={t("dashboard.error.load")} onRetry={load} />

    return (<>
        <p className="hint">{t("dashboard.journal.hint")}</p>
        <div className="block"><div className="modules">
            {!entries.length && <div className="guildModule"><div>{t("dashboard.journal.empty")}</div></div>}
            {entries.map(({ _id, userId, action, detail, createdAt }) => (
                <div key={_id} className="listRow">
                    <Person id={userId} {...people[userId]}>{date(createdAt)}</Person>
                    <div className="listText">
                        <strong>{t(`dashboard.journal.actions.${action}`, { defaultValue: action })}</strong>
                        <span>{detail.map(name => t(`dashboard.settingNames.${name}`, { defaultValue: name })).join(", ")}</span>
                    </div>
                </div>
            ))}
        </div></div>
    </>)
}
