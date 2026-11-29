/**
 * Connexion par e-mail et mot de passe. Pas d'inscription : Escale a un seul compte.
 * « Mot de passe oublié » envoie un lien de réinitialisation par e-mail.
 */
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { auth } from '../../data/auth'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import { AuthScreen } from './AuthScreen'

/** Paramètre d'URL du formulaire « mot de passe oublié ». */
const FORGOT_PARAM = 'mot-de-passe-oublie'

export function LoginPage() {
  // Le formulaire « mot de passe oublié » est une entrée d'historique : le bouton retour
  // (navigateur ou Android) ramène à la connexion au lieu de quitter l'application.
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const forgot = params.has(FORGOT_PARAM)
  const [email, setEmail] = useState('')

  function back() {
    if (window.history.state?.idx > 0) navigate(-1)
    else setParams({}, { replace: true })
  }

  return forgot ? (
    <ForgotPasswordForm email={email} onEmailChange={setEmail} onBack={back} />
  ) : (
    <SignInForm
      email={email}
      onEmailChange={setEmail}
      onForgot={() => setParams({ [FORGOT_PARAM]: '' })}
    />
  )
}

function SignInForm({
  email,
  onEmailChange,
  onForgot,
}: {
  email: string
  onEmailChange: (email: string) => void
  onForgot: () => void
}) {
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      // En cas de succès, l'AuthProvider reçoit la session et affiche l'application.
      await auth.signIn(email, password)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'La connexion a échoué.')
      setPending(false)
    }
  }

  return (
    <AuthScreen title="Connexion">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
        />
        <TextField
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-small text-brand">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending} className="mt-2">
          {pending ? 'Connexion…' : 'Se connecter'}
        </Button>
        <Button variant="ghost" onClick={onForgot}>
          Mot de passe oublié ?
        </Button>
      </form>
    </AuthScreen>
  )
}

function ForgotPasswordForm({
  email,
  onEmailChange,
  onBack,
}: {
  email: string
  onEmailChange: (email: string) => void
  onBack: () => void
}) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setStatus('pending')
    setError(null)
    try {
      await auth.requestPasswordReset(email, window.location.origin)
      setStatus('sent')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'L’envoi a échoué.')
      setStatus('idle')
    }
  }

  return (
    <AuthScreen title="Mot de passe oublié">
      {status === 'sent' ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-body text-ink">
            Si un compte existe pour {email}, un e-mail avec un lien de réinitialisation vient
            d’être envoyé.
          </p>
          <Button variant="secondary" onClick={onBack}>
            Retour à la connexion
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <p className="text-small text-ink-muted">
            Saisis ton e-mail : tu recevras un lien pour choisir un nouveau mot de passe.
          </p>
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
          />
          {error && (
            <p role="alert" className="text-small text-brand">
              {error}
            </p>
          )}
          <Button type="submit" disabled={status === 'pending'}>
            Envoyer le lien
          </Button>
          <Button variant="ghost" onClick={onBack}>
            Retour
          </Button>
        </form>
      )}
    </AuthScreen>
  )
}
