/** Son de la page démo : micro, voix des autres et petits sons d'arrivée */
const RATE = 16000
// avance prise pour absorber les à-coups du réseau, en secondes ; sans WebSocket, les paquets arrivent par groupes
const DELAY = 0.08, SLOW_DELAY = 0.3, MAX_DELAY = 0.8
const QUIET = 0.008, TAIL = 400 // sous ce niveau depuis 400 ms : silence, rien n'est envoyé

/** Loi µ : chaque octet reçu redevient un échantillon entre -1 et 1 */
const DECODED = Float32Array.from({ length: 256 }, (_, byte) => {
    const value = byte / 127.5 - 1
    return Math.sign(value) * (256 ** Math.abs(value) - 1) / 255
})

export class Voice {
    context = null
    microphone = null
    next = new Map()

    /** À appeler pendant un clic : les navigateurs bloquent le son sinon */
    open() {
        this.context ??= new AudioContext()
        this.context.resume()
        return this.context
    }

    /** @param {(packet: Uint8Array) => void} send appelé seulement quand la personne parle */
    async startMicrophone(send) {
        const context = this.open()
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
        try {
            await context.audioWorklet.addModule("/demo-voice.js")
            const source = context.createMediaStreamSource(stream), node = new AudioWorkletNode(context, "demo-voice", { numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" })
            let lastSound = 0
            node.port.onmessage = ({ data }) => {
                if (data.level > QUIET) lastSound = Date.now()
                if (Date.now() - lastSound < TAIL) send(data.packet)
            }
            // la sortie est vide, mais sans elle certains navigateurs ne font pas tourner le micro
            source.connect(node).connect(context.destination)
            this.stopMicrophone()
            this.microphone = { stream, source, node }
        }
        catch (error) {
            stream.getTracks().forEach(track => track.stop())
            throw error
        }
    }

    stopMicrophone() {
        if (!this.microphone) return
        const { stream, source, node } = this.microphone
        stream.getTracks().forEach(track => track.stop())
        source.disconnect()
        node.port.onmessage = null
        node.disconnect()
        this.microphone = null
    }

    /** Joue un paquet à la suite du précédent de la même personne */
    play(id, data, direct) {
        if (!this.context) return
        const bytes = new Uint8Array(data), buffer = this.context.createBuffer(1, bytes.length, RATE), samples = buffer.getChannelData(0)
        bytes.forEach((byte, i) => { samples[i] = DECODED[byte] })

        const now = this.context.currentTime, next = this.next.get(id) ?? 0
        // trop de retard accumulé : on saute ce paquet pour revenir au direct
        if (next > now + MAX_DELAY) return
        const at = next > now ? next : now + (direct ? DELAY : SLOW_DELAY), source = this.context.createBufferSource()
        source.buffer = buffer
        source.connect(this.context.destination)
        source.start(at)
        this.next.set(id, at + buffer.duration)
    }

    /** Deux notes : qui montent à l'arrivée, qui descendent au départ */
    chime(joined) {
        if (!this.context) return
        for (const [i, note] of (joined ? [440, 660] : [660, 440]).entries()) {
            const at = this.context.currentTime + i * 0.12, tone = this.context.createOscillator(), gain = this.context.createGain()
            tone.frequency.value = note
            gain.gain.setValueAtTime(0.08, at)
            gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2)
            tone.connect(gain).connect(this.context.destination)
            tone.start(at)
            tone.stop(at + 0.2)
        }
    }

    close() {
        this.stopMicrophone()
        this.context?.close()
        this.context = null
    }
}
