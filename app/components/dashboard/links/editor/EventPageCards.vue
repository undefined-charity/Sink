<script setup lang="ts">
// undefined-charity fork: the cards of a links-layout event page. Each card is
// a link with a title, a short description, an icon, a colour and its photos.
import type { EventPageCard } from '#shared/schemas/event-page'
import { ArrowDown, ArrowUp, Plus, Trash2 } from '@lucide/vue'
import { emptyEventPageCard, EVENT_PAGE_ICONS, EVENT_PAGE_MAX_CARD_IMAGES, EVENT_PAGE_MAX_CARDS } from '#shared/schemas/event-page'
import { eventLinkSlug } from '#shared/utils/event-page-links'

const props = defineProps<{
  slug: string
  idPrefix: string
  /** Page accent, shown for cards that have no colour of their own. */
  accent: string
}>()

const cards = defineModel<EventPageCard[]>({ required: true })

const { shortUrlLabel } = useShortDomains()

/** What a card's link does, in words: which short link it uses, or that it goes straight out. */
function linkHint(href: string): { kind: 'empty' | 'short' | 'direct' | 'invalid', address?: string } {
  const value = href.trim()
  if (!value)
    return { kind: 'empty' }
  if (/^https?:\/\//i.test(value))
    return { kind: 'direct' }
  const linkSlug = props.slug.trim() ? eventLinkSlug(value, props.slug.trim().toLowerCase()) : undefined
  return linkSlug ? { kind: 'short', address: shortUrlLabel(linkSlug) } : { kind: 'invalid' }
}

const ICON_LABELS: Record<EventPageCard['icon'], string> = {
  none: 'No icon',
  tree: 'Tree',
  tent: 'Tent',
  party: 'Party',
  spark: 'Spark',
  calendar: 'Calendar',
  ticket: 'Ticket',
  heart: 'Heart',
  music: 'Music',
  star: 'Star',
  link: 'Link',
}

function update<K extends keyof EventPageCard>(index: number, key: K, value: EventPageCard[K]) {
  cards.value = cards.value.map((card, i) => (i === index ? { ...card, [key]: value } : card))
}

function add() {
  cards.value = [...cards.value, emptyEventPageCard()]
}

function remove(index: number) {
  cards.value = cards.value.filter((_, i) => i !== index)
}

function move(index: number, by: number) {
  const target = index + by
  if (target < 0 || target >= cards.value.length)
    return
  const next = [...cards.value]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  cards.value = next
}
</script>

<template>
  <div class="space-y-4">
    <section
      v-for="(card, index) in cards"
      :key="index"
      class="space-y-4 rounded-xl border p-3"
      :aria-label="`Card ${index + 1}${card.title ? `: ${card.title}` : ''}`"
    >
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm font-medium">
          Card {{ index + 1 }}
        </p>
        <div class="flex gap-1">
          <Button type="button" variant="ghost" size="icon-sm" :disabled="index === 0" :aria-label="`Move card ${index + 1} up`" @click="move(index, -1)">
            <ArrowUp aria-hidden="true" class="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" :disabled="index === cards.length - 1" :aria-label="`Move card ${index + 1} down`" @click="move(index, 1)">
            <ArrowDown aria-hidden="true" class="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" :aria-label="`Remove card ${index + 1}`" @click="remove(index)">
            <Trash2 aria-hidden="true" class="size-4" />
          </Button>
        </div>
      </div>

      <FieldGroup>
        <div
          class="
            grid gap-4
            sm:grid-cols-[1fr_8rem]
          "
        >
          <Field>
            <FieldLabel :for="`${idPrefix}-card-${index}-title`">
              Title
            </FieldLabel>
            <Input :id="`${idPrefix}-card-${index}-title`" :model-value="card.title" placeholder="Furwood Campout" @update:model-value="update(index, 'title', String($event))" />
          </Field>
          <Field>
            <FieldLabel :for="`${idPrefix}-card-${index}-badge`">
              Badge (optional)
            </FieldLabel>
            <Input :id="`${idPrefix}-card-${index}-badge`" :model-value="card.badge" placeholder="21+" @update:model-value="update(index, 'badge', String($event))" />
          </Field>
        </div>
        <Field>
          <FieldLabel :for="`${idPrefix}-card-${index}-text`">
            Description
          </FieldLabel>
          <Input :id="`${idPrefix}-card-${index}-text`" :model-value="card.text" placeholder="A furry weekend retreat in the PNW" @update:model-value="update(index, 'text', String($event))" />
        </Field>
        <div
          class="
            grid gap-4
            sm:grid-cols-2
          "
        >
          <Field>
            <FieldLabel :for="`${idPrefix}-card-${index}-href`">
              Link
            </FieldLabel>
            <Input :id="`${idPrefix}-card-${index}-href`" :model-value="card.href" placeholder="/furwood" @update:model-value="update(index, 'href', String($event))" />
            <FieldDescription v-if="linkHint(card.href).kind === 'short'">
              Uses the short link <code>{{ linkHint(card.href).address }}</code>. Edit that link to change where the card goes. Its clicks are counted there.
            </FieldDescription>
            <FieldDescription v-else-if="linkHint(card.href).kind === 'direct'">
              Goes straight to this address. Clicks are not counted.
            </FieldDescription>
            <FieldDescription v-else-if="linkHint(card.href).kind === 'invalid'">
              Start with <code>/</code> for a short link under this page, or paste a full <code>https://</code> address.
            </FieldDescription>
            <FieldDescription v-else>
              Type a path such as <code>/tickets</code> to use a short link under this page, or paste a full <code>https://</code> address.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel :for="`${idPrefix}-card-${index}-label`">
              Shown address (optional)
            </FieldLabel>
            <Input :id="`${idPrefix}-card-${index}-label`" :model-value="card.label" placeholder="furwoodcampout.com" @update:model-value="update(index, 'label', String($event))" />
          </Field>
        </div>
        <div
          class="
            grid gap-4
            sm:grid-cols-2
          "
        >
          <Field>
            <FieldLabel :for="`${idPrefix}-card-${index}-icon`">
              Icon
            </FieldLabel>
            <Select :model-value="card.icon" @update:model-value="update(index, 'icon', $event as EventPageCard['icon'])">
              <SelectTrigger
                :id="`${idPrefix}-card-${index}-icon`" class="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="icon in EVENT_PAGE_ICONS" :key="icon" :value="icon">
                  {{ ICON_LABELS[icon] }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel :for="`${idPrefix}-card-${index}-accent`">
              Color
            </FieldLabel>
            <div class="flex items-center gap-2">
              <input
                :id="`${idPrefix}-card-${index}-accent`"
                type="color"
                class="
                  h-9 w-12 cursor-pointer rounded-md border bg-transparent p-1
                "
                :value="card.accent || accent"
                @input="update(index, 'accent', ($event.target as HTMLInputElement).value)"
              >
              <Input :model-value="card.accent" class="font-mono" placeholder="Page accent" :aria-label="`Card ${index + 1} color hex`" @update:model-value="update(index, 'accent', String($event))" />
            </div>
          </Field>
        </div>
        <Field>
          <FieldLabel :for="`${idPrefix}-card-${index}-photos`">
            Photos (optional)
          </FieldLabel>
          <DashboardLinksEditorImageListUploader
            :model-value="card.images"
            :slug="slug"
            :input-id="`${idPrefix}-card-${index}-photos`"
            :max="EVENT_PAGE_MAX_CARD_IMAGES"
            @update:model-value="update(index, 'images', $event)"
          />
          <FieldDescription>With two or more, visitors swipe between them. A photo fills a 16:9 frame, so click it to choose the part shown, or switch it to show the whole photo.</FieldDescription>
        </Field>
      </FieldGroup>
    </section>

    <Button type="button" variant="outline" class="w-full" :disabled="cards.length >= EVENT_PAGE_MAX_CARDS" @click="add">
      <Plus aria-hidden="true" class="size-4" />
      Add card
    </Button>
  </div>
</template>
