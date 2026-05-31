export interface HbsFile {
  id: string;
  name: string;
  content: string;
  isPartial: boolean; // Inferred if name starts with _ or check logic
}

export interface RenderResult {
  fileId: string;
  html: string;
  error?: string;
  missingPartials: string[];
}

export interface RenderOptions {
  data: any;
  files: HbsFile[];
}

export type ViewMode = 'single' | 'grid' | 'split';
