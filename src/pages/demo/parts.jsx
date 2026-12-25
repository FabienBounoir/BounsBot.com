/** Un message du bot, dessiné comme les cartes de Discord */
export const Card = ({ title, children, tone }) => <div className={"botCard" + (tone ? ` ${tone}` : "")}>{title && <h4>{title}</h4>}{children}</div>

export const Buttons = ({ children }) => <div className="botButtons">{children}</div>

export const Button = ({ kind = "secondary", ...props }) => <button type="button" className={`botButton ${kind}`} {...props} />

export const pick = (list) => list[Math.floor(Math.random() * list.length)]
export const shuffle = (list) => {
    const mixed = [...list]
    for (let i = mixed.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [mixed[i], mixed[j]] = [mixed[j], mixed[i]]
    }
    return mixed
}
