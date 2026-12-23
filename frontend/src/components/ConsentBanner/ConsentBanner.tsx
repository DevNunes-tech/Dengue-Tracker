import { useState } from "react"
import { Link } from "react-router-dom"
import "./ConsentBanner.css"

const CONSENT_KEY = "lgpdConsent"
const CONSENT_VERSION = "2026-12-23"

function ConsentBanner() {
  const [visible, setVisible] = useState(() => {
    try {
      const stored = localStorage.getItem(CONSENT_KEY)
      if (!stored) return true
      const parsed = JSON.parse(stored) as { version?: string }
      return parsed.version !== CONSENT_VERSION
    } catch {
      return true
    }
  })

  if (!visible) return null

  const accept = () => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ version: CONSENT_VERSION, acceptedAt: new Date().toISOString() })
      )
    } catch {
      // armazenamento indisponível: apenas fecha o banner nesta sessão
    }
    setVisible(false)
  }

  return (
    <div className="consent-banner" role="dialog" aria-label="Aviso de privacidade">
      <p>
        🦟 Usamos apenas armazenamento essencial para manter sua sessão e
        registrar este consentimento, conforme a LGPD. Ao continuar, você
        concorda com os nossos <Link to="/termos">Termos de Uso</Link> e a{" "}
        <Link to="/privacidade">Política de Privacidade</Link>.
      </p>
      <button type="button" className="consent-button" onClick={accept}>
        Entendi e concordo
      </button>
    </div>
  )
}

export default ConsentBanner
