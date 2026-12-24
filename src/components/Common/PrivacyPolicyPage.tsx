import React from 'react';
import {
  ShieldCheck,
  ArrowLeft,
  Lock,
  Database,
  Smartphone,
  Users,
  Trash2,
  Mail,
  FileCheck2,
  Globe,
} from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';

interface PrivacyPolicyPageProps {
  onBack: () => void;
}

const CONTACT_EMAIL = 'alokkumar02012@gmail.com';
const EFFECTIVE_DATE = 'December 22, 2026';

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onBack }) => {
  const { language, toggleLanguage } = usePreferences();
  const isHi = language === 'hi';

  const sections = [
    {
      icon: Database,
      title: isHi ? '1. हम कौन-सी जानकारी एकत्र करते हैं' : '1. Information We Collect',
      body: isHi
        ? 'Academiq केवल शैक्षणिक प्रबंधन के लिए आवश्यक जानकारी सहेजता है — जैसे नाम, स्कूल/संस्थान का नाम, ईमेल, फ़ोन नंबर (वैकल्पिक), कक्षा व रोल नंबर, दैनिक उपस्थिति, असाइनमेंट, CBT मॉक टेस्ट प्रयास, अंक, स्टडी नोट्स, डाउट्स, और अभिभावक छुट्टी/PTM अनुरोध। खाता सुरक्षा के लिए लॉगिन समय और बुनियादी ब्राउज़र/डिवाइस विवरण सुरक्षित सुरक्षा लॉग में दर्ज होते हैं।'
        : 'Academiq collects only the information necessary to operate school and coaching workspaces, including account profiles (name, role, school/institution name, email, and optional phone number), student rosters (class, roll number, and academic records), daily attendance, assignments, CBT mock test attempts, marks, study notes, doubts, and parent leave/PTM requests. For account security, sign-in timestamps and basic browser/device summaries are recorded in security activity logs.',
    },
    {
      icon: FileCheck2,
      title: isHi ? '2. जानकारी का उपयोग कैसे होता है' : '2. How We Use Information',
      body: isHi
        ? 'आपका डेटा केवल शिक्षा और कक्षा प्रबंधन सेवाओं के संचालन, उपस्थिति व परीक्षा रिपोर्ट बनाने, ऑफ़लाइन सिंक चालू रखने, और अनधिकृत लॉगिन रोकने के लिए उपयोग होता है। हम विज्ञापन दिखाने या प्रोफ़ाइलिंग के लिए कभी भी डेटा का उपयोग नहीं करते।'
        : 'Collected information is used strictly to deliver educational workflows — managing classes, generating attendance and exam scorecards, enabling teacher-student-parent communication, supporting offline continuity, and protecting accounts against unauthorized access. We never use student or faculty data for behavioral advertising or commercial profiling.',
    },
    {
      icon: Lock,
      title: isHi ? '3. स्कूल-वार आइसोलेशन और सुरक्षा' : '3. Tenant Isolation & Data Security',
      body: isHi
        ? 'प्रत्येक पंजीकृत स्कूल या संस्थान का डेटा अन्य संस्थानों से पूरी तरह अलग रखा जाता है। पासवर्ड मजबूत हैशिंग (bcrypt) से सुरक्षित हैं, सेशन शॉर्ट-लिव्ड टोकन और रोटेटिंग HttpOnly कुकीज़ से चलते हैं, डेटा सुरक्षित HTTPS कनेक्शन पर ट्रांसफर होता है, और एडमिन एक्सेस सख्त भूमिका जांच व ऑडिट लॉग से नियंत्रित होता है।'
        : 'Every registered school or coaching workspace is strictly isolated inside its own campus boundary so records cannot be viewed across institutions. Passwords are protected with strong bcrypt hashing, authentication relies on short-lived access tokens with rotating HttpOnly refresh cookies, traffic uses encrypted HTTPS transport, sensitive storage supports AES-256-GCM encryption at rest, and administrative operations are protected by role-based access checks and audit logging.',
    },
    {
      icon: Smartphone,
      title: isHi ? '4. कुकीज़, लोकल स्टोरेज और ऑफ़लाइन सिंक' : '4. Cookies, Browser Storage & Offline Sync',
      body: isHi
        ? 'Academiq में कोई भी थर्ड-पार्टी विज्ञापन ट्रैकर नहीं है। सुरक्षित सेशन जारी रखने के लिए आवश्यक HttpOnly कुकी का उपयोग किया जाता है, और ऑफ़लाइन उपलब्धता तथा भाषा पसंद (EN/हिं) सुरक्षित रखने के लिए ब्राउज़र के IndexedDB और localStorage का उपयोग होता है।'
        : 'Academiq uses zero third-party advertising trackers. Essential HttpOnly cookies maintain secure login sessions, while browser IndexedDB and localStorage store only language preferences and offline-capable academic records so classrooms continue working reliably during low connectivity.',
    },
    {
      icon: Users,
      title: isHi ? '5. डेटा साझाकरण और छात्र गोपनीयता' : '5. Data Sharing & Student Privacy',
      body: isHi
        ? 'हम किसी भी उपयोगकर्ता का व्यक्तिगत डेटा बेचते, किराए पर नहीं देते या मार्केटिंग कंपनियों को साझा नहीं करते। डेटा केवल उसी स्कूल के अधिकृत शिक्षकों, प्रिंसिपल और संबंधित छात्र/अभिभावक को दिखाई देता है। छात्र अकाउंट केवल अधिकृत संस्थान द्वारा बनाए जाते हैं और स्कूल की देखरेख में संचालित होते हैं।'
        : 'We never sell, rent, or trade personal data with third parties or marketers. Academic records are accessible solely to authorized faculty, school administrators, the assigned student, and linked parents or guardians. Student accounts are provisioned under institutional supervision exclusively for educational purposes.',
    },
    {
      icon: Trash2,
      title: isHi ? '6. डेटा संरक्षण, नियंत्रण और डिलीशन अनुरोध' : '6. Data Retention, Controls & Deletion Requests',
      body: isHi
        ? 'उपयोगकर्ता कभी भी प्रोफ़ाइल सेटिंग्स से अपना पासवर्ड बदल सकते हैं या "Logout All Devices" से सभी डिवाइस से सेशन समाप्त कर सकते हैं। किसी खाते या स्कूल के रिकॉर्ड हटाने के लिए कृपया अपने स्कूल एडमिनिस्ट्रेटर से या नीचे दिए गए आधिकारिक ईमेल पर संपर्क करें।'
        : 'Users can change their password anytime or immediately revoke every active session from Profile Settings using "Logout All Devices". Academic records remain retained while the institution actively uses Academiq. To request access, correction, export, or permanent deletion of your account or institution data, please contact your school administrator or reach out using the official support email below.',
    },
  ];

  return (
    <div className="academiq-glass-shell min-h-screen relative text-slate-900 antialiased selection:bg-indigo-500 selection:text-white">
      {/* Ambient background */}
      <div className="fixed inset-0 -z-10 glass-ambient-canvas pointer-events-none overflow-hidden">
        <div className="glass-orb absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-indigo-300/35 blur-3xl" />
        <div className="glass-orb-delayed top-1/3 -right-24 w-[380px] h-[380px] rounded-full bg-emerald-300/30 blur-3xl" />
        <div className="glass-orb -bottom-28 left-1/3 w-[380px] h-[380px] rounded-full bg-sky-300/30 blur-3xl" />
      </div>

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/75 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 hover:bg-indigo-50 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800 hover:text-indigo-700 transition active:scale-95 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isHi ? 'ऐप पर वापस जाएं' : 'Back to App'}</span>
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/logo.png"
                alt="Academiq Logo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover ring-1 ring-slate-200 bg-white shrink-0"
              />
              <span className="font-extrabold text-sm text-slate-900 truncate">Academiq</span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-slate-800 hover:border-indigo-300 cursor-pointer shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600" />
            <span>{isHi ? 'English' : 'हिन्दी'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6 page-transition-enter">
        {/* Hero Card */}
        <section className="glass-card rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isHi ? 'आधिकारिक गोपनीयता नीति' : 'Official Privacy Policy'}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            {isHi ? 'Academiq गोपनीयता नीति' : 'Academiq Privacy Policy'}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            {isHi
              ? 'यह गोपनीयता नीति बताती है कि Academiq स्कूल, शिक्षक, छात्र और अभिभावक खातों से संबंधित जानकारी को कैसे एकत्र, सुरक्षित और उपयोग करता है।'
              : 'This Privacy Policy explains how Academiq collects, safeguards, and uses information across school, teacher, student, and parent workspaces.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-slate-600">
            <span className="rounded-xl bg-white/80 border border-slate-200 px-3 py-1.5">
              {isHi ? 'प्रभावी तिथि:' : 'Effective Date:'}{' '}
              <strong className="text-slate-900">{EFFECTIVE_DATE}</strong>
            </span>
            <span className="rounded-xl bg-white/80 border border-slate-200 px-3 py-1.5">
              {isHi ? 'एप्लिकेशन:' : 'Application:'}{' '}
              <strong className="text-slate-900">Academiq Education Suite</strong>
            </span>
          </div>
        </section>

        {/* Policy Sections */}
        <div className="space-y-4">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.title}
                className="glass-card rounded-2xl p-5 sm:p-6 space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {section.title}
                  </h2>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{section.body}</p>
              </section>
            );
          })}
        </div>

        {/* Contact & Updates */}
        <section className="glass-card rounded-3xl p-6 sm:p-7 space-y-3 border border-indigo-200/70">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
            <Mail className="w-4 h-4" />
            <span>{isHi ? '7. नीति में बदलाव और संपर्क' : '7. Policy Updates & Contact'}</span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isHi
              ? 'सुरक्षा सुधार या नई सुविधाओं के साथ हम इस गोपनीयता नीति को समय-समय पर अपडेट कर सकते हैं। किसी भी गोपनीयता प्रश्न, डेटा अनुरोध या सहायता के लिए हमसे संपर्क करें:'
              : 'We may update this Privacy Policy periodically as Academiq evolves. For any privacy questions, data access or deletion requests, or compliance inquiries, please contact us at:'}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                'Privacy Policy Inquiry — Academiq'
              )}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-xs font-bold shadow-sm transition active:scale-95"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{CONTACT_EMAIL}</span>
            </a>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 px-4 py-2.5 text-xs font-bold transition active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isHi ? 'ऐप पर वापस लौटें' : 'Return to Academiq'}</span>
            </button>
          </div>
        </section>

        <footer className="text-center text-xs text-slate-500 pt-2 pb-6">
          © {new Date().getFullYear()} Academiq Education Suite.{' '}
          {isHi ? 'सभी अधिकार सुरक्षित।' : 'All rights reserved.'}
        </footer>
      </main>
    </div>
  );
};
