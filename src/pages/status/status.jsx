import { useEffect, useState } from "react";
import "./_status.css";
import { Tooltip } from 'react-tooltip'
import * as shardsAPI from "../../utils/API/shardsAPI"
import { Toaster, toast } from 'sonner'
import { useTranslation } from "react-i18next";
import { docsUrl } from "../../utils/docs";


/** La shard répond, elle est connectée à Discord (0 = prête) et à sa base de données */
const isWorking = (shard) => shard.status === 0 && shard.database !== false

export const Status = () => {
    const { t } = useTranslation();

    const [shards, setShards] = useState([])
    const [guildInSearch, setGuildInSearch] = useState(null)
    // null : première lecture en cours, false : l'API du site ne répond pas
    const [reachable, setReachable] = useState(null)

    const fetchData = () => {
        shardsAPI.getStatus()
            .then((data) => { setShards(data); setReachable(true) })
            .catch(() => setReachable(false))
    }

    const working = shards.filter(isWorking)
    const state = reachable === null ? "loading" : !reachable ? "unknown" : !working.length ? "down" : working.length < shards.length ? "partial" : "up"
    const musicDown = working.length > 0 && working.every(shard => shard.music === false)

    useEffect(() => {
        fetchData()

        let autorefresh = setInterval(() => {
            if (!document.hidden) fetchData()
        }, 20000)

        return () => {
            clearInterval(autorefresh)
        }
    }, [])

    const shardTooltip = (original) => {
        const shard = { ...original }

        const millisecondsPerSecond = 1000;
        const millisecondsPerMinute = 60 * millisecondsPerSecond;
        const millisecondsPerHour = 60 * millisecondsPerMinute;
        const millisecondsPerDay = 24 * millisecondsPerHour;

        let uptimeString = ""

        const days = Math.floor(shard.uptime / millisecondsPerDay);
        shard.uptime %= millisecondsPerDay;

        if (days > 0) uptimeString += days + "j "

        const hours = Math.floor(shard.uptime / millisecondsPerHour);
        shard.uptime %= millisecondsPerHour;

        if (hours > 0) uptimeString += hours + "h "

        const minutes = Math.floor(shard.uptime / millisecondsPerMinute);
        shard.uptime %= millisecondsPerMinute;

        if (minutes > 0) uptimeString += minutes + "m "

        const seconds = Math.floor(shard.uptime / millisecondsPerSecond);

        if (seconds > 0) uptimeString += seconds + "s "

        let status = new Map([
            [-1, t("status.offline")],
            [0, t("status.online")],
            [1, t("status.connection")],
            [2, t("status.reconnection")],
            [3, t("status.idle")],
            [4, "Presque"],
            [5, t("status.disconnect")],
            [6, t("status.waitingForServers")],
            [7, t("status.identification")],
            [8, t("status.resumption")],
        ])

        return (
            `
            <div class="tooltipsElement" style="display: flex; flex-direction: column;place-items:start; justify-content: start; z-index: 9999;">
                <h5>Shard n°${shard.cluster_id}</h4>
                <span>${t("status.status")}: ${status.get(shard.status)}</span>
                ${shard.database === false ? `<span>⚠️ ${t("status.databaseDown")}</span>` : ""}
                ${shard?.ping ? `<span>${t("status.latency")}: ${shard?.ping}ms</span>` : ""}
                ${uptimeString ? `<span>${t("status.uptime")}: ${uptimeString}</span>` : ""}
                ${shard.guilds ? `<span>${t("status.guildCount", { count: shard.guilds })}</span>` : ""}
                ${shard.channels ? `<span>${t("status.channelCount", { count: shard.channels })}</span>` : ""}
                ${shard.members ? `<span>${t("status.userCount", { count: shard.members })}</span>` : ""}
            </div>`
        )
    }

    const searchGuild = async (e) => {
        const value = e.target.value

        if (value.match(/^\d{17,19}/)) {
            try {
                let response = await shardsAPI.searchGuild(value)
                if (response.shard) {
                    setGuildInSearch(response.shard)
                }
                else {
                    setGuildInSearch(null)
                    toast.error("Aucune shard n'a été trouvé pour ce serveur.")
                }
            }
            catch (err) {
                setGuildInSearch(null)
                toast.error("Une erreur est survenue lors de la recherche du serveur. Veuillez réessayer plus tard.")
            }
        }
        else {
            setGuildInSearch(null)
        }
    }

    return (
        <div transition="page" className="statusContainer" >
            <div className="top">
                <h1>{t("status.status")}</h1>
                <div className="statusShard" data-v-7085cbe2="" style={reachable && shards.length > 0 ? { display: "initial" } : { display: "none" }}>
                    {working.length} / {shards.length} Shards
                </div>
            </div>

            <div className={`botState ${state}`} role="status">
                <strong>{t(`status.state.${state}`)}</strong>
                {state === "down" && <span>{t("status.state.downDetail")}</span>}
                {musicDown && <span>🎵 {t("status.musicDown")}</span>}
            </div>

            <p>{t("status.description")}</p>
            <p><a className="status-docs" href={docsUrl("aide")} target="_blank" rel="noopener noreferrer">{t("docs.status_help")}</a></p>


            <div className="shardManager">
                <input type="text" placeholder={t("status.idServer")} onChange={(e) => {
                    searchGuild(e)
                }} />
            </div>

            <div className="shardGrid">

                {(() => {
                    let shardsComponent = []
                    let i = 0
                    for (let shard of shards) {
                        shardsComponent.push(<><div className={("shard" + (!isWorking(shard) ? " error" : "")) + (guildInSearch == shard.cluster_id ? " guild-in-shard" : "")} data-tooltip-id={"ShardStatus-" + shard.cluster_id} data-tooltip-html={shardTooltip(shard)} >{i || shard.cluster_id}</div><Tooltip style={{ background: "rgba(var(--color-red), var(--color-green), var(--color-blue), 1)", color: "green !important" }} className="shardTooltips" opacity={1} id={"ShardStatus-" + shard.cluster_id} ></Tooltip> </>)
                        i++
                    }
                    return shardsComponent
                })()}

            </div>

            <Toaster richColors expand={false} position="bottom-right" />
        </div >
    )

}

export default Status;