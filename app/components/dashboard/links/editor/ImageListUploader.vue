<script setup lang="ts">
// undefined-charity fork: several photos for an event page (a gallery, or a
// card's photos). Each is uploaded like the single header image; the list keeps
// their order and alt text.
import type { EventPageImage } from '#shared/schemas/event-page'
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, X } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { IMAGE_ALLOWED_TYPES, IMAGE_MAX_SIZE } from '#shared/utils/image'

const props = defineProps<{
  slug: string
  inputId: string
  /** Most photos this list may hold. */
  max: number
}>()

const images = defineModel<EventPageImage[]>({ required: true })

const { t } = useI18n()
const canUpload = computed(() => !!props.slug?.trim())
const full = computed(() => images.value.length >= props.max)
const uploading = ref(false)
const dragOver = ref(false)
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

async function uploadOne(file: File): Promise<string | undefined> {
  if (!IMAGE_ALLOWED_TYPES.includes(file.type)) {
    toast.error(t('links.form.image_invalid_type'), { description: file.name })
    return undefined
  }
  if (file.size > IMAGE_MAX_SIZE) {
    toast.error(t('links.form.image_size_limit'), { description: file.name })
    return undefined
  }
  const formData = new FormData()
  formData.append('file', file)
  formData.append('slug', props.slug)
  const result = await useAPI<{ url: string }>('/api/upload/image', { method: 'POST', body: formData })
  return result.url
}

async function handleFiles(files: File[]) {
  if (uploading.value || !files.length)
    return
  if (!canUpload.value) {
    toast.error(t('links.form.slug_required'))
    return
  }
  const room = props.max - images.value.length
  if (files.length > room)
    toast.error(`Only ${props.max} photos fit here`, { description: `${files.length - Math.max(room, 0)} left out.` })

  uploading.value = true
  try {
    // One at a time: the upload endpoint takes a single file per request.
    for (const file of files.slice(0, Math.max(room, 0))) {
      try {
        const src = await uploadOne(file)
        if (src)
          images.value = [...images.value, { src, alt: '', fit: 'cover', focusX: 50, focusY: 50 }]
      }
      catch (error) {
        console.error(error)
        toast.error(t('links.form.image_upload_failed'), {
          description: `${file.name}: ${error instanceof Error ? error.message : String(error)}`,
        })
      }
    }
  }
  finally {
    uploading.value = false
  }
}

function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  handleFiles([...(target.files ?? [])])
  target.value = ''
}

function onDrop(event: DragEvent) {
  dragOver.value = false
  handleFiles([...(event.dataTransfer?.files ?? [])])
}

function patch(index: number, changes: Partial<EventPageImage>) {
  images.value = images.value.map((image, i) => (i === index ? { ...image, ...changes } : image))
}

function setAlt(index: number, alt: string) {
  patch(index, { alt })
}

// A photo that fills the frame is cropped; clicking a spot moves that spot to
// the middle of the frame (as far as the photo's edges allow).
function setFocusFromClick(index: number, event: MouseEvent) {
  const img = (event.currentTarget as HTMLElement).querySelector('img')
  const image = images.value[index]
  // detail is 0 for a keyboard "click", which has no position.
  if (!img || !image || !img.naturalWidth || event.detail === 0)
    return
  const box = img.getBoundingClientRect()
  const scale = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight)
  const axis = (click: number, size: number, natural: number, focus: number) => {
    const overflow = natural * scale - size
    if (overflow < 1)
      return 50
    const point = click + overflow * focus / 100
    return Math.round(Math.min(Math.max((point - size / 2) / overflow, 0), 1) * 100)
  }
  patch(index, {
    focusX: axis(event.clientX - box.left, box.width, img.naturalWidth, image.focusX),
    focusY: axis(event.clientY - box.top, box.height, img.naturalHeight, image.focusY),
  })
}

const NUDGES: Record<string, [number, number]> = {
  ArrowLeft: [-5, 0],
  ArrowRight: [5, 0],
  ArrowUp: [0, -5],
  ArrowDown: [0, 5],
}

