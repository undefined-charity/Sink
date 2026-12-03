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
          images.value = [...images.value, { src, alt: '' }]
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

function setAlt(index: number, alt: string) {
  images.value = images.value.map((image, i) => (i === index ? { ...image, alt } : image))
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
        <AspectRatio :ratio="16 / 9" class="relative">
          <img
            :src="image.src" :alt="image.alt || `Photo ${index + 1}`" class="
              size-full rounded-md object-cover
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
