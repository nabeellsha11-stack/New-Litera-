import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { submitGoogle } from '../../hooks/useAuth'
import { useLang, useT } from '../../i18n'

// The OAuth client ID of the Google Cloud project. It is public (it is in every page that shows the button), so it is
// kept in frontend/.env.local as VITE_GOOGLE_CLIENT_ID. Vite reads it when it starts. Without it, no button is shown.
// The client SECRET is not used here and must never be put in the frontend.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

interface Props {
  role: 'reader' | 'writer'
  /** Called after the visitor is signed in. */
  onDone: () => void
  /** Called with a message to show when Google or our server said no. */
  onError: (message: string) => void
}

/**
 * "Lanjutkan dengan Google". Google's own button gives the page a signed ID token; the server checks it
 * (POST /api/auth/google) and starts the same login as a password does. It signs in an existing account or makes a new one.
 */
export function GoogleButton({ role, onDone, onError }: Props) {
  const t = useT()
  const lang = useLang()
  if (!CLIENT_ID) return null
  return (
    <GoogleOAuthProvider key={lang} clientId={CLIENT_ID} locale={lang}>
      <div className="auth__google">
        <GoogleLogin
          text="continue_with"
          shape="rectangular"
          theme="outline"
          size="large"
          width="320"
          onSuccess={async (response) => {
            if (!response.credential) return onError(t('auth.googleFailed'))
            const message = await submitGoogle(role, response.credential)
            if (message) onError(message)
            else onDone()
          }}
          onError={() => onError(t('auth.googleCancelled'))}
        />
      </div>
    </GoogleOAuthProvider>
  )
}
