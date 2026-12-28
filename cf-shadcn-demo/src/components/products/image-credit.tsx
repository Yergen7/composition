import type { ImageCredit } from '../../../shared/inventory.ts'

// Автор, лицензия и ссылка на источник: их нужно показывать рядом с картинкой из интернета.
export function ImageCreditLine({ credit }: { credit: ImageCredit }) {
  const link = 'underline underline-offset-2'
  return (
    <p className="max-w-prose text-xs wrap-break-word text-muted-foreground">
      Фото: {credit.author}
      {' · '}
      {credit.licenseUrl ? (
        <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer" className={link}>
          {credit.license}
        </a>
      ) : (
        credit.license
      )}
      {' · '}
      <a href={credit.sourceUrl} target="_blank" rel="noopener noreferrer" className={link}>
        источник: {credit.sourceUrl.startsWith('https://icecat.biz/') ? 'Icecat' : 'Wikimedia Commons'}
      </a>
      {credit.changed && ' · изменено нейросетью (фон и свет)'}
    </p>
  )
}
