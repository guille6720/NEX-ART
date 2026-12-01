import Image from "next/image"

export function NexArtLogo({ width = 144 }: { width?: number }) {
  return (
    <Image
      src="/branding/logo-nex-art-v1.png"
      alt="NEX-ART"
      width={width}
      height={width / 3}
      loading="eager"
      className="block h-auto rounded-md bg-white"
    />
  )
}
