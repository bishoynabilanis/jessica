/**
 * Grammar notebook lessons. Each lesson has a short voiced video and a printable
 * notebook page, both stored in public/grammar/<id>.mp4 and <id>.pdf.
 * Content follows the Ministry of Education English textbook (2026-2027 edition);
 * the explanations are our own. Add new lessons in textbook order.
 */
export interface GrammarLesson {
  id: string
  grade: number
  unit: number
  lesson: number
  titleEn: string
  titleAr: string
  source: string
}

export const GRAMMAR_LESSONS: GrammarLesson[] = [
  { id: 'p1-t1-u1-l1', grade: 1, unit: 1, lesson: 1, titleEn: "Greetings", titleAr: "التحية والتعارف", source: "English Primary 1, Term 1, Unit 1, Lesson 1: Greetings" },
  { id: 'p1-t1-u1-l3', grade: 1, unit: 1, lesson: 3, titleEn: "Around My Classroom", titleAr: "حواليّا في الفصل", source: "English Primary 1, Term 1, Unit 1, Lesson 3: Around My Classroom" },
  { id: 'p1-t1-u2-l1', grade: 1, unit: 2, lesson: 1, titleEn: "In the Garden", titleAr: "في الجنينة", source: "English Primary 1, Term 1, Unit 2, Lesson 1: In the Garden" },
  { id: 'p1-t1-u2-l3', grade: 1, unit: 2, lesson: 3, titleEn: "Shapes and Colors", titleAr: "الأشكال والألوان", source: "English Primary 1, Term 1, Unit 2, Lesson 3: Shapes and Colors" },
  { id: 'p1-t1-u3-l1', grade: 1, unit: 3, lesson: 1, titleEn: "Who's in My Family?", titleAr: "مين في عيلتي؟", source: "English Primary 1, Term 1, Unit 3, Lesson 1: Who's in My Family?" },
  { id: 'p1-t1-u3-l3', grade: 1, unit: 3, lesson: 3, titleEn: "Numbers 1 to 5", titleAr: "الأرقام من 1 لـ 5", source: "English Primary 1, Term 1, Unit 3, Lesson 3: Numbers from 1 to 5 (the book shows digits only; the number words one to five are added by us)" },
]

export const grammarAsset = (id: string, ext: 'mp4' | 'pdf') => `${import.meta.env.BASE_URL}grammar/${id}.${ext}`
