// Data for the unlisted /grbc/ page (src/pages/grbc/index.astro).
// Add a course to its semester, a paper to `works`; the page and the progress line follow.

export interface Course {
  code: string;            // Greek LMS code, e.g. "ΘΕΟΛ 201"
  title: string;           // Greek LMS title
  elective?: boolean;      // Μάθημα Επιλογής
  intensive?: boolean;     // εντατικό, end of semester
  links?: { label: string; href: string }[];  // other pages for the course, after its work
}

export interface Semester {
  label: string;
  current?: boolean;       // courses here count as "in progress"
  courses: Course[];
}

export interface Work {
  course: string;          // course code; links the work to its course row
  title: string;
  href: string;
  summary: string;
  date: string;
  readingTime?: string;
  poster?: string;        // one-page visual summary
}

/** What to show; set to false to hide a section. */
export const show = {
  progress: false,
  studies: true,
};

export const works: Work[] = [
  {
    course: "ΘΕΟΛ 201",
    title: "Το Έλεος του Θεού",
    href: "/grbc/theology/",
    summary:
      "Ανάλυση της ιδιότητας του θείου ελέους: πώς συνυπάρχει με τη δικαιοσύνη του Θεού και πώς σχετίζεται με τη χάρη, μέσα από την Έξ 34:6–7 και την Καινή Διαθήκη.",
    date: "Δεκέμβριος 2026",
    readingTime: "19 λεπτά ανάγνωσης",
    poster: "/grbc/theology/poster/",
  },
];

// Newest first. Placement of autumn 2024–25 is inferred from LMS dates.
export const semesters: Semester[] = [
  {
    label: "Φθινόπωρο 2026–27",
    current: true,
    courses: [
      {
        code: "ΘΕΟΛ 201",
        title: "Θεολογία Ι",
        links: [{ label: "Οδηγός μελέτης", href: "/grbc/theology-exam/" }],
      },
      { code: "ΕΛΛΗ 201", title: "Ελληνικά της Καινής Διαθήκης Ι" },
      { code: "ΑΡΜΕ 101", title: "Αρχές Μελέτης / Έρευνας" },
    ],
  },
  {
    label: "Άνοιξη 2026",
    courses: [
      { code: "ΒΙΒΛ 110", title: "Εισαγωγή στην Καινή Διαθήκη" },
      { code: "ΒΙΒΛ 316", title: "Ιώβ", elective: true, intensive: true },
    ],
  },
  {
    label: "Φθινόπωρο 2025–26",
    courses: [{ code: "ΒΙΒΛ 105", title: "Ανασκόπηση Παλαιάς Διαθήκης" }],
  },
  {
    label: "Άνοιξη 2025",
    courses: [
      { code: "ΟΜΙΛ 101", title: "Εισαγωγή στην Ομιλητική" },
      { code: "ΒΙΒΛ 410", title: "Γένεση" },
      { code: "ΒΙΒΛ 425", title: "Προς Ρωμαίους Επιστολή" },
      { code: "ΕΚΙΣ 403", title: "Το Σύμβολο της Πίστεως", elective: true, intensive: true },
    ],
  },
  {
    label: "Φθινόπωρο 2024–25",
    courses: [
      { code: "ΠΡΑΚ 101", title: "Χριστιανική Μαρτυρία και Κατήχηση" },
      { code: "ΒΙΒΛ 350", title: "Μέθοδοι Βιβλικής Μελέτης" },
    ],
  },
];

/**
 * First-year curriculum (grbc.gr/elliniko-programma): completing it earns the certificate.
 * `code` = the course that fills the slot; "elective" = any elective course.
 */
export const certificate = {
  label: "Βεβαίωση 1ου έτους",
  next: "Δίπλωμα τριετούς προγράμματος",
  slots: [
    { title: "Ελληνικά της Καινής Διαθήκης\u00a0Α΄", code: "ΕΛΛΗ 201" },
    { title: "Ανασκόπηση Παλαιάς Διαθήκης", code: "ΒΙΒΛ 105" },
    { title: "Μέθοδοι Βιβλικής Μελέτης", code: "ΒΙΒΛ 350" },
    { title: "Χριστιανική Μαρτυρία", code: "ΠΡΑΚ 101" },
    { title: "Θεολογία Ι", code: "ΘΕΟΛ 201" },
    { title: "Αρχές Μελέτης / Έρευνας", code: "ΑΡΜΕ 101" },
    { title: "Ελληνικά της Καινής Διαθήκης\u00a0Β΄" },
    { title: "Εισαγωγή στην Καινή Διαθήκη", code: "ΒΙΒΛ 110" },
    { title: "Χριστιανική Ηθική" },
    { title: "Εισαγωγή στην Ομιλητική", code: "ΟΜΙΛ 101" },
    { title: "Γένεση", code: "ΒΙΒΛ 410" },
    { title: "Προς Ρωμαίους Επιστολή", code: "ΒΙΒΛ 425" },
    { title: "Μάθημα Επιλογής", code: "elective" },
  ],
};