function nudgeFocus(index: number, event: KeyboardEvent) {
  const step = NUDGES[event.key]
  const image = images.value[index]
  if (!step || !image)
    return
  event.preventDefault()
  const clamp = (value: number) => Math.min(Math.max(value, 0), 100)
  patch(index, { focusX: clamp(image.focusX + step[0]), focusY: clamp(image.focusY + step[1]) })
}

function remove(index: number) {
  images.value = images.value.filter((_, i) => i !== index)
}

function move(index: number, by: number) {
  const target = index + by
  if (target < 0 || target >= images.value.length)
    return
  const next = [...images.value]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  images.value = next
}
</script>

<template>
  <div class="space-y-3">
    <input
      :id="inputId"
      ref="fileInput"
      type="file"
      name="images"
      accept="image/jpeg,image/png,image/webp,image/gif"
      multiple
      class="hidden"
      :disabled="!canUpload || uploading || full"
      @change="onFileChange"
    >

    <ul
      v-if="images.length"
      class="
        grid gap-3
        sm:grid-cols-2
      "
    >
      <li v-for="(image, index) in images" :key="image.src" class="space-y-2">
        <AspectRatio
          :ratio="16 / 9" class="relative overflow-hidden rounded-md bg-muted"
        >
          <button
            v-if="image.fit === 'cover'"
            type="button"
            class="block size-full cursor-crosshair"
            :aria-label="`Photo ${index + 1}: choose the part to keep in view. Click a spot, or use the arrow keys.`"
            @click="setFocusFromClick(index, $event)"
            @keydown="nudgeFocus(index, $event)"
          >
            <img
              :src="image.src" :alt="image.alt || `Photo ${index + 1}`" class="
                size-full object-cover
              "
              :style="{ objectPosition: `${image.focusX}% ${image.focusY}%` }"
            >
          </button>
          <img
            v-else
            :src="image.src" :alt="image.alt || `Photo ${index + 1}`" class="
              size-full object-contain
            "
          >
          <div class="absolute top-2 right-2 flex gap-1">
            <Button
              type="button" variant="secondary" size="icon-sm"
              :disabled="index === 0"
              :aria-label="`Move photo ${index + 1} earlier`"
              @click="move(index, -1)"
            >
              <ChevronLeft aria-hidden="true" class="size-4" />
            </Button>
            <Button
              type="button" variant="secondary" size="icon-sm"
              :disabled="index === images.length - 1"
              :aria-label="`Move photo ${index + 1} later`"
              @click="move(index, 1)"
            >
              <ChevronRight aria-hidden="true" class="size-4" />
            </Button>
            <Button
              type="button" variant="destructive" size="icon-sm"
              :aria-label="`Remove photo ${index + 1}`"
              @click="remove(index)"
            >
              <X aria-hidden="true" class="size-4" />
            </Button>
          </div>
        </AspectRatio>
        <Select :model-value="image.fit" @update:model-value="patch(index, { fit: $event as EventPageImage['fit'] })">
          <SelectTrigger class="w-full" :aria-label="`How photo ${index + 1} fits its frame`">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cover">
              Fill the frame (click the photo to choose the part shown)
            </SelectItem>
            <SelectItem value="whole">
              Show the whole photo
            </SelectItem>
          </SelectContent>
        </Select>
        <Input
          :model-value="image.alt"
          :aria-label="`Description of photo ${index + 1}`"
          placeholder="Describe the photo (for screen readers)"
          @update:model-value="setAlt(index, String($event))"
        />
      </li>
    </ul>

    <Button
      type="button"
      variant="outline"
      class="w-full"
      :class="dragOver ? 'border-primary' : ''"
      :disabled="!canUpload || uploading || full"
      :aria-busy="uploading"
      @click="fileInput?.click()"
      @drop.prevent="onDrop"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
    >
      <Loader2
        v-if="uploading" aria-hidden="true" class="
          size-4
          motion-safe:animate-spin
        "
      />
      <ImagePlus v-else aria-hidden="true" class="size-4" />
      <template v-if="!canUpload">
        {{ $t('links.form.slug_required') }}
      </template>
      <template v-else-if="full">
        {{ max }} photos is the most this holds
      </template>
      <template v-else>
        Add photos ({{ images.length }} of {{ max }})
      </template>
    </Button>
  </div>
</template>
