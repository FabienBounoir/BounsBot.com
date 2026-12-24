import { useState } from "react"
import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { MultiPicker, Picker, Setting, TEXT, Toggle, usableRoles } from "./settings";

const RULES = ["MEDIA", "MEDIA_LINK", "EMOTE", "SLASHCOMMAND", "POLL"]
const TEXT_AND_VOICE = [...TEXT, 2, 13]

export const Channels = ({ guildId, configuration, setConfiguration, channels, roles, loading }) => {
    const { t } = useTranslation();
    const [rule, setRule] = useState("MEDIA")

    if (loading !== "LOADED") return <LoadingComponent />

    const change = (values) => setConfiguration({ ...configuration, ...values })
    const ofType = (types) => channels.filter(({ type }) => types.includes(type))
    const restricted = Object.entries(configuration.channelOnly ?? {}).filter(([, rules]) => rules?.length)
    const { starChannel, starMinCount } = configuration

    return (<>
        <div className="block"><div className="modules">
            <Setting emoji="🚧" name="channels.restriction">
                <div className="channelExcludedList">
                    {restricted.map(([id, [{ type }]]) => (
                        <button type="button" key={id} className="channelExcludedElement" onClick={() => change({ channelOnly: Object.fromEntries(restricted.filter(([other]) => other !== id)) })}>
                            {channels.find(channel => channel.id === id)?.name ?? id} · {t(`dashboard.channels.rules.${type}`)}
                        </button>
                    ))}
                </div>
                <div className="addLine">
                    <Form.Select aria-label={t("dashboard.channels.restriction.title")} value={rule} onChange={(event) => setRule(event.target.value)}>
                        {RULES.map(type => <option key={type} value={type}>{t(`dashboard.channels.rules.${type}`)}</option>)}
                    </Form.Select>
                    <Picker label={t("dashboard.channel")} placeholder={t("dashboard.channel")} items={ofType(TEXT_AND_VOICE).filter(({ id }) => !restricted.some(([other]) => other === id))} value={null}
                        onChange={(id) => id && change({ channelOnly: { ...Object.fromEntries(restricted), [id]: [{ type: rule }] } })} />
                </div>
            </Setting>
            <Setting emoji="🧵" name="channels.thread">
                <MultiPicker label={t("dashboard.channels.thread.title")} items={ofType(TEXT)} values={configuration.channelAutoThread} onChange={(channelAutoThread) => change({ channelAutoThread })} />
            </Setting>
        </div></div>

        <div className="block"><h3>Starboard</h3><div className="modules">
            <Setting emoji="⭐" name="channels.starboard" control={<Picker label={t("dashboard.channels.starboard.title")} items={ofType(TEXT)} value={starChannel}
                onChange={(starChannel) => change({ starChannel, starMinCount: starChannel ? Math.max(starMinCount, 0) || 3 : -1 })} />} />
            {starChannel && <Setting emoji="🔢" name="channels.stars" control={<Form.Control type="number" min="1" max="1000" aria-label={t("dashboard.channels.stars.title")} value={starMinCount}
                onChange={(event) => change({ starMinCount: Math.min(1000, Math.max(1, Math.trunc(event.target.value) || 1)) })} />} />}
        </div></div>

        <div className="block"><h3>{t("dashboard.channels.camera.title")}</h3><div className="modules">
            <Setting emoji="📷" name="channels.camera" control={<Toggle label={t("dashboard.channels.camera.title")} checked={configuration.camDisabled} onChange={(camDisabled) => change({ camDisabled })} />} />
            {configuration.camDisabled && <Setting emoji="🎭" name="channels.cameraRoles">
                <MultiPicker label={t("dashboard.channels.cameraRoles.title")} items={usableRoles(roles, guildId)} values={configuration.camAccessRole} onChange={(camAccessRole) => change({ camAccessRole })} />
            </Setting>}
            {configuration.camDisabled && <Setting emoji="🔓" name="channels.cameraChannels">
                <MultiPicker label={t("dashboard.channels.cameraChannels.title")} items={ofType([2, 13, 4])} values={configuration.camChannels ?? []} onChange={(camChannels) => change({ camChannels })} />
            </Setting>}
            {configuration.camDisabled && <Setting emoji="🖥️" name="channels.cameraStream" control={<Toggle label={t("dashboard.channels.cameraStream.title")} checked={configuration.camStream ?? false} onChange={(camStream) => change({ camStream })} />} />}
        </div></div>
    </>)
}
