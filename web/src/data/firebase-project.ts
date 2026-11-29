import type { FirebaseOptions } from 'firebase/app';

export const developmentProject = 'marra-dev-r80';
const judgedProject = 'marra-aad9c';
// The development Firebase registration identifies this project number.
const developmentProjectNumber = '575737209181';

export function selectFirebaseProject(projectId: string = developmentProject) {
  if (projectId !== developmentProject && projectId !== judgedProject) throw new Error('Unsupported Firebase project');
  return projectId;
}

export function assertFirebaseProjectApp(projectId: ReturnType<typeof selectFirebaseProject>,
  options: Pick<FirebaseOptions, 'projectId' | 'appId' | 'authDomain' | 'messagingSenderId'>): void {
  if (options.projectId !== projectId) throw new Error('Firebase configuration does not match the selected project');
  const projectNumber = /^1:([1-9][0-9]*):web:[A-Za-z0-9_-]+$/.exec(options.appId ?? '')?.[1];
  if (!projectNumber || (projectNumber === developmentProjectNumber) !== (projectId === developmentProject) ||
      (options.messagingSenderId !== undefined && options.messagingSenderId !== projectNumber)) {
    throw new Error('Firebase web app ID does not match the selected project');
  }
  if (options.authDomain !== undefined) {
    if (!/^(?!demo-)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(options.authDomain)) {
      throw new Error('Production Firebase auth domain must be a non-demo DNS hostname');
    }
    const host = options.authDomain.toLowerCase();
    const otherProject = projectId === developmentProject ? judgedProject : developmentProject;
    if (host === `${otherProject}.firebaseapp.com` || host === `${otherProject}.web.app`) {
      throw new Error('Firebase auth domain belongs to the other project');
    }
  }
}
