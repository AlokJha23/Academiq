export type AppLanguage = 'en' | 'hi';

export const TRANSLATIONS: Record<string, { en: string; hi: string }> = {
  // Common / Header / Actions
  'app.name': { en: 'Academiq', hi: 'एकेडमिक (Academiq)' },
  'app.subtitle': { en: 'School & Tuition App', hi: 'स्कूल और ट्यूशन ऐप' },
  'nav.searchPlaceholder': {
    en: 'Search students, notes, tests...',
    hi: 'छात्र, नोट्स, टेस्ट खोजें...',
  },
  'nav.switchToTeacher': { en: 'Teacher View', hi: 'टीचर व्यू' },
  'nav.switchToAdmin': { en: 'Admin Panel', hi: 'एडमिन पैनल' },
  'nav.signOut': { en: 'Sign Out', hi: 'लॉग आउट' },
  'nav.accountSettings': { en: 'Account Settings', hi: 'अकाउंट सेटिंग्स' },
  'nav.languageLabel': { en: 'Language', hi: 'भाषा' },
  'nav.installApp': { en: 'Install App', hi: 'ऐप इंस्टॉल करें' },
  'nav.installed': { en: 'App Installed', hi: 'ऐप इंस्टॉल है' },
  'nav.quickTour': { en: '4-Step Quick Tour', hi: '4-स्टेप क्विक टूर' },
  'nav.sendFeedback': { en: 'Send Feedback / Bug', hi: 'फीडबैक / बग रिपोर्ट' },
  'nav.privacyTermsHelp': { en: 'Privacy, Terms & Help', hi: 'प्राइवेसी, शर्तें और सहायता' },

  // Navigation Items (Sidebar & Mobile Nav)
  'menu.overview': { en: 'Home', hi: 'होम' },
  'menu.students': { en: 'Students', hi: 'छात्र' },
  'menu.classes': { en: 'Classes & Batches', hi: 'क्लास और बैच' },
  'menu.seatMap': { en: 'Seat Map', hi: 'सीट मैप' },
  'menu.promotion': { en: 'Next Year Promotion', hi: 'क्लास प्रमोशन' },
  'menu.attendance': { en: 'Attendance', hi: 'हाज़िरी' },
  'menu.materials': { en: 'Study Notes', hi: 'नोट्स' },
  'menu.doubts': { en: 'Doubts', hi: 'डाउट्स' },
  'menu.community': { en: 'Class Chat', hi: 'क्लास चैट' },
  'menu.gallery': { en: 'Photo Gallery', hi: 'फोटो गैलरी' },
  'menu.leaderboard': { en: 'Toppers & Badges', hi: 'टॉपर्स और बैज' },
  'menu.classmates': { en: 'Classmates', hi: 'क्लास के दोस्त' },
  'menu.assignments': { en: 'Homework', hi: 'होमवर्क' },
  'menu.tests': { en: 'Tests', hi: 'टेस्ट' },
  'menu.marks': { en: 'Marks & Results', hi: 'मार्क्स और रिजल्ट' },
  'menu.studyPlanner': { en: 'Study Plan', hi: 'पढ़ाई प्लान' },
  'menu.announcements': { en: 'Notices', hi: 'नोटिस' },
  'menu.leavePtm': { en: 'Leave & PTM', hi: 'छुट्टी और PTM' },
  'menu.parentReports': { en: 'Parent Reports', hi: 'पैरेंट रिपोर्ट' },
  'menu.reports': { en: 'Report Cards', hi: 'रिपोर्ट कार्ड' },
  'menu.schoolProfile': { en: 'School Info', hi: 'स्कूल जानकारी' },
  'menu.academy': { en: 'Teachers Team', hi: 'टीचर्स टीम' },
  'menu.profile': { en: 'My Profile', hi: 'मेरी प्रोफाइल' },
  'menu.admin': { en: 'Admin Panel', hi: 'एडमिन पैनल' },

  // Teacher & Student Dashboard Overview
  'dash.teacherBadge': { en: 'Teacher Portal', hi: 'टीचर पोर्टल' },
  'dash.studentBadge': { en: 'Student Portal', hi: 'छात्र पोर्टल' },
  'dash.welcomeBack': { en: 'Welcome back', hi: 'वापसी पर स्वागत है' },
  'dash.teacherSummary': {
    en: 'Take attendance, share notes, check homework, and enter marks easily.',
    hi: 'हाज़िरी लगाएं, नोट्स भेजें, होमवर्क देखें और मार्क्स आसानी से भरें।',
  },
  'dash.studentSummary': {
    en: 'See your attendance, homework, tests, study plan, and report cards here.',
    hi: 'अपनी हाज़िरी, होमवर्क, टेस्ट, पढ़ाई प्लान और रिपोर्ट कार्ड यहाँ देखें।',
  },
  'dash.totalStudents': { en: 'Total Students', hi: 'कुल छात्र' },
  'dash.attendanceToday': { en: "Today's Attendance", hi: 'आज की हाज़िरी' },
  'dash.studyMaterials': { en: 'Notes', hi: 'नोट्स' },
  'dash.activeTests': { en: 'Tests', hi: 'टेस्ट' },
  'dash.pendingTasks': { en: 'Pending Homework', hi: 'बाकी होमवर्क' },
  'dash.overallScore': { en: 'Average Marks', hi: 'औसत मार्क्स' },
  'dash.quickActions': { en: 'Quick Actions', hi: 'जल्दी काम करें' },
  'dash.takeAttendance': { en: 'Take Attendance', hi: 'हाज़िरी लगाएं' },
  'dash.uploadNotes': { en: 'Upload Notes', hi: 'नोट्स भेजें' },
  'dash.createTest': { en: 'Make a Test', hi: 'नया टेस्ट बनाएं' },
  'dash.openPlanner': { en: 'Study Plan', hi: 'पढ़ाई प्लान' },

  // Account Security & Activity History
  'sec.title': { en: 'Account Security & Device Activity', hi: 'अकाउंट सुरक्षा और डिवाइस इतिहास' },
  'sec.subtitle': {
    en: 'Monitor when and where your account was accessed, and sign out from other devices.',
    hi: 'देखें कि आपका अकाउंट कब और किस डिवाइस पर लॉग इन हुआ, और सभी डिवाइस से साइन आउट करें।',
  },
  'sec.lastLogin': { en: 'Last Login Time', hi: 'अंतिम लॉगिन समय' },
  'sec.currentSession': { en: 'Current Session', hi: 'वर्तमान सेशन' },
  'sec.active': { en: 'Active', hi: 'सक्रिय' },
  'sec.signedOut': { en: 'Signed Out', hi: 'साइन आउट' },
  'sec.logoutAll': { en: 'Logout All Devices', hi: 'सभी डिवाइस से लॉगआउट करें' },
  'sec.logoutAllConfirmTitle': {
    en: 'Sign out from every device?',
    hi: 'क्या सभी डिवाइस से साइन आउट करें?',
  },
  'sec.logoutAllConfirmDesc': {
    en: 'This immediately invalidates active sessions on all phones, tablets, and browsers. You will need to sign in again.',
    hi: 'इससे सभी फ़ोन, टैबलेट और ब्राउज़र पर सक्रिय लॉगिन सेशन तुरंत समाप्त हो जाएंगे। आपको दोबारा साइन इन करना होगा।',
  },
  'sec.confirmSignOutAll': { en: 'Yes, Logout All Devices', hi: 'हाँ, सभी से लॉगआउट करें' },
  'sec.cancel': { en: 'Cancel', hi: 'रद्द करें' },
  'sec.noHistory': {
    en: 'No previous login records found yet. New sign-ins appear here automatically.',
    hi: 'अभी तक कोई पिछला लॉगिन रिकॉर्ड नहीं मिला। नए साइन-इन यहाँ अपने आप दिखेंगे।',
  },

  // Preferences Card
  'pref.title': { en: 'App Preferences & Experience', hi: 'ऐप पसंद और सेटिंग्स' },
  'pref.subtitle': {
    en: 'Switch between English & Hindi, install the app, or send feedback.',
    hi: 'हिंदी/अंग्रेजी भाषा बदलें, ऐप इंस्टॉल करें या सुझाव भेजें।',
  },

  // Legal & Help Modal
  'legal.privacy': { en: 'Privacy Policy', hi: 'प्राइवेसी पॉलिसी' },
  'legal.terms': { en: 'Terms of Service', hi: 'सेवा की शर्तें' },
  'legal.help': { en: 'Help & FAQ', hi: 'सहायता और प्रश्न' },

  // Feedback Modal
  'fb.title': { en: 'Send Feedback or Report a Bug', hi: 'सुझाव भेजें या समस्या रिपोर्ट करें' },
  'fb.subtitle': {
    en: 'Your message helps improve Academiq for teachers, students, and schools.',
    hi: 'आपका सुझाव शिक्षकों, छात्रों और स्कूलों के लिए ऐप को बेहतर बनाने में मदद करता है।',
  },
  'fb.category': { en: 'Feedback Type', hi: 'श्रेणी चुनें' },
  'fb.bug': { en: 'Report a Bug', hi: 'बग / त्रुटि रिपोर्ट' },
  'fb.feature': { en: 'Feature Request', hi: 'नया फीचर सुझाव' },
  'fb.uiTheme': { en: 'Design & Layout', hi: 'डिज़ाइन / लेआउट' },
  'fb.general': { en: 'General Feedback', hi: 'सामान्य सुझाव' },
  'fb.rating': { en: 'Overall Experience', hi: 'आपका अनुभव' },
  'fb.subject': { en: 'Subject / Short Title', hi: 'विषय / संक्षिप्त शीर्षक' },
  'fb.message': { en: 'Details', hi: 'विस्तार से लिखें' },
  'fb.submit': { en: 'Submit Feedback', hi: 'फीडबैक भेजें' },

  // Onboarding Tour
  'tour.badge': { en: '4-Step Quick Guide', hi: '4-स्टेप त्वरित गाइड' },
  'tour.skip': { en: 'Skip Tour', hi: 'छोड़ें' },
  'tour.back': { en: 'Previous', hi: 'पिछला' },
  'tour.next': { en: 'Next Step', hi: 'अगला कदम' },
  'tour.finish': { en: 'Start Using Academiq', hi: 'शुरू करें' },

  // Footer
  'footer.privacy': { en: 'Privacy Policy', hi: 'प्राइवेसी पॉलिसी' },
  'footer.terms': { en: 'Terms', hi: 'शर्तें' },
  'footer.helpFaq': { en: 'Help & FAQ', hi: 'सहायता' },
  'footer.feedback': { en: 'Send Feedback', hi: 'फीडबैक भेजें' },
  'footer.tour': { en: 'Quick Tour', hi: 'क्विक टूर' },
};

export function translate(lang: AppLanguage, key: string, fallback?: string): string {
  const entry = TRANSLATIONS[key];
  if (!entry) return fallback ?? key;
  return entry[lang] || entry.en || fallback || key;
}
