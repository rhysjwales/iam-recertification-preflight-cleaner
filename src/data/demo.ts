/** Built-in synthetic demo: a fictional quarterly manager certification at Taff Valley Services. */
import certCsv from './certification-extract.csv?raw';
import identityCsv from './identity-list.csv?raw';
import hrCsv from './hr-snapshot.csv?raw';

export interface DemoFile {
  fileName: string;
  text: string;
}

export const DEMO_FILES: Record<'cert' | 'identity' | 'hr', DemoFile> = {
  cert: { fileName: 'certification-extract.csv (demo)', text: certCsv },
  identity: { fileName: 'identity-list.csv (demo)', text: identityCsv },
  hr: { fileName: 'hr-snapshot.csv (demo)', text: hrCsv },
};

export const DEMO_LABEL = 'Taff Valley Services quarterly manager certification (fictional)';
