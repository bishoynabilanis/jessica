import { lazy } from 'react'

/**
 * Route-level code splitting: each screen is a separate chunk, loaded on
 * demand. Keeps the first paint small on slow 3G connections.
 */
/**
 * GitHub Pages sometimes answers a chunk request with a transient 503. Retry
 * the import a couple of times before giving up, so the screen still opens.
 */
export function retryImport<T>(loader: () => Promise<T>, tries = 3, delayMs = 800): Promise<T> {
  return loader().catch((error: unknown) => {
    if (tries <= 1) throw error
    return new Promise<T>((resolve, reject) => {
      setTimeout(() => retryImport(loader, tries - 1, delayMs).then(resolve, reject), delayMs)
    })
  })
}

function page<T extends Record<string, unknown>>(loader: () => Promise<T>, name: keyof T) {
  return lazy(() => retryImport(loader).then((module) => ({ default: module[name] as React.ComponentType })))
}

export const LazyKidsApp = page(() => import('@/kids/KidsApp'), 'KidsApp')
export const LazyLibrary = page(() => import('@/pages/Library'), 'Library')
export const LazyReader = page(() => import('@/pages/Reader'), 'Reader')
export const LazyStudyHub = page(() => import('@/pages/StudyHub'), 'StudyHub')
export const LazyGames = page(() => import('@/pages/Games'), 'Games')
export const LazyLabs = page(() => import('@/pages/Labs'), 'Labs')
export const LazyConstellation = page(() => import('@/pages/Constellation'), 'Constellation')
export const LazyVault = page(() => import('@/pages/Vault'), 'Vault')
export const LazyMascotPage = page(() => import('@/pages/MascotPage'), 'MascotPage')
export const LazySettings = page(() => import('@/pages/Settings'), 'Settings')
export const LazyBattle = page(() => import('@/pages/Battle'), 'Battle')
export const LazyWorksheets = page(() => import('@/pages/Worksheets'), 'Worksheets')
export const LazyReadingCoach = page(() => import('@/pages/ReadingCoach'), 'ReadingCoach')
export const LazyTeacher = page(() => import('@/pages/Teacher'), 'Teacher')
export const LazyAssignment = page(() => import('@/pages/Assignment'), 'Assignment')
export const LazyMistakes = page(() => import('@/pages/Mistakes'), 'Mistakes')
export const LazySkills = page(() => import('@/pages/Skills'), 'Skills')
export const LazyDailyPlan = page(() => import('@/pages/DailyPlan'), 'DailyPlan')
export const LazyAsk = page(() => import('@/pages/Ask'), 'Ask')
export const LazyPractice = page(() => import('@/pages/Practice'), 'Practice')
export const LazyDiagnostic = page(() => import('@/pages/Diagnostic'), 'Diagnostic')
export const LazyCertificate = page(() => import('@/pages/Certificate'), 'Certificate')
export const LazyStats = page(() => import('@/pages/Stats'), 'Stats')
export const LazyFocus = page(() => import('@/pages/Focus'), 'Focus')
export const LazyBank = page(() => import('@/pages/Bank'), 'Bank')
export const LazyGradePaper = page(() => import('@/pages/GradePaper'), 'GradePaper')
export const LazySchoolExam = page(() => import('@/pages/SchoolExam'), 'SchoolExamPage')
export const LazyProfiles = page(() => import('@/pages/Profiles'), 'Profiles')
export const LazyLesson = page(() => import('@/pages/Lesson'), 'Lesson')
export const LazyCourses = page(() => import('@/pages/Courses'), 'Courses')
export const LazyCourse = page(() => import('@/pages/Course'), 'Course')
export const LazyHelp = page(() => import('@/pages/Help'), 'Help')
export const LazyFeedback = page(() => import('@/pages/Feedback'), 'Feedback')
export const LazyInstall = page(() => import('@/pages/Install'), 'Install')
export const LazyBubbleSheet = page(() => import('@/pages/BubbleSheet'), 'BubbleSheet')
export const LazyDisclaimer = page(() => import('@/pages/Disclaimer'), 'Disclaimer')
export const LazyExamCalendar = page(() => import('@/pages/ExamCalendar'), 'ExamCalendar')
export const LazyScienceBoard = page(() => import('@/pages/ScienceBoard'), 'ScienceBoard')
export const LazyCheckSteps = page(() => import('@/pages/CheckSteps'), 'CheckSteps')
export const LazySolve = page(() => import('@/pages/Solve'), 'Solve')
export const LazyReport = page(() => import('@/pages/Report'), 'Report')
export const LazyStudySheet = page(() => import('@/pages/StudySheet'), 'StudySheet')
export const LazyAchievement = page(() => import('@/pages/Achievement'), 'Achievement')
export const LazyMonthlyReport = page(() => import('@/pages/MonthlyReport'), 'MonthlyReport')
export const LazyBookDetective = page(() => import('@/pages/BookDetective'), 'BookDetective')
export const LazyKidsBookDetective = page(() => import('@/pages/BookDetective'), 'KidsBookDetective')
export const LazyLabMistake = page(() => import('@/pages/LabMistake'), 'LabMistake')
export const LazyKidsLabMistake = page(() => import('@/pages/LabMistake'), 'KidsLabMistake')
export const LazyWordTrain = page(() => import('@/pages/WordTrain'), 'WordTrain')
export const LazyTracing = page(() => import('@/pages/Tracing'), 'Tracing')
export const LazyKidsTracing = page(() => import('@/pages/Tracing'), 'KidsTracing')
export const LazyKidsWordTrain = page(() => import('@/pages/WordTrain'), 'KidsWordTrain')
export const LazyLessonBoard = page(() => import('@/pages/LessonBoard'), 'LessonBoard')
export const LazyKidsLessonBoard = page(() => import('@/pages/LessonBoard'), 'KidsLessonBoard')
export const LazyBridgeRescue = page(() => import('@/pages/BridgeRescue'), 'BridgeRescue')
export const LazyKidsBridgeRescue = page(() => import('@/pages/BridgeRescue'), 'KidsBridgeRescue')
