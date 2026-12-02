import { useState } from 'react'
import { Download, Play } from 'lucide-react'
import { GRAMMAR_LESSONS, grammarAsset } from '@/data/grammarNotebook'
import { Card } from '@/components/ui/Card'
import { useApp } from '@/store/useApp'
import { tr } from '@/i18n'

export function KidsGrammar() {
  const grade = useApp((s) => s.settings.gradeLevel)
  const [openId, setOpenId] = useState<string | null>(null)
  const sorted = [...GRAMMAR_LESSONS].sort((a, b) => Number(b.grade === grade) - Number(a.grade === grade) || a.grade - b.grade || a.unit - b.unit || a.lesson - b.lesson)

  return (
    <div className="space-y-4" data-testid="grammar-notebook">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-main sm:text-3xl">📓 {tr('Grammar notebook')}</h1>
        <p className="mt-1 text-xs text-muted">{tr('A short video and a notebook page for every English lesson.')}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {sorted.map((lesson) => {
          const open = openId === lesson.id
          return (
            <Card key={lesson.id} className="p-3" data-testid={`grammar-${lesson.id}`}>
              <button
                className="flex w-full items-center gap-3 text-start"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : lesson.id)}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sun/20 text-sun">
                  <Play className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold text-muted">
                    {lesson.review
                      ? tr('Preparatory {n} · Review {r} · Lesson {l}', { n: lesson.grade, r: lesson.review, l: lesson.lesson })
                      : tr(lesson.grade >= 7 ? 'Preparatory {n} · Unit {u} · Lesson {l}' : 'Primary {n} · Unit {u} · Lesson {l}', { n: lesson.grade, u: lesson.unit, l: lesson.lesson })}
                  </span>
                  <span className="block font-display text-base font-extrabold text-main" dir="ltr">{lesson.titleEn}</span>
                  <span className="block text-xs text-muted">{lesson.titleAr}</span>
                </span>
              </button>
              {open && (
                <div className="mt-3 space-y-2">
                  <video
                    className="mx-auto max-h-[70vh] w-full rounded-2xl bg-black"
                    controls
                    playsInline
                    preload="metadata"
                    src={grammarAsset(lesson.id, 'mp4')}
                    aria-label={lesson.titleEn}
                  />
                  <a
                    className="inline-flex items-center gap-2 rounded-xl border border-line bg-white/80 px-3 py-2 text-xs font-extrabold text-main"
                    href={grammarAsset(lesson.id, 'pdf')}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Download className="h-4 w-4" /> {tr('Notebook page (PDF)')}
                  </a>
                  <p className="text-[10px] text-muted">{lesson.source}</p>
                </div>
              )}
            </Card>
          )
        })}
      </div>
      <p className="text-center text-[11px] text-muted">{tr('More lessons are coming soon.')}</p>
    </div>
  )
}
