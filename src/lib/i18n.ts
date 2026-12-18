export type Locale = 'en' | 'bn';

const DICTIONARY = {
  en: {
    overview: 'Overview',
    appointments: 'Appointments',
    doctors: 'Doctors & Schedules',
    patients: 'Patients',
    clinical: 'Medical Records & Rx',
    billing: 'Billing & Services',
    departments: 'Departments & Staff',
    reports: 'Reports & Audit',
    settings: 'Account & Settings',
    signOut: 'Sign Out',
    searchPlaceholder: 'Search patients, doctors, appointments...',
    totalPatients: 'Total Patients',
    totalDoctors: 'Active Doctors',
    totalAppointments: 'Total Appointments',
    todayAppointments: "Today's Appointments",
    pendingAppointments: 'Pending Approvals',
    availableDoctors: 'Available Now',
    monthlyRevenue: 'Monthly Revenue',
    checkedInQueue: 'Checked-In Queue',
    bookAppointment: 'Book Appointment',
    registerPatient: 'Register Patient',
    exportCsv: 'Export CSV',
    printReport: 'Print Report',
  },
  bn: {
    overview: 'ড্যাশবোর্ড',
    appointments: 'অ্যাপয়েন্টমেন্ট',
    doctors: 'ডাক্তার ও সময়সূচী',
    patients: 'রোগীর তালিকা',
    clinical: 'মেডিকেল রেকর্ড ও প্রেসক্রিপশন',
    billing: 'বিলিং ও সেবা',
    departments: 'বিভাগ ও স্টাফ',
    reports: 'রিপোর্ট ও অডিট',
    settings: 'অ্যাকাউন্ট ও সেটিংস',
    signOut: 'লগ আউট',
    searchPlaceholder: 'রোগী, ডাক্তার বা অ্যাপয়েন্টমেন্ট খুঁজুন...',
    totalPatients: 'মোট রোগী',
    totalDoctors: 'সক্রিয় ডাক্তার',
    totalAppointments: 'মোট অ্যাপয়েন্টমেন্ট',
    todayAppointments: 'আজকের অ্যাপয়েন্টমেন্ট',
    pendingAppointments: 'অপেক্ষমাণ অনুমোদন',
    availableDoctors: 'উপলব্ধ ডাক্তার',
    monthlyRevenue: 'মাসিক আয়',
    checkedInQueue: 'চেক-ইন সারি',
    bookAppointment: 'অ্যাপয়েন্টমেন্ট বুক করুন',
    registerPatient: 'নতুন রোগী নিবন্ধন',
    exportCsv: 'CSV ডাউনলোড',
    printReport: 'রিপোর্ট প্রিন্ট',
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.en;

export function t(locale: Locale, key: TranslationKey): string {
  return DICTIONARY[locale][key] || DICTIONARY.en[key];
}
