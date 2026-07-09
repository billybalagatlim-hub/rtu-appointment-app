// Ported directly from the original Google Apps Script Code.gs constants.

const DOCUMENT_MINUTES = {
  'TOR - Employment Purposes': 154.5,
  'TOR - Evaluation Purposes': 154.5,
  'TOR - Reference Purposes': 154.5,
  'TOR - Board Exam': 154.5,
  'TOR - Further Studies (Masters/Doctorate)': 154.5,
  'TOR - Others': 154.5,
  'Certification - True Copy of Grades (TCG)': 44.5,
  'Certification - GWA': 44.5,
  'Certification - Certificate of Enrollment': 44.5,
  'Certification - Certificate of Graduation': 44.5,
  'Certification - Others': 44.5,
  'Transfer Credentials': 71,
  Diploma: 65.5,
  'Certification, Authentication and Verification (CAV)': 37
};

const DOCUMENT_CATEGORY = {
  'TOR - Employment Purposes': 'TOR',
  'TOR - Evaluation Purposes': 'TOR',
  'TOR - Reference Purposes': 'TOR',
  'TOR - Board Exam': 'TOR',
  'TOR - Further Studies (Masters/Doctorate)': 'TOR',
  'TOR - Others': 'TOR',
  'Certification - True Copy of Grades (TCG)': 'Certification',
  'Certification - GWA': 'Certification',
  'Certification - Certificate of Enrollment': 'Certification',
  'Certification - Certificate of Graduation': 'Certification',
  'Certification - Others': 'Certification',
  'Transfer Credentials': 'TransferCredentials',
  Diploma: 'Diploma',
  'Certification, Authentication and Verification (CAV)': 'CAV'
};

const DAILY_CAPACITY_BY_CATEGORY = {
  TOR: 15,
  Diploma: 9,
  Certification: 21,
  TransferCredentials: 3,
  CAV: 5
};

const WEEKLY_CAPACITY_BY_CATEGORY = Object.fromEntries(
  Object.entries(DAILY_CAPACITY_BY_CATEGORY).map(([k, v]) => [k, v * 5])
);

// Flat scheduling limit: at most this many people per day, across all
// time slots combined. There is no longer a separate per-hour/per-slot cap.
const MAX_APPOINTMENTS_PER_DAY = 100;

const TIME_SLOTS = [
  '8:00 AM - 9:00 AM',
  '9:01 AM - 10:00 AM',
  '10:01 AM - 11:00 AM',
  '11:01 AM - 12:00 PM',
  '12:01 PM - 1:00 PM',
  '1:01 PM - 2:00 PM',
  '2:01 PM - 3:00 PM',
  '3:01 PM - 4:00 PM',
  '4:01 PM - 5:00 PM'
];

const BLOCKED_HOLIDAYS_2026 = [
  '2026-01-01',
  '2026-02-17',
  '2026-03-20',
  '2026-04-02',
  '2026-04-03',
  '2026-04-04',
  '2026-04-09',
  '2026-05-01',
  '2026-06-12',
  '2026-08-21',
  '2026-08-31',
  '2026-11-01',
  '2026-11-02',
  '2026-11-30',
  '2026-12-08',
  '2026-12-24',
  '2026-12-25',
  '2026-12-30',
  '2026-12-31'
];

const DEPARTMENT_CODES = {
  'College of Engineering': 1,
  'College of Business, Entrepreneurship and Accountancy': 2,
  'College of Education': 3,
  'College of Arts and Sciences': 4,
  'Institute of Architecture': 5,
  'Institute of Computer Studies': 6,
  'Institute of Human Kinetics': 7
};

const MAJOR_CODES = {
  'College of Engineering': {
    'Bachelor of Science in Mechanical Engineering': 1,
    'Bachelor of Science in Civil Engineering': 2,
    'Bachelor of Science in Electrical Engineering': 3,
    'Bachelor of Science in Electronics Engineering': 4,
    'Bachelor of Science in Computer Engineering': 5,
    'Bachelor of Science in Industrial Engineering': 6,
    'Bachelor of Science in Instrumentation and Control Engineering': 7,
    'Bachelor of Science in Mechatronics': 8
  },
  'College of Business, Entrepreneurship and Accountancy': {
    'Bachelor of Science in Accountancy': 1,
    'Bachelor of Science in Entrepreneurship': 2,
    'Bachelor of Science in Office Administration': 3,
    'Bachelor of Science in Business Administration major in Operations Management': 4,
    'Bachelor of Science in Business Administration major in Marketing Management': 5,
    'Bachelor of Science in Business Administration major in Financial Management': 6,
    'Bachelor of Science in Business Administration major in Human Resource Management': 7
  },
  'College of Education': {
    'Bachelor of Secondary Education major in English': 1,
    'Bachelor of Secondary Education major in Math': 2,
    'Bachelor of Secondary Education major in Science': 3,
    'Bachelor of Secondary Education major in Social Studies': 4,
    'Bachelor of Secondary Education Major in Filipino': 5,
    'Bachelor of Technical-Vocational Teacher Education major in Animation': 6,
    'Bachelor of Technical-Vocational Teacher Education major in Computer Hardware Servicing': 7,
    'Bachelor of Technical-Vocational Teacher Education major in Visual Graphic Design': 8,
    'Bachelor or Technical-Vocational Teacher Education Major in Garments Fashion and Design': 9,
    'Bachelor or Technical-Vocational Teacher Education Major in Electronics Technology': 10,
    'Bachelor or Technical-Vocational Teacher Education Major in Welding and Fabrications Technology': 11
  },
  'College of Arts and Sciences': {
    'Bachelor of Science in Psychology': 1,
    'Bachelor of Arts in Political Science': 2,
    'Bachelor of Science in Statistics': 3,
    'Bachelor of Science in Biology': 4,
    'Bachelor of Science in Astronomy': 5
  },
  'Institute of Architecture': {
    'Bachelor of Science in Architecture': 1
  },
  'Institute of Computer Studies': {
    'Bachelor of Science in Information Technology': 1
  },
  'Institute of Human Kinetics': {
    'Bachelor of Science in Physical Education': 1
  }
};

const COURSE_OPTIONS = {
  'College of Engineering': Object.keys(MAJOR_CODES['College of Engineering']),
  'College of Business, Entrepreneurship and Accountancy': Object.keys(
    MAJOR_CODES['College of Business, Entrepreneurship and Accountancy']
  ),
  'College of Education': Object.keys(MAJOR_CODES['College of Education']),
  'College of Arts and Sciences': Object.keys(MAJOR_CODES['College of Arts and Sciences'])
};

const TIME_SLOT_NUMBERS = TIME_SLOTS.reduce((map, slot, idx) => {
  map[slot] = idx + 1;
  return map;
}, {});

module.exports = {
  DOCUMENT_MINUTES,
  DOCUMENT_CATEGORY,
  DAILY_CAPACITY_BY_CATEGORY,
  WEEKLY_CAPACITY_BY_CATEGORY,
  MAX_APPOINTMENTS_PER_DAY,
  TIME_SLOTS,
  TIME_SLOT_NUMBERS,
  BLOCKED_HOLIDAYS_2026,
  DEPARTMENT_CODES,
  MAJOR_CODES,
  COURSE_OPTIONS
};
