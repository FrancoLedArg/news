'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { type PathValue, useForm, useWatch } from 'react-hook-form'

import { restorePostsFromTrash, sendPostToTrash } from '@/actions/postTrash'
import {
  createPostAction,
  discardDraftAction,
  publishPostAction,
  savePostAction,
  unpublishPostAction,
} from '@/actions/posts'
import { useLeaveGuard } from '@/components/admin/AdminLink'
import { AdminCrumbs } from '@/components/admin/AdminPage'
import { Dialog } from '@/components/admin/Dialog'
import { type EditorPhoto, PostEditor } from '@/components/admin/PostEditor'
import { useToast } from '@/components/admin/Toasts'
import { timeZone } from '@/utils/argentinaTime'
import type { PostForEdit } from '@/utils/db/posts'
import type { PostFields } from '@/utils/postInput'
import { type Missing, missingToPublish } from '@/utils/postMissing'
import { postState, postStateNames } from '@/utils/postState'
import { readingMinutes } from '@/utils/readingMinutes'
import { failedMessage } from '@/utils/refused'

import { type Category, CategoryField } from './CategoryField'
import { type Cover, CoverField } from './CoverField'
import { MoreMenu } from './MoreMenu'
import { useAutosave } from './useAutosave'

type Saved = PostForEdit

// Each field's id: the "Falta" buttons jump to it.
const ids: Record<Missing['field'], string> = {
  categoryIds: 'post-categories',
  title: 'post-title',
  summary: 'post-summary',
  coverImageId: 'post-cover',
  body: 'post-body',
}
const failedSave = 'No se pudo guardar. Se reintentará.'

/** What the form holds that may not be saved yet. */
type Held = {
  values: PostFields
  cover: Cover | null
  photos: EditorPhoto[]
  categories: Category[]
}

/**
 * After Nueva nota's first save the address becomes /notas/[id] (#170). A later refresh of the page (a server action
 * that refreshes the site, like + Nueva categoría) then draws the [id] page: a new form, mounted before this one is
 * gone. It takes over what this one holds, and saves what is missing.
 * shortcut: module state, so it assumes one post form per tab; move it into a layout shared by nueva/ and [id]/ if a
 * second form can ever mount at once.
 */
let carried: (Held & { id: number }) | null = null

const fieldsOf = (post: PostFields): PostFields => ({
  title: post.title,
  summary: post.summary,
  categoryIds: post.categoryIds,
  coverImageId: post.coverImageId,
  coverCaption: post.coverCaption,
  photoCredit: post.photoCredit,
  body: post.body,
  credits: post.credits,
})

const empty: PostFields = {
  title: '',
  summary: '',
  categoryIds: [],
  coverImageId: null,
  coverCaption: '',
  photoCredit: '',
  body: null,
  credits: '',
}

const publishedOn = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/**
 * The post form (#106 "Como la nota", look A): one column in the post page's order, the "Falta" box on top, and
 * the state and buttons in a bar under the breadcrumb. No Guardar: it saves by itself (#170) — the row before the
 * first publish, `draft` after — and only a failure shows a message. Without `post` it is Nueva nota; its first
 * autosave creates the post and changes the address to `/notas/[id]` without a reload.
 */
