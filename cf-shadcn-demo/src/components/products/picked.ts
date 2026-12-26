import type { ImageCredit } from '../../../shared/inventory.ts'

/** Картинка, выбранная в редакторе. В KV она попадёт после «Сохранить». */
export type Picked = {
  blob: Blob
  source: 'photo' | 'improved' | 'generated' | 'found' | 'found-improved'
  /** Автор и лицензия, если картинка найдена в интернете */
  credit?: ImageCredit
}
