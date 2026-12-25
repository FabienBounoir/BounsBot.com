import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { defaultAvatar, fallbackImage } from "../../utils/fallbackImage";
import { inviteBot } from "../../utils/invite";
import { useBotData } from "./bot";

const BADGES = { nbCommande: "⌨️", nbMessage: "💬", topggVote: "🗳️", botInYouGuild: "🏠", onBounsGuild: "❤️", seeSecretCommand: "🕵️", customBanner: "🎨", bugHunter: "🐛", twitch: "📺" }

const Progress = ({ value, max, label }) => <div className="progressBar" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${Math.min(100, value / (max || 1) * 100)}%` }} /></div>

export const GuildIcon = ({ src, name }) => <img className="guildIcon" src={src ?? defaultAvatar(0)} alt="" title={name} loading="lazy" width="40" height="40" onError={fallbackImage(defaultAvatar(0))} />

const Servers = ({ guilds = [] }) => {
    const { t } = useTranslation();
    if (!guilds.length) return null
    const icon = ({ id, icon, name }) => <GuildIcon name={name} src={icon && `https://cdn.discordapp.com/icons/${id}/${icon}.webp?size=96`} />

    return (
        <div className="block"><h3>{t("account.profile.servers")}</h3><div className="moduleCards">
            {guilds.filter(({ bot }) => bot).map(guild => <Link key={guild.id} to={`/dashboard/${guild.id}/dashboard`} className="moduleCard guildCard">{icon(guild)}<div><strong>{guild.name}</strong><small>{t("account.profile.manage")}</small></div></Link>)}
            {guilds.filter(({ bot }) => !bot).slice(0, 8).map(guild => <button type="button" key={guild.id} className="moduleCard guildCard missing" onClick={() => inviteBot(guild.id)}>{icon(guild)}<div><strong>{guild.name}</strong><small>➕ {t("account.profile.invite")}</small></div></button>)}
        </div></div>
    )
}

export const Profile = ({ user, guilds }) => {
    const { t, i18n } = useTranslation();
    const { data, state, reload } = useBotData("user", "readProfile")
    const number = (value) => value.toLocaleString(i18n.language)
    const time = (seconds) => seconds >= 60 ? `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s` : `${Math.round(seconds * 10) / 10} s`
    const xpText = ({ current, required }) => `${number(current)} / ${number(required)} XP`

    return (<>
        <div className="block padding-1 profileHeader">
            <img src={user?.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=160` : defaultAvatar(0)} alt="" width="80" height="80" onError={fallbackImage(defaultAvatar(0))} />
            <div>
                <h3>{user?.global_name || user?.username}</h3>
                <span>@{user?.username}{data?.since && ` · ${t("account.profile.since", { date: new Date(data.since).toLocaleDateString(i18n.language, { month: "long", year: "numeric" }) })}`}</span>
                {data && <>
                    <Progress value={data.current} max={data.required} label="XP" />
                    <span><b>{t("dashboard.members.level", { level: data.level })}</b> · {xpText(data)}</span>
                </>}
            </div>
        </div>

        {!data && <LoadingComponent error={state === "ERROR"} errorMessage={t("dashboard.error.bot")} onRetry={reload} />}

        {data && <>
            {!data.collection && <div className="notice danger"><span>⚫ {t("account.profile.dataOff")}</span><Link className="cancelButton" to="/dashboard/user/privacy">{t("dashboard.pages.privacy")}</Link></div>}
            <div className="statTiles">
                {[["⭐", "xp", data.xp], ["💬", "messages", data.messages], ["⌨️", "commands", data.commands]].map(([emoji, name, value]) => <div key={name} className="statTile"><span><i aria-hidden="true">{emoji}</i> {t(`account.profile.${name}`)}</span><strong>{number(value)}</strong></div>)}
                <Link className="statTile" to="/dashboard/user/reminders"><span><i aria-hidden="true">⏰</i> {t("dashboard.pages.reminders")}</span><strong>{data.reminders}</strong></Link>
            </div>
        </>}

        <Servers guilds={guilds} />

        {data?.servers.length > 0 && <div className="block"><h3>{t("account.profile.levels")}</h3><div className="modules">
            {data.servers.map(server => (
                <div key={server.id} className="listRow levelRow">
                    <GuildIcon src={server.icon} name={server.name} />
                    <div className="listText"><strong>{server.name}</strong><Progress value={server.current} max={server.required} label={server.name} /><small>{xpText(server)} · {t("dashboard.members.messages", { count: server.messages ?? 0 })}{server.streak > 1 && ` · 🔥 ${server.streak}`}</small></div>
                    <b>{t("dashboard.members.level", { level: server.level })}</b>
                </div>
            ))}
        </div></div>}

        {data?.games.length > 0 && <div className="block"><h3>{t("account.profile.games")}</h3><div className="moduleCards">
            {data.games.map(({ name, emoji, score, seconds, place }) => <div key={name} className="moduleCard"><span aria-hidden="true">{emoji}</span><strong>{name}</strong><small>{seconds ? time(score) : t("account.profile.points", { count: score })} · {place <= 3 ? ["🥇", "🥈", "🥉"][place - 1] : `#${number(place)}`}</small></div>)}
        </div></div>}

        {data && <div className="block"><h3>{t("account.profile.achievements")} ({data.achievements.filter(({ done }) => done).length} / {data.achievements.length})</h3><div className="moduleCards">
            {data.achievements.map(({ type, name, value, done, next }) => (
                <div key={type} className={"moduleCard" + (done ? " active" : " locked")}><span aria-hidden="true">{done ? BADGES[type] : "🔒"}</span><strong>{name}</strong>
                    {typeof value === "boolean" ? <small>{t(done ? "account.profile.unlocked" : "account.profile.locked")}</small> : <><Progress value={value} max={next ?? value} label={name} /><small>{number(value)}{next && ` / ${number(next)}`}</small></>}
                </div>
            ))}
        </div></div>}
    </>)
}
