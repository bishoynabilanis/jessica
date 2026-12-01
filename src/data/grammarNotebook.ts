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
  { id: "p1-t1-u4-l1", grade: 1, unit: 4, lesson: 1, titleEn: "Head to Toe", titleAr: "من الراس للرجلين", source: "English Primary 1, Term 1, Unit 4, Lesson 1: Head to Toe" },
  { id: "p1-t1-u4-l3", grade: 1, unit: 4, lesson: 3, titleEn: "My Five Senses", titleAr: "حواسّي الخمسة", source: "English Primary 1, Term 1, Unit 4, Lesson 3: My 5 Senses" },
  { id: "p1-t1-u5-l1", grade: 1, unit: 5, lesson: 1, titleEn: "Welcome to the Farm", titleAr: "أهلاً في المزرعة", source: "English Primary 1, Term 1, Unit 5, Lesson 1: Welcome to the Farm" },
  { id: "p1-t1-u5-l3", grade: 1, unit: 5, lesson: 3, titleEn: "Numbers 6 to 10", titleAr: "الأرقام من 6 لـ 10", source: "English Primary 1, Term 1, Unit 5, Lesson 3: Numbers from 6 to 10 (the book shows digits only; the number words six to ten are added by us)" },
  { id: "p1-t1-u6-l1", grade: 1, unit: 6, lesson: 1, titleEn: "Welcome to the Jungle", titleAr: "أهلاً في الغابة", source: "English Primary 1, Term 1, Unit 6, Lesson 1: Welcome to the Jungle" },
  { id: "p1-t1-u6-l3", grade: 1, unit: 6, lesson: 3, titleEn: "My Pets", titleAr: "حيواناتي الأليفة", source: "English Primary 1, Term 1, Unit 6, Lesson 3: My Pets" },
  { id: "p2-t1-u1-l1", grade: 2, unit: 1, lesson: 1, titleEn: "This Is a Chair", titleAr: "ده كرسي", source: "English Primary 2, Term 1, Unit 1: Let's Get Started (classroom objects, This is / That is)" },
  { id: "p2-t1-u1-l2", grade: 2, unit: 1, lesson: 2, titleEn: "Hello, My Name Is...", titleAr: "أهلاً، اسمي...", source: "English Primary 2, Term 1, Unit 1: Let's Get Started (greetings and introductions)" },
  { id: "p2-t1-u2-l1", grade: 2, unit: 2, lesson: 1, titleEn: "Colors and Shapes", titleAr: "الألوان والأشكال", source: "English Primary 2, Term 1, Unit 2: Colors, Shapes, and Numbers (colors and shapes)" },
  { id: "p2-t1-u2-l2", grade: 2, unit: 2, lesson: 2, titleEn: "Numbers 6 to 10", titleAr: "الأرقام من 6 لـ 10", source: "English Primary 2, Term 1, Unit 2: Colors, Shapes, and Numbers (numbers up to 10, How many, singular and plural)" },
  { id: "p2-t1-u3-l1", grade: 2, unit: 3, lesson: 1, titleEn: "What Do You Do?", titleAr: "بتعمل إيه؟", source: "English Primary 2, Term 1, Unit 3: Classroom Actions and Routines (What do you do?)" },
  { id: "p2-t1-u3-l2", grade: 2, unit: 3, lesson: 2, titleEn: "Classroom Commands", titleAr: "أوامر الفصل", source: "English Primary 2, Term 1, Unit 3: Classroom Actions and Routines (classroom instructions)" },
  { id: "p2-t1-u4-l1", grade: 2, unit: 4, lesson: 1, titleEn: "Who's This?", titleAr: "دي مين؟", source: "English Primary 2, Term 1, Unit 4: Everyday Life (family members, Who's this?)" },
  { id: "p2-t1-u4-l2", grade: 2, unit: 4, lesson: 2, titleEn: "My and Your", titleAr: "بتاعي وبتاعك", source: "English Primary 2, Term 1, Unit 4: Everyday Life (my and your)" },
  { id: "p2-t1-u5-l1", grade: 2, unit: 5, lesson: 1, titleEn: "Where Is It?", titleAr: "هي فين؟", source: "English Primary 2, Term 1, Unit 5: My Home (things at home, in, on, under, next to)" },
  { id: "p2-t1-u5-l2", grade: 2, unit: 5, lesson: 2, titleEn: "My Day at Home", titleAr: "يومي في البيت", source: "English Primary 2, Term 1, Unit 5: My Home (my day at home, action words)" },
  { id: "p2-t1-u6-l1", grade: 2, unit: 6, lesson: 1, titleEn: "Rooms in My House", titleAr: "أوض بيتي", source: "English Primary 2, Term 1, Unit 6: Rooms at Home (rooms in the house)" },
  { id: "p2-t1-u6-l2", grade: 2, unit: 6, lesson: 2, titleEn: "There Is a Bed in My Room", titleAr: "فيه سرير في أوضتي", source: "English Primary 2, Term 1, Unit 6: Rooms at Home (There is, Where is it?)" },
]

export const grammarAsset = (id: string, ext: 'mp4' | 'pdf') => `${import.meta.env.BASE_URL}grammar/${id}.${ext}`
