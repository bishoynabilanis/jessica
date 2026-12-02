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
  { id: "p3-t1-u1-l1", grade: 3, unit: 1, lesson: 1, titleEn: "Greetings and Introductions", titleAr: "التحية والتعارف", source: "English Primary 3, Term 1, Unit 1: Let's Learn Together! (greetings and introducing yourself)" },
  { id: "p3-t1-u1-l2", grade: 3, unit: 1, lesson: 2, titleEn: "Classroom Rules", titleAr: "قواعد الفصل", source: "English Primary 3, Term 1, Unit 1: Let's Learn Together! (classroom rules)" },
  { id: "p3-t1-u1-l3", grade: 3, unit: 1, lesson: 3, titleEn: "Describing People", titleAr: "وصف الناس", source: "English Primary 3, Term 1, Unit 1: Let's Learn Together! (describing people: looks and personality)" },
  { id: "p3-t1-u1-l4", grade: 3, unit: 1, lesson: 4, titleEn: "Am, Is, Are", titleAr: "am, is, are", source: "English Primary 3, Term 1, Unit 1: Let's Learn Together! (present simple, verb to be)" },
  { id: "p3-t1-u1-l5", grade: 3, unit: 1, lesson: 5, titleEn: "Daily Routines", titleAr: "روتين يومي", source: "English Primary 3, Term 1, Unit 1: Let's Learn Together! (daily routines)" },
  { id: "p3-t1-u1-l6", grade: 3, unit: 1, lesson: 6, titleEn: "He, She, It + S", titleAr: "مع هو وهي نزوّد s", source: "English Primary 3, Term 1, Unit 1: Let's Learn Together! (present simple for routines, he/she/it + s)" },
  { id: "p3-t1-u2-l1", grade: 3, unit: 2, lesson: 1, titleEn: "Meet My Family", titleAr: "اتعرّف على عيلتي", source: "English Primary 3, Term 1, Unit 2: My Family and I (family members)" },
  { id: "p3-t1-u2-l2", grade: 3, unit: 2, lesson: 2, titleEn: "My, His, Her", titleAr: "بتاعة مين؟", source: "English Primary 3, Term 1, Unit 2: My Family and I (possessive pronouns my, his, her)" },
  { id: "p3-t1-u2-l3", grade: 3, unit: 2, lesson: 3, titleEn: "My Favorite Celebration", titleAr: "احتفالي المفضّل", source: "English Primary 3, Term 1, Unit 2: My Family and I (family traditions and celebrations)" },
  { id: "p3-t1-u2-l4", grade: 3, unit: 2, lesson: 4, titleEn: "How My Family Helps Me", titleAr: "عيلتي بتساعدني إزاي", source: "English Primary 3, Term 1, Unit 2: My Family and I (how my family helps me)" },
  { id: "p3-t1-u2-l5", grade: 3, unit: 2, lesson: 5, titleEn: "Jobs in My Family", titleAr: "وظايف في عيلتي", source: "English Primary 3, Term 1, Unit 2: My Family and I (jobs in my family)" },
  { id: "p3-t1-u3-l1", grade: 3, unit: 3, lesson: 1, titleEn: "Places Around Me", titleAr: "أماكن حواليّا", source: "English Primary 3, Term 1, Unit 3: New Adventures (places around me)" },
  { id: "p3-t1-u3-l2", grade: 3, unit: 3, lesson: 2, titleEn: "Egypt's Landmarks", titleAr: "معالم مصر", source: "English Primary 3, Term 1, Unit 3: New Adventures (Egypt's landmarks, past tense)" },
  { id: "p3-t1-u3-l3", grade: 3, unit: 3, lesson: 3, titleEn: "Capitals and Punctuation", titleAr: "الحرف الكبير والنقطة", source: "English Primary 3, Term 1, Unit 3: New Adventures (capital letters and punctuation)" },
  { id: "p3-t1-u3-l4", grade: 3, unit: 3, lesson: 4, titleEn: "Prepositions of Place", titleAr: "كلمات المكان", source: "English Primary 3, Term 1, Unit 3: New Adventures (prepositions of place)" },
  { id: "p3-t1-u3-l5", grade: 3, unit: 3, lesson: 5, titleEn: "A Trip to the Zoo", titleAr: "رحلة لحديقة الحيوان", source: "English Primary 3, Term 1, Unit 3: New Adventures (a school trip to the zoo, irregular past)" },
  { id: "p3-t1-u3-l6", grade: 3, unit: 3, lesson: 6, titleEn: "Past Simple Tense", titleAr: "الماضي البسيط", source: "English Primary 3, Term 1, Unit 3: New Adventures (past simple tense, add -ed)" },
  { id: "p3-t1-u4-l1", grade: 3, unit: 4, lesson: 1, titleEn: "How We Feel", titleAr: "بنحس بإيه؟", source: "English Primary 3, Term 1, Unit 4: Let's Tell Stories! (our emotions)" },
  { id: "p3-t1-u4-l2", grade: 3, unit: 4, lesson: 2, titleEn: "Linking Words", titleAr: "كلمات بتوصّل الحكاية", source: "English Primary 3, Term 1, Unit 4: Let's Tell Stories! (linking words in stories)" },
  { id: "p3-t1-u4-l3", grade: 3, unit: 4, lesson: 3, titleEn: "Tricky Past Verbs", titleAr: "أفعال الماضي الشاذة", source: "English Primary 3, Term 1, Unit 4: Let's Tell Stories! (irregular past simple verbs)" },
  { id: "p3-t1-u4-l4", grade: 3, unit: 4, lesson: 4, titleEn: "Feelings in the Past", titleAr: "الإحساس في الماضي", source: "English Primary 3, Term 1, Unit 4: Let's Tell Stories! (feelings in the past, story verbs)" },
  { id: "p3-t1-u5-l1", grade: 3, unit: 5, lesson: 1, titleEn: "Chores at Home", titleAr: "شغل البيت", source: "English Primary 3, Term 1, Unit 5: Work Together (chores at home, action verbs)" },
  { id: "p3-t1-u5-l2", grade: 3, unit: 5, lesson: 2, titleEn: "Action Verbs", titleAr: "أفعال الحركة", source: "English Primary 3, Term 1, Unit 5: Work Together (action verbs)" },
  { id: "p3-t1-u5-l3", grade: 3, unit: 5, lesson: 3, titleEn: "Teamwork in Sports", titleAr: "روح الفريق", source: "English Primary 3, Term 1, Unit 5: Work Together (teamwork in sports)" },
  { id: "p3-t1-u5-l4", grade: 3, unit: 5, lesson: 4, titleEn: "I Help My Community", titleAr: "بساعد بلدي", source: "English Primary 3, Term 1, Unit 5: Work Together (helping my community)" },
  { id: "p3-t1-u6-l1", grade: 3, unit: 6, lesson: 1, titleEn: "Goals and Dreams", titleAr: "الأهداف والأحلام", source: "English Primary 3, Term 1, Unit 6: Dare to Dream (goals and dreams, Samer's Goal story)" },
  { id: "p3-t1-u6-l2", grade: 3, unit: 6, lesson: 2, titleEn: "Happening Now", titleAr: "بيحصل دلوقتي", source: "English Primary 3, Term 1, Unit 6: Dare to Dream (present continuous tense, Mona's bike)" },
  { id: "p3-t1-u6-l3", grade: 3, unit: 6, lesson: 3, titleEn: "Tamer's Success", titleAr: "نجاح تامر", source: "English Primary 3, Term 1, Unit 6: Dare to Dream (Tamer's success story, story order words)" },
  { id: "p3-t1-u6-l4", grade: 3, unit: 6, lesson: 4, titleEn: "Capitals and Punctuation", titleAr: "الحروف الكبيرة وعلامات الترقيم", source: "English Primary 3, Term 1, Unit 6: Dare to Dream (capital letters and punctuation)" },
  { id: "pr1-t1-u1-l1", grade: 7, unit: 1, lesson: 1, titleEn: "Digital Devices", titleAr: "الأجهزة الرقمية", source: "English Preparatory 1, Term 1, Unit 1: Life in a Digital World (digital devices, Joury's email)" },
  { id: "pr1-t1-u1-l2", grade: 7, unit: 1, lesson: 2, titleEn: "Present Simple", titleAr: "المضارع البسيط", source: "English Preparatory 1, Term 1, Unit 1: Life in a Digital World (present simple, he/she/it + s and -es)" },
  { id: "pr1-t1-u1-l3", grade: 7, unit: 1, lesson: 3, titleEn: "Adverbs of Frequency", titleAr: "ظروف التكرار", source: "English Preparatory 1, Term 1, Unit 1: Life in a Digital World (adverbs of frequency, Tarek's blog)" },
  { id: "pr1-t1-u1-l4", grade: 7, unit: 1, lesson: 4, titleEn: "Nouns, Verbs, Adjectives", titleAr: "الاسم والفعل والصفة", source: "English Preparatory 1, Term 1, Unit 1: Life in a Digital World (nouns, verbs, adjectives)" },
  { id: "pr1-t1-u2-l1", grade: 7, unit: 2, lesson: 1, titleEn: "How Do You Learn?", titleAr: "إزاي بتتعلم؟", source: "English Preparatory 1, Term 1, Unit 2: Learning to Learn (learning styles: visual, auditory, kinesthetic)" },
  { id: "pr1-t1-u2-l2", grade: 7, unit: 2, lesson: 2, titleEn: "Can and Can't", titleAr: "أقدر ومقدرش", source: "English Preparatory 1, Term 1, Unit 2: Learning to Learn (can / can't for ability)" },
  { id: "pr1-t1-u2-l3", grade: 7, unit: 2, lesson: 3, titleEn: "Learning Right Now", titleAr: "بنتعلم دلوقتي", source: "English Preparatory 1, Term 1, Unit 2: Learning to Learn (present continuous)" },
  { id: "pr1-t1-u2-l4", grade: 7, unit: 2, lesson: 4, titleEn: "Study Tips", titleAr: "نصايح المذاكرة", source: "English Preparatory 1, Term 1, Unit 2: Learning to Learn (study techniques, review, regularly, improve)" },
  { id: "pr1-t1-u3-l1", grade: 7, unit: 3, lesson: 1, titleEn: "Samira Moussa", titleAr: "سميرة موسى", source: "English Preparatory 1, Term 1, Unit 3: Role Models (Dr. Samira Moussa biography)" },
  { id: "pr1-t1-u3-l2", grade: 7, unit: 3, lesson: 2, titleEn: "Past Simple: -ed", titleAr: "الماضي البسيط: الأفعال المنتظمة", source: "English Preparatory 1, Term 1, Unit 3: Role Models (past simple: regular verbs)" },
  { id: "pr1-t1-u3-l3", grade: 7, unit: 3, lesson: 3, titleEn: "Tricky Past + was/were", titleAr: "الأفعال الشاذة و was/were", source: "English Preparatory 1, Term 1, Unit 3: Role Models (past simple: irregular verbs, was / were)" },
  { id: "pr1-t1-u3-l4", grade: 7, unit: 3, lesson: 4, titleEn: "Heroes Around Us", titleAr: "الأبطال اللي حوالينا", source: "English Preparatory 1, Term 1, Unit 3: Role Models (heroes and role models qualities)" },
  { id: "pr1-t1-u4-l1", grade: 7, unit: 4, lesson: 1, titleEn: "Smart Choices", titleAr: "اختيارات ذكية", source: "English Preparatory 1, Term 1, Unit 4: Smart Choices (Smart Choices text vocabulary)" },
  { id: "pr1-t1-u4-l2", grade: 7, unit: 4, lesson: 2, titleEn: "If ... Will", titleAr: "لو حصل كده ... هيحصل إيه", source: "English Preparatory 1, Term 1, Unit 4: Smart Choices (first conditional)" },
  { id: "pr1-t1-u4-l3", grade: 7, unit: 4, lesson: 3, titleEn: "Should and Shouldn't", titleAr: "should و shouldn't", source: "English Preparatory 1, Term 1, Unit 4: Smart Choices (should / shouldn't for advice)" },
  { id: "pr1-t1-u4-l4", grade: 7, unit: 4, lesson: 4, titleEn: "Choices Have Results", titleAr: "كل اختيار ليه نتيجة", source: "English Preparatory 1, Term 1, Unit 4: Smart Choices (decisions and consequences vocabulary)" },
  { id: "pr1-t1-u5-l1", grade: 7, unit: 5, lesson: 1, titleEn: "Future Careers", titleAr: "وظايف المستقبل", source: "English Preparatory 1, Term 1, Unit 5: Future Dreams (future careers vocabulary)" },
  { id: "pr1-t1-u5-l2", grade: 7, unit: 5, lesson: 2, titleEn: "Going To", titleAr: "going to", source: "English Preparatory 1, Term 1, Unit 5: Future Dreams (be + going to for future plans)" },
  { id: "pr1-t1-u5-l3", grade: 7, unit: 5, lesson: 3, titleEn: "It's Going to Rain", titleAr: "هتمطر!", source: "English Preparatory 1, Term 1, Unit 5: Future Dreams (going to for predictions with evidence)" },
  { id: "pr1-t1-u5-l4", grade: 7, unit: 5, lesson: 4, titleEn: "Talent and Effort", titleAr: "الموهبة والمجهود", source: "English Preparatory 1, Term 1, Unit 5: Future Dreams (talent and effort vocabulary)" },
  { id: "pr1-t1-u6-l1", grade: 7, unit: 6, lesson: 1, titleEn: "Global Citizens", titleAr: "مواطنين العالم", source: "English Preparatory 1, Term 1, Unit 6: Global Citizens (being a global citizen vocabulary)" },
  { id: "pr1-t1-u6-l2", grade: 7, unit: 6, lesson: 2, titleEn: "Must and Mustn't", titleAr: "must و mustn't", source: "English Preparatory 1, Term 1, Unit 6: Global Citizens (must / mustn't)" },
  { id: "pr1-t1-u6-l3", grade: 7, unit: 6, lesson: 3, titleEn: "Tense Round-Up", titleAr: "مراجعة الأزمنة", source: "English Preparatory 1, Term 1, Unit 6: Global Citizens (review of tenses)" },
  { id: "pr1-t1-u6-l4", grade: 7, unit: 6, lesson: 4, titleEn: "Helping Our Community", titleAr: "نساعد مجتمعنا", source: "English Preparatory 1, Term 1, Unit 6: Global Citizens (helping our community vocabulary)" },
  { id: "pr2-t1-u1-l1", grade: 8, unit: 1, lesson: 1, titleEn: "Gen Alpha", titleAr: "جيل ألفا", source: "English Preparatory 2, Term 1, Unit 1: Gen Alpha (Gen Alpha vocabulary: digital natives, trends, emojis, memes, screen time)" },
  { id: "pr2-t1-u1-l2", grade: 8, unit: 1, lesson: 2, titleEn: "Present Simple", titleAr: "المضارع البسيط", source: "English Preparatory 2, Term 1, Unit 1: Gen Alpha (present simple for routines and habits)" },
  { id: "pr2-t1-u1-l3", grade: 8, unit: 1, lesson: 3, titleEn: "Present Continuous", titleAr: "المضارع المستمر", source: "English Preparatory 2, Term 1, Unit 1: Gen Alpha (present continuous: now, temporary, future arrangements)" },
  { id: "pr2-t1-u1-l4", grade: 8, unit: 1, lesson: 4, titleEn: "Digital Balance", titleAr: "التوازن الرقمي", source: "English Preparatory 2, Term 1, Unit 1: Gen Alpha (balance and digital habits vocabulary)" },
]

export const grammarAsset = (id: string, ext: 'mp4' | 'pdf') => `${import.meta.env.BASE_URL}grammar/${id}.${ext}`
