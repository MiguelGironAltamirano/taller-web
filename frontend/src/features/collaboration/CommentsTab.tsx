import { useId, useState } from 'react'
import { errorMessage } from '../../shared/api/errors'
import { QueryErrorState } from '../../shared/api/QueryErrorState'
import type { CommentItem, RequestDetailView } from '../../shared/domain'
import { dateLong } from '../../shared/lib/format'
import { Alert, Avatar, Icon, Input } from '../../shared/ui'
import { useAddComment, useComments } from './api'

type Props = { request: RequestDetailView; currentUserName: string }

const MAX_LENGTH = 1000

/** Pestaña "Comentarios": conversación de la solicitud y campo para escribir. */
export function CommentsTab({ request, currentUserName }: Props) {
  const errorId = useId()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const add = useAddComment(request.code)
  const commentsQuery = useComments(request.code)
  const { data: remoteComments } = commentsQuery
  const [text, setText] = useState('')

  const comments: CommentItem[] = remoteComments
    ? remoteComments.map((c) => ({
        id: c.id,
        author: c.authorName,
        text: c.text,
        at: Date.parse(c.createdAt),
      }))
    : request.comments

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    setSubmitError(null)
    try {
      await add.mutateAsync({ text: value })
      setText('')
    } catch (err) {
      setSubmitError(errorMessage(err, 'No pudimos enviar el comentario.'))
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {commentsQuery.isError && !remoteComments ? (
        <QueryErrorState what="los comentarios" query={commentsQuery} compact />
      ) : (
        comments.length === 0 && <div className="text-muted">Aún no hay comentarios.</div>
      )}
      {comments.map((c) => (
        <div key={c.id} className="flex gap-2.5">
          <Avatar name={c.author} size="md" tone={c.author === currentUserName ? 'primary' : 'neutral'} />
          <div className="min-w-0 flex-1">
            <div className="text-[13px]">
              <b>{c.author}</b> <span className="text-muted">· {dateLong(c.at)}</span>
            </div>
            <div className="mt-1 rounded-[0_10px_10px_10px] bg-surface2 px-3 py-2 leading-normal">{c.text}</div>
          </div>
        </div>
      ))}
      {submitError && <div id={errorId}><Alert>{submitError}</Alert></div>}
      <form onSubmit={submit} className="mt-1 flex gap-2">
        <Input
          value={text}
          maxLength={MAX_LENGTH}
          onChange={(e) => setText(e.target.value)}
          aria-label="Escribe un comentario"
          aria-invalid={!!submitError}
          aria-describedby={submitError ? errorId : undefined}
          placeholder="Escribe un comentario"
          className="min-w-0 flex-1"
        />
        <button
          type="submit"
          aria-label="Enviar"
          disabled={add.isPending}
          className="grid h-10 w-11 place-items-center rounded-lg border-0 bg-primary text-on-primary shadow-[0_1px_2px_rgb(0_0_0/0.14)] enabled:hover:bg-primary-hover enabled:active:translate-y-px enabled:active:bg-primary-active disabled:opacity-55"
        >
          <Icon name="send" />
        </button>
      </form>
    </div>
  )
}
