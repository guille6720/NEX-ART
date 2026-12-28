"use client"

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import SignatureCanvas from "react-signature-canvas"
import { Button } from "@/components/ui/button"

export type SignaturePadHandle = {
  clear: () => void
  isEmpty: () => boolean
  toPngDataUrl: () => string | null
}

export const SignaturePad = forwardRef<
  SignaturePadHandle,
  { onEmptyChange?: (isEmpty: boolean) => void }
>(function SignaturePad({ onEmptyChange }, ref) {
  const padRef = useRef<SignatureCanvas | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ width: 320, height: 180 })
  const drawnSizeRef = useRef(size)

  useImperativeHandle(ref, () => ({
    clear() {
      padRef.current?.clear()
      onEmptyChange?.(true)
    },
    isEmpty() {
      return padRef.current?.isEmpty() ?? true
    },
    toPngDataUrl() {
      const pad = padRef.current
      if (!pad || pad.isEmpty()) return null
      try {
        return pad.getTrimmedCanvas().toDataURL("image/png")
      } catch {
        return pad.getCanvas().toDataURL("image/png")
      }
    },
  }))

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return

    const update = () => {
      const width = Math.max(280, Math.floor(frame.clientWidth))
      const height = Math.max(160, Math.round(width * 0.55))
      setSize((current) =>
        current.width === width && current.height === height ? current : { width, height },
      )
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  // Cambiar el tamaño del canvas borra lo dibujado: se vuelve a trazar la firma a la nueva escala.
  useLayoutEffect(() => {
    const previous = drawnSizeRef.current
    drawnSizeRef.current = size
    const pad = padRef.current
    if (!pad || previous === size || pad.isEmpty()) return

    const scale = Math.min(size.width / previous.width, size.height / previous.height)
    pad.fromData(
      pad.toData().map((stroke) =>
        stroke.map((point) => Object.assign(point, { x: point.x * scale, y: point.y * scale })),
      ),
    )
  }, [size])

  return (
    <div className="grid gap-3">
      <div
        ref={frameRef}
        className="relative overflow-hidden rounded-2xl border-2 border-neutral-900 bg-white touch-none"
      >
        <SignatureCanvas
          ref={padRef}
          penColor="#111111"
          minWidth={1.2}
          maxWidth={2.8}
          throttle={16}
          clearOnResize={false}
          canvasProps={{
            width: size.width,
            height: size.height,
            className: "block h-auto w-full touch-none",
            style: { width: "100%", height: `${size.height}px` },
            "aria-label": "Lienzo de firma",
          }}
          onEnd={() => onEmptyChange?.(Boolean(padRef.current?.isEmpty()))}
        />
        <div className="pointer-events-none absolute inset-x-6 bottom-8 border-t border-dashed border-neutral-400" />
        <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[11px] text-neutral-400">
          Firmá acá
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => {
          padRef.current?.clear()
          onEmptyChange?.(true)
        }}
      >
        Limpiar firma
      </Button>
    </div>
  )
})
