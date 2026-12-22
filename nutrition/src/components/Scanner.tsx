import { Camera, Keyboard, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { isValidBarcode } from '../engine/openfoodfacts'
import { Button, inputClass } from './ui'

/**
 * Lecture de code-barres avec la caméra (ZXing, compatible Safari iPhone),
 * avec saisie manuelle en secours.
 */
export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'idle' | 'starting' | 'scanning' | 'error'>('idle')
  const [error, setError] = useState('')
  const [manual, setManual] = useState('')
  const controls = useRef<{ stop: () => void } | null>(null)
  const done = useRef(false)

  useEffect(() => () => controls.current?.stop(), [])

  const start = async () => {
    setState('starting')
    setError('')
    done.current = false
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('nocam')
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      const { BarcodeFormat, DecodeHintType } = await import('@zxing/library')
      const hints = new Map()
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E])
      const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 })
      controls.current = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, video.current!, (result) => {
        if (result && !done.current) {
          const code = result.getText()
          if (isValidBarcode(code)) {
            done.current = true
            controls.current?.stop()
            setState('idle')
            if ('vibrate' in navigator) navigator.vibrate(60)
            onCode(code)
          }
        }
      })
      setState('scanning')
    } catch (e) {
      setState('error')
      const name = (e as Error).name
      setError(
        name === 'NotAllowedError'
          ? 'L’accès à la caméra a été refusé. Sur iPhone : Réglages → Safari → Caméra → Autoriser. Vous pouvez aussi saisir le code à la main.'
          : 'Caméra indisponible sur cet appareil. Saisissez le code-barres à la main (les chiffres sous les barres).',
      )
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-ink/90">
        <video ref={video} className="h-full w-full object-cover" playsInline muted />
        {state === 'scanning' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-28 w-4/5 rounded-2xl border-4 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        {state !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
            {state === 'starting' ? <Loader2 className="animate-spin" size={32} /> : <Camera size={32} />}
            <p className="text-sm opacity-90">{state === 'error' ? error : 'Visez le code-barres du produit.'}</p>
            {state !== 'starting' && (
              <Button onClick={start} icon={<Camera size={18} />}>
                {state === 'error' ? 'Réessayer' : 'Activer la caméra'}
              </Button>
            )}
          </div>
        )}
      </div>
      {state === 'scanning' && (
        <Button block variant="secondary" onClick={() => (controls.current?.stop(), setState('idle'))}>
          Arrêter la caméra
        </Button>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const c = manual.replace(/\D/g, '')
          if (isValidBarcode(c)) onCode(c)
        }}
      >
        <div className="relative flex-1">
          <Keyboard size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input className={inputClass + ' pl-11'} inputMode="numeric" placeholder="Ou tapez le code-barres" value={manual} onChange={(e) => setManual(e.target.value)} aria-label="Code-barres" />
        </div>
        <Button type="submit" size="lg" disabled={!isValidBarcode(manual.replace(/\D/g, ''))}>
          OK
        </Button>
      </form>
    </div>
  )
}
