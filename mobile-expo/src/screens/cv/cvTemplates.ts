import { DocType } from '../../api/cv';

export interface CvTemplate { id: string; name: string; kind: DocType; image: any; blurb: string }

// Preview pictures are bundled with the app (assets/cv). The real documents are built by the server.
export const CV_TEMPLATES: CvTemplate[] = [
  { id: 'cv_classic', name: 'Classic', kind: 'cv', image: require('../../../assets/cv/cv_classic.png'), blurb: 'Traditional, single column' },
  { id: 'cv_slate', name: 'Slate Sidebar', kind: 'cv', image: require('../../../assets/cv/cv_slate.png'), blurb: 'Dark sidebar with photo' },
  { id: 'cv_teal', name: 'Teal Banner', kind: 'cv', image: require('../../../assets/cv/cv_teal.png'), blurb: 'Bold header banner' },
  { id: 'cv_academic', name: 'Academic', kind: 'cv', image: require('../../../assets/cv/cv_academic.png'), blurb: 'Research and publications first' },
  { id: 'eu_classic', name: 'Europass Classic', kind: 'europass', image: require('../../../assets/cv/eu_classic.png'), blurb: 'Standard Europass layout' },
  { id: 'eu_sidebar', name: 'Europass Sidebar', kind: 'europass', image: require('../../../assets/cv/eu_sidebar.png'), blurb: 'Blue sidebar, CEFR grid' },
  { id: 'eu_modern', name: 'Europass Modern', kind: 'europass', image: require('../../../assets/cv/eu_modern.png'), blurb: 'Header banner, clean sections' },
  { id: 'eu_academic', name: 'Europass Academic', kind: 'europass', image: require('../../../assets/cv/eu_academic.png'), blurb: 'Serif type for academic panels' },
  { id: 'rs_clean', name: 'Clean', kind: 'resume', image: require('../../../assets/cv/rs_clean.png'), blurb: 'Simple, ATS friendly' },
  { id: 'rs_bold', name: 'Bold Bars', kind: 'resume', image: require('../../../assets/cv/rs_bold.png'), blurb: 'Strong section bars' },
  { id: 'rs_side', name: 'Light Sidebar', kind: 'resume', image: require('../../../assets/cv/rs_side.png'), blurb: 'Light sidebar with photo' },
  { id: 'rs_banner', name: 'Amber Banner', kind: 'resume', image: require('../../../assets/cv/rs_banner.png'), blurb: 'Warm header banner' },
];

export const DOC_TYPES: { key: DocType; title: string; body: string; icon: string }[] = [
  { key: 'cv', title: 'CV', body: 'The standard academic or professional curriculum vitae.', icon: 'document-text-outline' },
  { key: 'europass', title: 'Europass CV', body: 'The European format, with the CEFR language grid.', icon: 'earth-outline' },
  { key: 'resume', title: 'Resume (for a job)', body: 'A short, focused resume for a job application.', icon: 'briefcase-outline' },
];

export const PROFESSIONS = [
  'Nurse', 'Teacher', 'Engineer', 'Agriculture', 'Barrister / Lawyer', 'Farm worker', 'Plumber',
  'Accountant', 'Caregiver', 'Internship', 'Scholarship', 'Other',
];

export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const WHY_POINTS: { title: string; body: string }[] = [
  { title: 'Tailored to Your Exact Path', body: 'Automatically adapt your CV for a specific scholarship, a university course or program, your academic profile, or your target profession, highlighting the grades, research, and skills reviewers actually look for.' },
  { title: 'Choose Your Winning Layout', body: 'Pick from clean, recruiter- and university-friendly Europass templates built to pass academic review panels and ATS screening.' },
  { title: 'Smart Positioning, 100% True to You', body: 'We reorder and sharpen what you wrote to match your target course, scholarship, or job role, without ever fabricating grades, dates, or credentials.' },
  { title: 'One-Tap Profile Sync', body: 'Your name and email are filled in from your OpportunityGenie profile. Edit any section, then download a polished A4 PDF or a Word file.' },
];

export interface CvData {
  personal: { full_name: string; email: string; phone: string; location: string; nationality: string; dob: string; links: string[]; photo_b64?: string };
  profile: { target: string; summary: string };
  education: any[]; languages: { mother: string; others: any[] }; experience: any[];
  research: any[]; publications: string[]; projects: any[];
  skills: { technical: string; tools: string; soft: string };
  honors: any[]; volunteering: any[]; certifications: any[]; conferences: any[]; referees: string;
}

export const emptyCv = (name = '', email = ''): CvData => ({
  personal: { full_name: name, email, phone: '', location: '', nationality: '', dob: '', links: [''] },
  profile: { target: '', summary: '' },
  education: [{ title: '', institution: '', location: '', start: '', end: '', ongoing: false, grade: '', thesis: '', honors: '' }],
  languages: { mother: '', others: [] },
  experience: [], research: [], publications: [], projects: [],
  skills: { technical: '', tools: '', soft: '' },
  honors: [], volunteering: [], certifications: [], conferences: [], referees: '',
});
