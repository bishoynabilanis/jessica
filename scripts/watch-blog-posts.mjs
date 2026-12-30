/**
 * Lesson page → its own written article on the blog.
 *
 * The /watch/<id>/ pages carry a blog line that promises "the same explanation,
 * written". Until now it always pointed at the blog home, even for a lesson whose
 * article exists. This map holds only exact matches: a post whose grade, unit and
 * lesson (or, for primary, whose Arabic lesson title) name the same lesson as the
 * video row, verified to answer 200 on the live blog. A video that is not listed
 * here keeps the blog home as its link, so no page ever points at a missing post.
 *
 * Adding an article for a lesson = one line here.
 */
export const BLOG_POST_BY_VIDEO = {
  'p1-t1-u1-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-1.html',
  'p1-t1-u1-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/1-1_0242778846.html',
  'p1-t1-u2-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-2_01795926833.html',
  'p1-t1-u2-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/1-2_01531768989.html',
  'p1-t1-u3-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-3_0909990191.html',
  'p1-t1-u3-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/1-5-1-3.html',
  'p1-t1-u4-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-4.html',
  'p1-t1-u4-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/1-4_01044007872.html',
  'p1-t1-u5-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-5.html',
  'p1-t1-u5-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/6-10-1-5.html',
  'p1-t1-u6-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-6.html',
  'p1-t1-u6-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/1-6_0635012656.html',
  'p3-t1-u1-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/1-unit-1-lesson-1-beyond-my-looks.html',
  'p3-t1-u1-l2': 'https://jessica-edu-eg.blogspot.com/2026/12/1-unit-1-lesson-2-self-discovery.html',
  'p3-t1-u1-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/1-unit-1-lesson-3-mirror-moment.html',
  'p3-t1-u1-l4': 'https://jessica-edu-eg.blogspot.com/2026/12/1-unit-1-lesson-4-school-garden-project.html',
  'p3-t1-u1-l5': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-1-lesson-5-lets-talk-1.html',
  'p3-t1-u1-l6': 'https://jessica-edu-eg.blogspot.com/2026/12/1-unit-1-lesson-6-this-is-me.html',
  'p3-t1-u2-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-2-lesson-1-stay-connected.html',
  'pr1-t1-u4-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-4-lesson-1-think-before-you-choose.html',
  'pr1-t1-u4-l2': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-4-lesson-2-decisions-and.html',
  'pr1-t1-u4-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-4-lesson-3-interview-with-athlete-1.html',
  'pr1-t1-u4-l4': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-4-lesson-4-story-time-1.html',
  'pr1-t1-u4-l5': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-4-lesson-5-asking-for-and-giving.html',
  'pr1-t1-u4-l6': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-4-lesson-6-team-project-roundtable.html',
  'pr2-t1-u3-l1': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-3-lesson-1-overcoming-challenges-1.html',
  'pr2-t1-u3-l3': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-3-lesson-3-facing-traffic.html',
  'pr2-t1-u3-l4': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-3-lesson-4-story-time-1.html',
  'pr2-t1-u3-l5': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-3-lesson-5-lets-talk-1.html',
  'pr2-t1-u3-l6': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-3-lesson-6-power-of-facing.html',
  'prep-2-t1-u3-l2-advice': 'https://jessica-edu-eg.blogspot.com/2026/12/unit-3-lesson-2-advice-for-facing.html',
}
