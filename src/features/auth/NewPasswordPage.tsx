/** Choix d'un nouveau mot de passe, après le lien « mot de passe oublié ». */
import { useState, type FormEvent } from 'react'
import { auth } from '../../data/auth'
import { Button } from '../../ui/Button'
import { TextField } from '../../ui/TextField'
import { AuthScreen } from './AuthScreen'

export function NewPasswordPage({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await auth.updatePassword(password)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'La modification a échoué.')
      setPending(false)
    }
  }

  return (
    <AuthScreen title="Nouveau mot de passe">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-small text-ink-muted">
          Au moins 10 caractères, avec majuscules, minuscules et chiffres.
        </p>
        <TextField
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <TextField
          label="Confirmation"
          type="password"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-small text-brand">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          Enregistrer
        </Button>
      </form>
    </AuthScreen>
  )
}
