import Image from 'next/image'

type Props = {
  image: string
  title: string
  description: string
  children?: React.ReactNode
}

export function SectionBanner({ image, title, description, children }: Props) {
  return (
    <div className="flex flex-col gap-4 overflow-hidden rounded-xl border bg-card sm:flex-row sm:items-stretch">
      <div className="relative h-32 w-full shrink-0 sm:h-auto sm:w-48">
        <Image src={image} alt="" fill className="object-cover" sizes="(min-width: 640px) 192px, 100vw" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-3 px-5 pb-5 sm:py-5 sm:pl-0 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="font-serif text-2xl font-semibold text-primary">{title}</h2>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>
        </div>
        {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      </div>
    </div>
  )
}
