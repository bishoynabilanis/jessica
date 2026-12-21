// A playlist link is looked up by term AND grade. A page from a term with no
// verified playlist must get no link at all - never a fallback to the other
// term's playlist, which would send a pupil to the wrong term's lessons.
import assert from 'node:assert/strict'

import { playlistLink, termOf } from './watch-playlists.mjs'

const english = (id, grade) => ({ id, grade, subject: 'english' })
const science = (id, grade) => ({ id, grade, subject: 'science' })

// Term 1 English keeps the exact URL and label it shipped with.
assert.equal(termOf('pr2-t1-u3-l3'), '1')
assert.deepEqual(playlistLink(english('pr2-t1-u3-l3', 8), 'الثاني الإعدادي'), {
  url: 'https://www.youtube.com/playlist?list=PLXh4QGCgOKRg',
  label: 'شوف قائمة تشغيل إنجليزي الصف الثاني الإعدادي على يوتيوب',
})

// Term 2 English: no link, and specifically no Term 1 fallback.
assert.equal(termOf('pr2-t2-u1-l1'), '2')
assert.equal(playlistLink(english('pr2-t2-u1-l1', 8), 'الثاني الإعدادي'), null)

// Term 2 science: same rule, no Term 1 fallback.
assert.equal(playlistLink(science('p4-t1-sci-u1-l1', 4))?.url, 'https://www.youtube.com/playlist?list=PLe9jUk6uY4-8')
assert.equal(playlistLink(science('p4-t2-sci-u1-l1', 4)), null)

// A row with no term segment gets no link.
assert.equal(termOf('pr2-extra-digital-balance'), null)
assert.equal(playlistLink(english('pr2-extra-digital-balance', 8), 'الثاني الإعدادي'), null)

// A grade with no verified playlist stays out even in Term 1.
assert.equal(playlistLink(english('p3x-t1-u1-l1', 3), 'الثالث الابتدائي'), null)

console.log('playlist term gate: ok (Term 1 links, Term 2 and unknown terms get none)')
