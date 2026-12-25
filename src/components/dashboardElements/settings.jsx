import { Form } from 'react-bootstrap/'
import { useTranslation } from "react-i18next";
import { VariableField } from "./variables";

export const TEXT = [0, 5]
export const CATEGORY = [4]

/** Ligne de réglage : emoji, titre et description à gauche, contrôle à droite, `children` en dessous */
export const Setting = ({ emoji, name, control, children }) => {
    const { t } = useTranslation();

    return (
        <div className="guildModule">
            <div className="top"><span className="emoji" aria-hidden="true">{emoji}</span>{control}</div>
            <h5>{t(`dashboard.${name}.title`)}</h5>
            <div>{t(`dashboard.${name}.description`)}</div>
            {children && <div className="channelExcluded">{children}</div>}
        </div>
    )
}

export const Toggle = ({ label, checked, onChange, disabled }) =>
    <Form.Check type="switch" aria-label={label} checked={!!checked} disabled={disabled} onChange={() => onChange(!checked)} />

/** Un salon ou un rôle parmi `items`, null quand rien n'est choisi */
export const Picker = ({ items, value, onChange, label, placeholder }) => {
    const { t } = useTranslation();
    const known = items.some(({ id }) => id === value)

    return (
        <Form.Select aria-label={label} value={known ? value : ""} onChange={(event) => onChange(event.target.value || null)}>
            <option value="">{placeholder ?? t("dashboard.none")}</option>
            {items.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Form.Select>
    )
}

/** Plusieurs salons ou rôles : un clic sur une étiquette la retire */
export const MultiPicker = ({ items, values = [], onChange, label }) => (
    <div className="channelExcludedList">
        {values.map(id => {
            const item = items.find(item => item.id === id)
            return <button type="button" key={id} className="channelExcludedElement" onClick={() => onChange(values.filter(value => value !== id))}>{item?.name ?? id}</button>
        })}
        <select aria-label={label} value="" onChange={(event) => event.target.value && onChange([...values, event.target.value])}>
            <option value=""></option>
            {items.filter(({ id }) => !values.includes(id)).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
    </div>
)

/** Champ de texte court : enregistré en quittant le champ ou avec Entrée, pour les réglages faits tout de suite par le bot */
export const LazyText = ({ value, onSave, label, ...props }) => {
    const Field = props.variables ? VariableField : Form.Control
    return <Field key={value} aria-label={label} defaultValue={value} {...props} onKeyDown={(event) => event.key === "Enter" && event.target.blur()}
        onBlur={(event) => event.target.value.trim() !== String(value) && onSave(event.target.value.trim())} />
}

/** Une ligne de liste : ce que c'est à gauche, les boutons à droite */
export const Row = ({ emoji, title, children, actions }) => (
    <div className="guildModule">
        <div className="top"><span className="emoji" aria-hidden="true">{emoji}</span>{actions && <div className="rowActions">{actions}</div>}</div>
        <h5>{title}</h5>
        {children && <div>{children}</div>}
    </div>
)

/** Rôles que l'on peut donner : ni @everyone, ni le rôle d'un bot */
export const usableRoles = (roles, guildId) => roles.filter(({ id, tags }) => id !== guildId && !tags?.botId)
