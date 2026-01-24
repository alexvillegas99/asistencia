import { Routes } from '@angular/router';
import { courseResolver } from './resolvers/course.resolver';
import { SectionLessonsPage } from './sections/lesson/section-lessons.page';
import { LessonQuizAdminComponent } from './sections/lesson/quiz/lesson-quiz.component';

export const CURSOS_ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./cursos/cursos-list.component').then(
        (m) => m.CursosListComponent
      ),
    children: [],
  },
  {
    path: ':courseId/secciones',
    resolve: { course: courseResolver },
    loadComponent: () =>
      import('./sections/course-sections.page').then(
        (m) => m.CourseSectionsPage
      ),
  },
  {
    path: ':courseId/secciones/:sectionId/lecciones',
    component: SectionLessonsPage,
  },
  {
    path: ':courseId/secciones/:sectionId/lecciones/:lessonId/quiz',
    component: LessonQuizAdminComponent,
  },
];