export function PostForm({
  post,
  categories: allCategories,
  author,
  canPublish,
}: {
  post?: Saved
  categories: Category[]
  author: string | null
  canPublish: boolean
}) {
  const router = useRouter()
  const toast = useToast()
  const [start] = useState(() => {
    const saved = post ? fieldsOf(post) : empty
    const held: Held =
      post && carried?.id === post.id
        ? carried
        : {
            values: saved,
            cover: post?.cover ?? null,
            photos: post?.photos ?? [],
            categories: allCategories,
          }
    return { saved, held }
  })
  // React Hook Form holds the fields (#165); the autosave follows them through useWatch. No resolver: nothing is
  // submitted, and Publicar checks with missingToPublish.
  const form = useForm<PostFields>({ defaultValues: start.held.values })
  // Every key has a default, so the watched values are whole PostFields.
  const values = useWatch({ control: form.control }) as PostFields
  const [cover, setCover] = useState(start.held.cover)
  const [categories, setCategories] = useState(start.held.categories)
  const [photos, setPhotos] = useState(start.held.photos)
  // A new key loads the text again in the editor (Descartar).
  const [textVersion, setTextVersion] = useState(0)
  const addPhoto = useCallback(
    (photo: EditorPhoto) => setPhotos((all) => [...all.filter((p) => p.id !== photo.id), photo]),
    [],
  )
  const [id, setId] = useState(post?.id)
  const idRef = useRef(post?.id)
  const [slug, setSlug] = useState(post?.slug ?? null)
  const [hasDraft, setHasDraft] = useState(post?.hasDraft ?? false)
  const [publishedAt, setPublishedAt] = useState(post?.publishedAt ?? null)
  const [live, setLive] = useState(Boolean(post?.published))
  const [refusal, setRefusal] = useState<string>()
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<'discard' | 'unpublish' | null>(null)

  const state = postState({ publishedAt, published: live, hasDraft })
  const set = <K extends keyof PostFields>(key: K, value: PathValue<PostFields, K>) =>
    form.setValue(key, value, { shouldDirty: true })

  const save = useCallback(async (fields: PostFields) => {
    const id = idRef.current
    const result = await (id === undefined
      ? createPostAction(fields)
      : savePostAction({ ...fields, id }))
    const data = result?.data
    if (!data) {
      // A rule's reason stays on screen; any other failure is retried.
      setRefusal(result?.serverError === failedMessage ? undefined : result?.serverError)
      return false
    }
    setRefusal(undefined)
    setSlug(data.slug)
    setHasDraft(data.hasDraft)
    if (idRef.current === undefined) {
      idRef.current = data.id
      setId(data.id)
      window.history.replaceState(null, '', `/notas/${data.id}`)
    }
    return true
  }, [])
  const { flush, reset, failed, unsaved } = useAutosave(values, save, start.saved)

  // Hand what this form holds to the form that may replace it (see `carried`); gone once this one is.
  useEffect(() => {
    if (id !== undefined) carried = { id, values, cover, photos, categories }
  })
  useEffect(() => () => void (carried = null), [])
  // On a phone the editor's toolbar sticks right under this bar, whose height changes as its buttons wrap (#122).
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const page = document.documentElement.style
    const observer = new ResizeObserver(([entry]) =>
      page.setProperty('--post-bar', `${entry.borderBoxSize[0].blockSize}px`),
    )
    observer.observe(bar.current!)
    return () => {
      observer.disconnect()
      page.removeProperty('--post-bar')
    }
  }, [])
  // Leaving through a link inside the admin saves first; a reload or closing the tab gets the browser's warning.
  useLeaveGuard(unsaved, flush)

  const missing = missingToPublish(values)
  const isMissing = (field: Missing['field']) => tried && missing.some((m) => m.field === field)
  const jump = (field: Missing['field']) => {
    const target = document.getElementById(ids[field])
    target?.scrollIntoView({ block: 'center' })
    target?.focus({ preventScroll: true })
  }

  /** Runs an action after saving what was typed; a failure shows a toast. */
  async function run(action: () => Promise<{ ok: boolean; message?: string }>) {
    setBusy(true)
    try {
      if (!(await flush())) return toast({ message: failedSave, tone: 'error' })
      const { ok, message } = await action()
      if (!ok) return toast({ message: message ?? failedMessage, tone: 'error' })
      if (message) toast({ message })
      // The menu's counts.
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  const publish = () => {
    setTried(true)
    if (missing.length > 0) {
      toast({ message: 'No se pudo publicar. Revise los campos marcados.', tone: 'error' })
      return jump(missing[0].field)
    }
    void run(async () => {
      const result = await publishPostAction({ ...values, id: idRef.current })
      const data = result?.data
      if (!data) return { ok: false, message: result?.serverError }
      if (data.missing.length > 0)
        return { ok: false, message: 'No se pudo publicar. Revise los campos marcados.' }
      setPublishedAt(data.publishedAt)
      setHasDraft(false)
      setLive(true)
      return { ok: true, message: live ? 'Cambios publicados.' : 'Publicada.' }
    })
  }

  const discard = () =>
    run(async () => {
      const result = await discardDraftAction({ id: idRef.current! })
      const saved = result?.data
      if (!saved) return { ok: false, message: result?.serverError }
      const fields = fieldsOf(saved)
      reset(fields)
      form.reset(fields)
      setCover(saved.cover)
      setPhotos(saved.photos)
      setTextVersion((v) => v + 1)
      setHasDraft(false)
      return { ok: true, message: 'Cambios descartados.' }
    })

  const unpublish = () =>
    run(async () => {
      const result = await unpublishPostAction({ id: idRef.current! })
      if (!result || result.serverError) return { ok: false, message: result?.serverError }
      setLive(false)
      return { ok: true, message: 'Nota despublicada.' }
    })

  async function trash() {
    await flush()
    const postId = idRef.current!
    const result = await sendPostToTrash({ id: postId })
    if (!result || result.serverError)
      return toast({ message: result?.serverError ?? failedMessage, tone: 'error' })
    toast({
      message: 'Nota enviada a la Papelera',
      action: {
        label: 'Deshacer',
        onClick: () =>
          void restorePostsFromTrash({ ids: [postId], asBefore: true }).then(() =>
            router.push(`/notas/${postId}`),
          ),
      },
    })
    router.push('/notas')
  }

  async function preview() {
    // Opened before the save so the browser doesn't block it; it loads once what was typed is saved.
    const tab = window.open('about:blank', '_blank')
    await flush()
    if (tab) tab.location.href = `/vista-previa/${idRef.current}`
  }

  const counter = (value: string, max: number) => (
    <span className="justify-self-end text-[12px] text-muted tabular-nums">
      {value.length} / {max}
    </span>
  )
  const required = (field: Missing['field']) =>
    isMissing(field) && <p className="text-[12.5px] text-hot-fg">Este campo es obligatorio.</p>

  return (
    <>
      <AdminCrumbs
        crumbs={[{ label: 'Notas', href: '/notas' }, { label: values.title || 'Nueva nota' }]}
      />
      <div
        ref={bar}
        className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-line bg-canvas px-4 py-2.5 lg:px-9 lg:py-3"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <h1 className="sr-only">{post ? values.title || 'Nota sin título' : 'Nueva nota'}</h1>
          <span className="flex items-center gap-2">
            Estado: <b className="font-semibold text-fg">{postStateNames[state]}</b>
          </span>
          {(failed || refusal) && (
            <p role="alert" className="font-medium text-hot-fg">
              {refusal ?? failedSave}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <button
            type="button"
            className="btn-ghost px-3.5 py-[9px]"
            disabled={id === undefined}
            onClick={preview}
          >
            Vista previa
          </button>
          {hasDraft && publishedAt && (
            <button
              type="button"
              className="btn-ghost px-3.5 py-[9px]"
              disabled={busy}
              onClick={() => setAsking('discard')}
            >
              Descartar
            </button>
          )}
          {canPublish && (
            <button
              type="button"
              className="btn px-4 py-[9px] max-sm:flex-1"
              disabled={busy || state === 'publicada'}
              onClick={publish}
            >
              {live ? 'Publicar cambios' : 'Publicar'}
            </button>
          )}
          <MoreMenu
            onUnpublish={live && canPublish ? () => setAsking('unpublish') : undefined}
            onTrash={id === undefined ? undefined : trash}
          />
        </div>
      </div>

      <div className="grid w-full max-w-[892px] grid-cols-[minmax(0,1fr)] content-start gap-6 self-center px-4 pt-6 pb-16 lg:px-9 lg:pt-7">
        {missing.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-ui bg-hot px-3.5 py-2.5 text-[13.5px] text-hot-fg">
            <b>Falta:</b>
            {missing.map((m) => (
              <button
                key={m.field}
                type="button"
                onClick={() => jump(m.field)}
                className="cursor-pointer rounded-full border border-hot-line/45 bg-canvas px-2.5 py-1 text-[12.5px] font-semibold hover:border-hot-line"
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        <Field label="Categorías" htmlFor={ids.categoryIds} required>
          <CategoryField
            id={ids.categoryIds}
            categories={categories}
            picked={values.categoryIds}
            invalid={isMissing('categoryIds')}
            onPick={(picked) => set('categoryIds', picked)}
            onCreated={(category) =>
              setCategories((all) =>
                [...all, category].sort((a, b) => a.name.localeCompare(b.name, 'es')),
              )
            }
          />
          {required('categoryIds')}
        </Field>

        <Field label="Título" htmlFor={ids.title} required>
          <textarea
            id={ids.title}
            rows={2}
            maxLength={80}
            placeholder="Título de la nota"
            className="field resize-none text-[14.5px] leading-[1.45] aria-invalid:border-hot-line max-sm:min-h-[84px]"
            aria-invalid={isMissing('title') || undefined}
            value={values.title}
            onChange={(e) => set('title', e.target.value.replace(/\n/g, ' '))}
          />
          {counter(values.title, 80)}
          {required('title')}
        </Field>

        <Field label="Bajada" htmlFor={ids.summary} required>
          <textarea
            id={ids.summary}
            rows={2}
            maxLength={200}
            placeholder="Una o dos frases que cuentan de qué se trata."
            className="field resize-none text-[14.5px] leading-[1.45] aria-invalid:border-hot-line max-sm:min-h-[108px]"
            aria-invalid={isMissing('summary') || undefined}
            value={values.summary}
            onChange={(e) => set('summary', e.target.value.replace(/\n/g, ' '))}
          />
          {counter(values.summary, 200)}
          {required('summary')}
        </Field>

        <ul
          aria-label="Datos de la nota"
          className="flex flex-wrap gap-x-[18px] gap-y-1 border-y border-line py-2.5 text-[13px] text-muted"
        >
          <li>
            Escrita por <b className="font-medium text-fg">{author ?? '—'}</b>
          </li>
          <li>
            {publishedAt ? `Publicada el ${publishedOn.format(publishedAt)}` : 'Sin publicar'}
          </li>
          <li>{readingMinutes(values.body)} min de lectura</li>
          {slug && <li className="max-w-[360px] truncate">/nota/{slug}</li>}
        </ul>

        <Field label="Foto de portada" htmlFor={ids.coverImageId} required>
          <CoverField
            id={ids.coverImageId}
            cover={cover}
            caption={values.coverCaption}
            credit={values.photoCredit}
            invalid={isMissing('coverImageId')}
            onCover={(picked) => {
              setCover(picked)
              set('coverImageId', picked?.id ?? null)
            }}
            onCaption={(value) => set('coverCaption', value)}
            onCredit={(value) => set('photoCredit', value)}
          />
          {required('coverImageId')}
        </Field>

        {/* The cards show what is missing in them (red lines), once Publicar was tried. */}
        <Field label="Texto" htmlFor={ids.body}>
          <PostEditor
            key={textVersion}
            id={ids.body}
            body={values.body}
            photos={photos}
            onPhoto={addPhoto}
            tried={tried}
            onChange={(body) => set('body', body)}
          />
        </Field>

        <Field label="Créditos de la nota" htmlFor="post-credits">
          <input
            id="post-credits"
            className="field text-[14.5px]"
            maxLength={500}
            placeholder="Por ejemplo: Texto: Martín Ríos"
            value={values.credits}
            onChange={(e) => set('credits', e.target.value)}
          />
        </Field>
      </div>

      <Dialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={asking === 'discard' ? '¿Descartar los cambios?' : '¿Despublicar la nota?'}
        description={
          asking === 'discard'
            ? 'La nota vuelve a como está publicada. No se puede deshacer.'
            : 'Sale del sitio enseguida. Puede volver a publicarla después.'
        }
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setAsking(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const what = asking
                setAsking(null)
                void (what === 'discard' ? discard() : unpublish())
              }}
            >
              {asking === 'discard' ? 'Descartar' : 'Despublicar'}
            </button>
          </>
        }
      />
    </>
  )
}

/** A label over its field; required ones get the red "*". */
function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="grid gap-[7px]">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold">
        {label}
        {required && (
          <i aria-hidden="true" className="ms-0.5 text-hot-line not-italic">
            *
          </i>
        )}
      </label>
      {children}
    </div>
  )
}
