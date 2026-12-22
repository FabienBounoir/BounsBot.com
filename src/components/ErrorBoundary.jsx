import { Component } from "react"
import { withTranslation } from "react-i18next"
import LoadingComponent from "./loading/LoadingComponent"

/** Une erreur d'affichage reste dans son bloc au lieu de blanchir tout le site */
class ErrorBoundary extends Component {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    componentDidCatch(error) {
        console.error("Render error", error)
    }

    render() {
        if (!this.state.failed) return this.props.children
        return <LoadingComponent error errorMessage={this.props.t("dashboard.error.crash")} onRetry={() => window.location.reload()} />
    }
}

export default withTranslation()(ErrorBoundary)
