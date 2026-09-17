// i18n/ar.ts

const ar = {
  pin: {
    badge: "مثبت",
    upgradeButton: "ترقية تثبيت الإعلان",
    upgradeCta: "ترقية تثبيت الإعلان ({{price}} د.ك / {{days}} أيام)",
    upgradeBlocked: "يمكن تثبيت الإعلانات النشطة والمدفوعة فقط.",
  },

  forms: {
    governorate: "المحافظة",
    emirate: "الإمارة",
    selectGovernorate: "اختر المحافظة",
    selectEmirate: "اختر الإمارة",
    all: "الكل",
  },

  settings: {
    title: "الإعدادات",

    account_section: "الحساب",
    full_name: "الاسم ",
    email: "البريد الإلكتروني",
    account_type: "نوع الحساب",
    account_job_seeker: "باحث عن عمل",
    account_company: "شركة / صاحب عمل",
    account_unknown: "غير محدد",
    password_security: "كلمة المرور والأمان",
    phone: "رقم الجوال",

    notifications_section: "الإشعارات",
    job_notifications: "إشعارات الوظائف",
    message_notifications: "إشعارات الرسائل",
    order_updates: "تحديثات الطلبات",

    app_section: "التطبيق",
    dark_mode: "الوضع الليلي",
    language: "اللغة",

    language_section: "اللغة والواجهة",
    language_hint: "اختر لغة واجهة التطبيق.",
    arabic: "العربية",
    english: "English",

    support_section: "الدعم والمساعدة",
    contact_us: "تواصل معنا",
    contact_desc: "دعم فني واستفسارات عن المنصة.",
    change_password: "تغيير كلمة المرور",
    logout: "تسجيل الخروج من هذاالجهاز",
    logout_confirm_title: "تسجيل الخروج",
    logout_confirm_msg: "هل أنت متأكد من تسجيل الخروج؟",
    cancel: "إلغاء",
    logout_confirm: "خروج",

    walkthrough_section: "جولة التطبيق",
    replay_walkthrough: "إعادة عرض جولة التطبيق",
    replay_walkthrough_desc:
      "إعادة عرض دليل الإضاءة من الشاشة الرئيسية. سيتم نقلك إلى الرئيسية أولاً.",
    replay_walkthrough_confirm_title: "إعادة جولة التطبيق؟",
    replay_walkthrough_confirm_msg:
      "سيتم مسح اختيار «أنهيت الجولة» على هذا الجهاز ثم تبدأ الجولة بعد لحظات.",
    replay_walkthrough_confirm: "ابدأ",
  },

  // ✅ Arabic (add missing keys)
  changePassword: {
    title: "تغيير كلمة المرور",
    updatingTitle: "تحديث كلمة المرور",
    updatingHint: "لأمان حسابك، استخدم كلمة مرور قوية ولا تشاركها مع أي شخص.",

    currentPassword: "كلمة المرور الحالية",
    newPassword: "كلمة المرور الجديدة",
    confirmNewPassword: "تأكيد كلمة المرور الجديدة",

    currentPlaceholder: "أدخل كلمة المرور الحالية",
    newPlaceholder: "أدخل كلمة المرور الجديدة",
    confirmPlaceholder: "أعد كتابة كلمة المرور الجديدة",

    saveButton: "حفظ كلمة المرور",
    lockedButton: "مقفول مؤقتًا",

    redirectLoading: "جاري التحويل لصفحة تسجيل الدخول...",

    // Alerts
    alertTitleWarning: "تنبيه",
    alertFillAll: "رجاءً املأ جميع الحقول.",
    alertNewTooShort: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.",
    alertConfirmNotMatch: "تأكيد كلمة المرور لا يطابق الكلمة الجديدة.",
    alertNewSameAsOld: "يجب أن تكون كلمة المرور الجديدة مختلفة عن الحالية.",

    alertTooManyAttempts: "محاولات كثيرة. جرّب بعد {{seconds}} ثانية.",
    attemptsLeft: "محاولات متبقية: {{left}}",

    alertErrorTitle: "خطأ",
    alertEmailMissing: "لا يوجد بريد مرتبط بالحساب. سجّل دخول من جديد.",
    alertCurrentWrong: "كلمة المرور الحالية غير صحيحة.",
    alertGenericError: "حدث خطأ أثناء تغيير كلمة المرور. حاول مرة أخرى.",

    alertSuccessTitle: "تم",
    alertSuccessMsg: "تم تغيير كلمة المرور بنجاح.",
    alertSuccessOk: "حسناً",
  },

  // ✅ Arabic (add missing keys)
  forgotPassword: {
    title: "نسيت كلمة المرور",

    // Stages
    recoverTitle: "استرجاع حسابك",
    setNewTitle: "تعيين كلمة مرور جديدة",
    hint: "أدخل بريدك الإلكتروني وسنرسل لك رابط الاستعادة.",
    setNewHint: "اكتب كلمة مرور جديدة الآن.",

    // Labels / Placeholders
    emailLabel: "البريد الإلكتروني",
    emailPlaceholder: "اكتب البريد الإلكتروني المرتبط بحسابك",

    newPasswordLabel: "كلمة المرور الجديدة",
    newPasswordPlaceholder: "أدخل كلمة المرور الجديدة",

    confirmPasswordLabel: "تأكيد كلمة المرور",
    confirmPasswordPlaceholder: "أعد كتابة كلمة المرور الجديدة",

    // Buttons
    sendLinkBtn: "إرسال رابط الاستعادة",
    resetButton: "تغيير كلمة المرور",
    backToRequest: "رجوع لإرسال الرابط",

    // Info messages
    recoveryReady: "تم فتح رابط الاستعادة. يمكنك الآن تعيين كلمة مرور جديدة.",
    safeSuccessMsg:
      "إذا كان هذا الإيميل مسجلًا لدينا، سيتم إرسال رابط إعادة تعيين كلمة المرور إليه خلال لحظات.",
    passwordUpdatedMsg: "تم تغيير كلمة المرور بنجاح. سجل دخولك من جديد.",

    // Cooldown
    cooldownMsg: "انتظر قليلًا قبل إعادة المحاولة.",

    // Alerts
    alertWarningTitle: "تنبيه",
    alertFillAll: "رجاءً املأ جميع الحقول.",
    alertEmailInvalid: "يرجى إدخال بريد إلكتروني صحيح.",
    alertNewTooShort: "كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.",
    alertConfirmNotMatch: "كلمتا المرور غير متطابقتين.",

    alertErrorTitle: "خطأ",
    recoverySessionMissing:
      "لم يتم العثور على جلسة استعادة. افتح رابط الاستعادة من الإيميل أولاً.",
    alertGenericError: "حدث خطأ غير متوقع. حاول مرة أخرى.",

    alertSuccessTitle: "تم",
    alertSuccessGoLogin: "تسجيل الدخول",
  },

  // ✅ Arabic (add missing keys)
  login: {
    title: "جاهز للبدء؟",
    subtitleTop: "سجّل دخولك الآن واختر نوع الحساب المناسب لك",
    subtitleSmall: "يمكنك الدخول كأصحاب شركات وروّاد أعمال أو كباحث عن عمل",

    companyBtn: "أصحاب الشركات وروّاد الأعمال",
    jobseekerBtn: "الباحثون عن عمل",

    modeCompany: "تسجيل دخول لأصحاب الشركات وروّاد الأعمال",
    modeJobseeker: "تسجيل دخول الباحثين عن عمل",

    emailPlaceholder: "البريد الإلكتروني",
    passwordPlaceholder: "كلمة المرور",

    // Loading states
    checkingSession: "جارٍ التحقق...",
    buttonLoading: "جاري تسجيل الدخول...",

    // Alerts / Errors
    alertErrorTitle: "خطأ",
    alertFillFields: "املأ الحقول بشكل صحيح.",
    alertLoginFailed: "تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.",
    cooldownMsg: "انتظر قليلًا ثم حاول مجددًا.",
    noSessionMsg:
      "تم تسجيل الحساب لكن لا توجد جلسة. قد يكون البريد غير مُؤكّد أو إعدادات الدخول تغيّرت.",
    bannedMsg: "هذا الحساب موقوف. تواصل مع الدعم.",

    // Buttons / CTAs
    buttonCompany: "دخول أصحاب الشركات وروّاد الأعمال",
    buttonJobseeker: "تسجيل دخول",

    dividerText: "أو",
    registerText: "إنشاء حساب جديد",
    backToHome: "العودة للرئيسية",
    forgotPassword: "نسيت كلمة المرور؟",
  },

  register: {
    // Titles / Subtitles
    title: "إنشاء حساب",
    subtitleCompany: "أنشئ حساب شركة لبدء نشر الإعلانات والوظائف.",
    subtitleJobseeker: "أنشئ حساب باحث عن عمل للتقديم بسهولة.",

    // Placeholders
    fullNamePlaceholder: "الاسم ",
    companyNamePlaceholder: "اسم الشركة",
    emailPlaceholder: "البريد الإلكتروني",
    passwordPlaceholder: "كلمة المرور",
    confirmPasswordPlaceholder: "تأكيد كلمة المرور",
    nationalityPlaceholder: "الجنسية",
    countryPlaceholder: "بلد الإقامة",
    selectNationalityTitle: "اختر الجنسية",
    selectCountryTitle: "اختر بلد الإقامة",
    dropdownSearch: "بحث...",

    // Buttons / CTAs
    buttonCompany: "إنشاء حساب شركة",
    buttonJobseeker: "إنشاء حساب باحث عن عمل",
    loginCta: "لديك حساب؟ تسجيل الدخول",
    backToHome: "رجوع",

    // Divider
    dividerText: "أو",

    // ✅ Terms checkbox/text
    acceptTerms: "أوافق على الشروط والأحكام",
    mustAcceptTerms: "يجب الموافقة على الشروط والأحكام قبل إنشاء الحساب.",

    // Terms text
    termsTextPart1: "بإنشاء حساب، أنت توافق على ",
    termsLink: "الشروط والأحكام",
    termsTextPart2: " وسياسة الاستخدام.",

    // Alerts / Messages
    alertGenericError: "تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.",
    alertErrorTitle: "خطأ",
    alertFillJobseeker: "املأ كل الحقول المطلوبة.",
    alertFillCompany: "املأ كل الحقول المطلوبة.",
    alertPasswordTooShort: "كلمة المرور قصيرة جدًا (على الأقل 6 أحرف).",
    alertPasswordMismatch: "تأكيد كلمة المرور غير مطابق.",
    cooldownMsg: "انتظر قليلًا ثم حاول مجددًا.",
    alertSuccessTitle: "تم",
    alertSuccessMsg: "تم إنشاء الحساب بنجاح.",
    alertSuccessGoLogin: "متابعة",
    partialSetupMsg:
      "تم إنشاء الحساب، لكن فشل إعداد بعض البيانات. جرّب تسجيل الدخول مرة أخرى.",
    verifyEmailMsg:
      "تم إنشاء الحساب. يرجى التحقق من البريد الإلكتروني لتفعيل الحساب ثم تسجيل الدخول.",
  },
  "search": {
    "title": "البحث",
    "inputPlaceholder": "ابحث عن وظيفة، مهنة، قطاع...",
    "warningTitle": "تنبيه",
    "totalResults": "إجمالي النتائج",
    "hints": {
      "startTyping": "ابدأ بالبحث...",
      "minChars": "اكتب حرفين على الأقل",
      "invalidQuery": "استخدم أحرف وأرقام فقط",
      "noResults": "لا توجد نتائج مطابقة",
    },
    "sections": {
      "sectors": "تصفية حسب القطاع",
      "sectorsResults": "القطاعات",
      "professionsResults": "المهن",
      "jobsResults": "الوظائف",
    },
    "actions": {
      "reset": "إلغاء",
    },
    "types": {
      "sector": "قطاع",
      "profession": "مهنة",
      "job": "وظيفة",
    },
    "job": {
      "fallbackTitle": "وظيفة",
    },
    "mode": {
      "company": "أصحاب عمل",
      "jobSeeker": "باحث عن عمل",
    },
  },
  home: {
    appTitle: "تطبيق دايركت جوبز",
    appSubtitle: "منصة التوظيف",
    loginBtn: "دخول",
    guest: "ضيف",
    chooseAccountType: "اختر نوع الحساب",

    companies: "لأصحاب الشركات وروّاد الأعمال وللمطلعين",
    companies_desc: "للإطلاع على وظائف المهن المقدّمة لكم",
    leadingCompaniesBadge: "زوار الشركات الرائدة على تطبيق دايركت {{n}}",

    jobSeeker_inside: "قدم على الوظائف للعمل من داخل {{country}}",
    jobSeeker_inside_desc: "تصفح بين القطاعات والمهن وقدّم على ما يناسبك",

    jobSeeker_outside: "قدم على الوظائف من الخارج للتوظيف داخل {{country}}",
    jobSeeker_outside_desc: "تصفح بين القطاعات والمهن وقدّم على ما يناسبك",
    TEST: "أطلع على المقدمين على وظائف في جميع القطاعات والمهن",
    jobSeeker_partTime: "قدم على الوظائف الإضافية من داخل {{country}}",
    jobSeeker_partTime_desc: "تصفح القطاعات والمهن للدوام جزئي ",
    jobSeeker_partTime_d: "بإذن عمل مؤقت",
  },
  view: {
    t1: "شاهد إعلانات الباحثون عن عمل داخل {{country}}",
    t2: "عرض إعلانات الباحثين داخل {{country}} حسب القطاع والمهنة",
    t3: "شاهد إعلانات الباحثون عن العمل من الخارج",
    t4: "للتوظيف داخل {{country}}",
    t5: "شاهد إعلانات الوظائف الإضافية من داخل {{country}}",
    t6: "عرض إعلانات الدوام الجزئي",
  },
  onboarding: {
    lang: { en: "English", ar: "العربية" },
    goalsBadge: "الأهداف",
    slide1: {
      title: "وظيفتك القادمة تبدأ من هنا",
      line1: "اكتشف فرصًا مهنية تناسب مهاراتك وطموحاتك في مختلف القطاعات.",
    },
    slide2: {
      title: "فرص مصممة لتناسبك",
      line1: "احصل على توصيات وظيفية مبنية على خبراتك واهتماماتك المهنية.",
    },
    slide3: {
      title: "قدّم بسهولة وتواصل بثقة",
      line1: "تقدّم للوظائف مباشرة وتابع طلباتك من خلال تجربة سلسة وواضحة.",
    },
    slide4: {
      title: "تابع طلباتك أولاً بأول",
      line1: "ابقَ على اطلاع بمراحل التوظيف وتحديثات طلباتك في مكان واحد.",
      subtitleTop: "Ready to get STARTED?",
    },
    login: {
      company: "دخول أصحاب الشركات وروّاد الأعمال وللمطلعين",
      jobseeker: "دخول الباحثين عن عمل",
    },
    actions: {
      next: "التالي",
      startNow: "إبدأ الآن",
      view: "عرض الإعلان",
      skip: "تخطي",
    },
  },

  notFound: {
    headerTitle: "غير موجود",
    title: "الصفحة غير موجودة",
    backHome: "العودة للرئيسية",
  },
  editProfile: {
    headerTitle: "تعديل الملف الشخصي",
    redirectLoading: "جاري التحويل إلى صفحة تسجيل الدخول...",

    card: {
      title: "بيانات الحساب",
      hint: "يمكنك تعديل اسمك ورقم هاتفك واسم المستخدم في أي وقت.",
    },

    fields: {
      fullNameLabel: "الاسم ",
      fullNamePlaceholder: "اكتب اسمك الكامل",

      usernameLabel: "اسم المستخدم (اختياري)",
      usernamePlaceholder: "مثال: vendar_kuwait",

      phoneLabel: "رقم الهاتف",
      phonePlaceholder: "اكتب رقم هاتفك",
      cantEditPhone: "لا يمكن تعديل رقم الهاتف",

      emailLabel: "البريد الإلكتروني",
      emailPlaceholder: "اكتب بريدك الإلكتروني",
      emailReadOnlyLabel: "البريد الإلكتروني (غير قابل للتعديل)",
      cantEditEmail: "لا يمكن تعديل البريد الإلكتروني",

      firstNameLabel: "الاسم الأول",
      firstNamePlaceholder: "الاسم الأول",
      lastNameLabel: "اسم العائلة",
      lastNamePlaceholder: "اسم العائلة",
      jobTitleLabel: "المسمى الوظيفي",
      jobTitlePlaceholder: "المسمى الوظيفي",
      cityCountryLabel: "المدينة/ الدولة",
      cityCountryPlaceholder: "المدينة/ الدولة",
      bioLabel: "نبذة عنك",
      bioPlaceholder: "اكتب نبذة قصيرة عنك...",
      experienceLabel: "الخبرات( السنوات)",
      experiencePlaceholder: "الخبرات( السنوات)",
      skillsLabel: "المهارات",
      skillsPlaceholder: "المهارات",
      linkedinLabel: "LinkedIn",
      linkedinPlaceholder: "LinkedIn URL",
      githubLabel: "GitHub",
      githubPlaceholder: "GitHub URL",
    },

    actions: {
      save: "حفظ التعديلات",
    },

    notes: {
      phoneReadOnly: "رقم الهاتف مربوط بالتحقق/السياسات ولا يمكن تغييره من هنا.",
      emailReadOnly:
        "البريد مرتبط بحساب تسجيل الدخول (Auth) ولا يمكن تغييره من صفحة الملف الشخصي.",
      policy:
        "ملاحظة: بعض الحقول غير قابلة للتعديل حسب سياسة التطبيق لتجنب تضارب (Auth vs Profile).",
    },

    alerts: {
      enterFullName: "رجاءً أدخل الاسم .",
      phoneInvalid: "رجاءً أدخل رقم هاتف صحيح.",
      emailInvalid: "رجاءً أدخل بريدًا إلكترونيًا صحيحًا.",

      savedTitle: "تم الحفظ",
      savedMsg: "تم تحديث بيانات ملفك الشخصي بنجاح.",
      saveError: "حدث خطأ أثناء حفظ التعديلات. حاول مرة أخرى.",

      emailAuthUpdateFailed:
        "تعذر تحديث البريد في نظام تسجيل الدخول. حاول مرة أخرى.",
      emailNeedsVerification:
        "تم طلب تغيير البريد. قد تحتاج لتأكيد البريد الجديد.",
    },
  },

  profile: {
    header: { title: "حسابي" },

    stats: {
      applications: "طلب",
      interviews: "مقابلة",
      saved: "محفوظ",
    },

    menu: {
      editProfile: "تعديل الملف الشخصي",
      cvBuilder: "CV Builder",
      savedJobs: "الوظائف المحفوظة",
      myRequests: "طلباتي",
      support: "الدعم الفني",
      myAds: "إعلاناتي",
      myServices: "خدماتي",
      myCommercialAds: "إعلاناتي التجارية",
      notifications: "الإشعارات",
      settings: "الإعدادات",
    },

    progress: {
      completed: "مكتمل",
      addAvatar: "أضف صورتك الشخصية لتحسين ملفك",
      addPhone: "أضف رقم جوالك لتحسين ملفك",
      addResume: "أنشئ إعلان سيرة ذاتية لتحسين ملفك",
      complete: "ملفك الشخصي مكتمل وممتاز!",
    },
    loading: { redirect: "جاري التحويل لصفحة تسجيل الدخول..." },
    user: { fallbackName: "مستخدم" },

    badges: {
      company: "شركة",
      jobseeker: "باحث عن عمل",
      secured: "محمي",
    },

    applications: {
      title: "الاعلانات المقدمة",
      viewMyAds: "إعلاناتي",
      none: "لا يوجد عناصر للعرض",
      empty: "لم تتقدم لأي وظيفة بعد",
      browseJobs: "تصفح الوظائف",
      appliedOn: "تقدمت {{date}}",
    },

    payment: { success: "تم الدفع بنجاح" },

    accountInfo: {
      title: "معلومات الحساب",
      emailLabel: "البريد الإلكتروني",
      typeLabel: "نوع الحساب",
    },

    links: {
      terms: "عرض الشروط والأحكام وقوانين استخدام التطبيق",
      privacy: "سياسة الخصوصية",
    },

    actions: {
      editProfile: "تعديل الملف الشخصي",
      logout: "تسجيل الخروج",
    },

    logout: {
      title: "تسجيل الخروج",
      message: "هل أنت متأكد من تسجيل الخروج؟",
      cancel: "إلغاء",
      confirm: "خروج",
    },

    directFallbackSector: "طلب توظيف مباشر",
    directFallbackTitle: "الوظيفة التي تقدمت لها (مباشر)",
  },

  applications: {
    status: {
      pending: "قيد الانتظار",
      reviewed: "قيد المراجعة",
      accepted: "مقبول",
      rejected: "مرفوض",
    },
  },

  // ✅ Arabic (add missing keys for applicants)
  applicants: {
    sectorFallback: "القطاع المختار",
    selectedProfessionFallback: "مهنة مختارة",

    headerInside: "عرض المتقدمين من داخل {{country}}",
    headerOutside: "عرض المتقدمين من خارج {{country}} للعمل داخل {{country}}",
    headerExtra: "عرض المتقدمين للدوام الإضافي داخل {{country}}",
    headerAll:
      "عرض جميع المتقدمين (داخل {{country}} + خارج {{country}} + دوام إضافي)",

    searchPlaceholder: "ابحث بالاسم أو الجنسية...",
    metaNationalityPrefix: "الجنسية: ",

    filterPinnedTitle: "تصفية حسب التثبيت",
    filterPinnedAll: "الكل (التثبيت)",
    filterPinnedAllLabel: "الكل (مميز وغير مميز)",
    filterPinnedPinned: "مثبّت فقط",
    filterPinnedOnlyLabel: "مميز فقط",
    filterPinnedNotPinned: "غير مثبّت فقط",
    filterPinnedNotLabel: "غير مميز فقط",

    yearsMenuTitle: "كم سنة داخل {{country}}",
    yearsAll: "كل السنوات",
    yearsInsidePrefix: "داخل {{country}} {{years}} سنة",
    badgeYearsDefault: "سنوات الخبرة غير محددة",

    nationalityMenuTitle: "تصفية حسب الدولة / الجنسية",
    nationalityAll: "كل الجنسيات",

    pinnedLabel: "مميز",

    // ✅ used in code but missing
    defaultName: "بدون اسم",
    adTitleFallback: "بدون عنوان إعلان",
    emptyState: "لا يوجد متقدمون مطابقون الآن.",

    // ✅ optional (recommended): if you later move hardcoded shift chip to i18n
    shiftAll: "الدوام: الكل",
    shiftMorning: "الدوام: صباحي",
    shiftEvening: "الدوام: مسائي",
  },

  common: {
    error: "خطأ", // ← ناقص

    ok: "موافق",
    errorTitle: "خطأ",
    successTitle: "تم بنجاح",
    success: "تم بنجاح",
    errors: {
      generic: "حدث خطأ ما. حاول مرة أخرى.",
      unexpected: "حدث خطأ غير متوقع. حاول مرة أخرى.",
      account_exists:
        "يوجد حساب بالفعل بهذا البريد الإلكتروني. سجل الدخول بدلًا من إنشاء حساب جديد.",
      payment_init_failed: "تعذر بدء عملية الدفع. حاول مجددًا.",
      payment_gateway_error: "بوابة الدفع غير متاحة مؤقتًا. حاول بعد قليل.",
      delete_account_failed: "تعذر حذف الحساب الآن. حاول مرة أخرى.",
      wrong_password: "كلمة المرور الحالية غير صحيحة. حاول مرة أخرى.",
      invalid_password_format: "صيغة كلمة المرور غير صحيحة.",
      invalid_token: "جلسة الدخول غير صالحة أو منتهية. سجل الدخول مجددًا.",
      missing_auth: "يجب تسجيل الدخول للمتابعة.",
      validation_error: "يرجى مراجعة البيانات المدخلة وتصحيح الحقول المطلوبة.",
      payload_too_large:
        "البيانات المرسلة كبيرة جدًا. قلل المرفقات ثم أعد المحاولة.",
      profile_update_failed: "تعذر حفظ تحديثات الملف الشخصي. حاول مرة أخرى.",
      method_not_allowed: "هذا الإجراء غير مسموح.",
      no_active_plan: "لا توجد خطة مفعلة حاليًا. حاول لاحقًا.",
      rate_limited: "محاولات كثيرة. انتظر بضع دقائق ثم حاول مجددًا.",
      internal_error: "خطأ في الخادم. حاول مرة أخرى لاحقًا.",
    },
    loading: "جاري تحميل...",
    invalidSector: "القطاع غير صحيح",
    unknownSector: "القطاع غير معروف",
    otherProfession: "مهنة أخرى",
    currency: { kd: "د.ك" },
    actions: { close: "إغلاق", ok: "حسناً", back: "رجوع" },

    chooseProfessionSubtitle: "اختر المهنة المناسبة لعرض المتقدمين",
    searchProfessionPlaceholder: "ابحث عن مهنة...",

    alert: { warningTitle: "تنبيه", errorTitle: "خطأ" },
  },

  companies: {
    sectorsSelect: {
      headerTitle: "اختيار القطاع (الشركات)",
      availableSectors: "القطاعات المتاحة",
      subtitleAll: "اختر القطاع لعرض جميع المتقدمين",
      subtitleExtra: "اختر القطاع لعرض المتقدمين على الوظائف الإضافية / الجزئية",
      subtitleOutside:
        "اختر القطاع لعرض المتقدمين من خارج {{country}} للعمل داخل {{country}}",
      subtitleInside: "اختر القطاع لعرض المتقدمين من داخل {{country}}",
    },
  },

  companiesSectorPick: {
    v2: {
      headerTitle: "اختيار القطاع (الشركات)",
      availableSectors: "القطاعات المتاحة",
      subtitle: {
        all: "اختر القطاع لعرض جميع المتقدمين",
        extra:
          "اختر القطاع للوظائف الاضافية او الدوامات الجزئية داخل {{country}}",
        outside:
          "اختر القطاع لعرض المتقدمين من خارج {{country}} للعمل داخل {{country}}",
        inside: "اختر القطاع لعرض المتقدمين من داخل {{country}}",
      },
      sector: {
        construction: "قطاع المقاولات",
        delivery: "قطاع التوصيل والسائقين",
        medical: "قطاع الخدمات الطبية",
        food: "قطاع المطاعم والفنادق",
        education: "القطاع التعليمي",
        engineering: "قطاع المهندسين",
        accounting: "قطاع المحاسبين",
        legal: "القطاع القانوني",
        beauty: "قطاع الصالونات والتجميل",
        technicians: "قطاع الفنيين للسيارات والدراجات",
        social_media: "قطاع السوشيال ميديا والتسويق الإلكتروني",
        other: "قطاعات أخرى",
      },
    },
  },

  jobSectorPick: {
    v2: {
      headerTitle: "اختيار القطاع",
      availableSectors: "القطاعات المتاحة",
      subtitle: {
        companyFallback: "اختر القطاع لعرض المهن أو المتقدمين",
        inside_kw: "اختر القطاع للوظائف داخل {{country}} عبر تطبيق دايريكت",
        outside_kw: "اختر القطاع للتوظيف من خارج {{country}} عبر تطبيق دايريكت",
        part_time_kw: "اختر القطاع للوظائف الإضافية / الجزئية داخل {{country}}",
        default: "اختر القطاع المناسب لتصفح الوظائف المتاحة",
      },
      sector: {
        construction: "قطاع المقاولات",
        delivery: "قطاع التوصيل والسائقين",
        medical: "قطاع الخدمات الطبية",
        food: "قطاع المطاعم والفنادق",
        education: "القطاع التعليمي",
        engineering: "قطاع المهندسين",
        accounting: "قطاع المحاسبين",
        legal: "القطاع القانوني",
        beauty: "قطاع الصالونات والتجميل",
        technicians: "قطاع الفنيين للسيارات والدراجات",
        social_media: "قطاع السوشيال ميديا والتسويق الإلكتروني",
        other: "قطاعات أخرى",
        banking_money_exchange: "قطاع المصارف والصرافة",
        security_guarding: "قطاع الأمن والحراسات",
      },
    },
  },

  globalFilter: {
    title: "مرشحات ذكية",
    open: "التصفية",
    close: "إغلاق التصفية",
    filterProfession: "اختر المهنة",
    mainSector: "القطاع الرئيسي",
    subSector: "القسم الفرعي",
    profession: "المهنة",
    apply: "تطبيق",
    reset: "إعادة ضبط",
    all: "الكل",
  },

  jobSeekerSectorsSelect: {
    headerTitle: "اختيار القطاع",
    availableSectors: "القطاعات المتاحة",
    subtitle: {
      companyFallback: "اختر القطاع لعرض المهن أو المتقدمين",
      inside: "اختر القطاع للوظائف داخل الكويت عبر تطبيق دايريكت",
      outside: "اختر القطاع للتوظيف من خارج الكويت عبر تطبيق دايريكت",
      partTime: "اختر القطاع للوظائف الإضافية / الجزئية داخل الكويت",
      default: "اختر القطاع المناسب لتصفح الوظائف المتاحة",
    },
  },

  jobs: {
    applicants: {
      headerTitle: "المتقدمون للوظيفة",
      emptyTitle: "لا يوجد متقدمون حتى الآن",
      totalApplicants: "إجمالي المتقدمين",
      pending: "قيد المراجعة",
      reviewed: "تمت المراجعة",
      accepted: "مقبول",
      rejected: "مرفوض",

      emailBtn: "بريد إلكتروني",
      callBtn: "اتصال",

      bio: "نبذة",
      experience: "الخبرة",
      education: "التعليم",
      skills: "المهارات",

      appliedPrefix: "تقدم",
      jobNotFound: "الوظيفة غير موجودة",
      notAuthorized: "غير مصرح لك بالوصول لهذه الصفحة",

      errorTitle: "خطأ",
      phoneAppError: "لا يمكن فتح تطبيق الهاتف",
      emailAppError: "لا يمكن فتح تطبيق البريد",

      time: {
        today: "اليوم",
        yesterday: "أمس",
        daysAgo: "منذ {{n}} أيام",
        weeksAgo: "منذ {{n}} أسابيع",
        monthsAgo: "منذ {{n}} شهر",
      },
    },

    application: {
      submitFailed: "فشل إرسال الطلب. حاول مرة أخرى.", // ← NEW

      errors: {
        missingJob: "القطاع غير محدد.", // ← NEW
        customJobTitleRequired: "يرجى إدخال المسمى الوظيفي.", // ← NEW
        noPlan: "لا توجد خطة متاحة حالياً.", // ← NEW
        invalidPhone: "رقم الهاتف غير صحيح.",
        required: "يرجى تعبئة جميع الحقول المطلوبة.", // ← ناقص
      },
      selectedJobFallback: "الوظيفة المختارة",

      mode: {
        inside: "طلب توظيف من داخل {{country}}.",
        outside: "طلب توظيف من خارج {{country}} للعمل داخل {{country}}.",
        partTime: "طلب توظيف دوام جزئي من داخل {{country}}.",
      },

      auth: {
        loginToContinue: "سجّل الدخول للمتابعة في التقديم",
        loginHint: "يجب تسجيل الدخول لحماية بياناتك وتتبع حالة اعلانك.",
        loginBtn: "تسجيل الدخول والمتابعة",
      },

      header: { fillInfo: "املأ بياناتك وأرفق المستندات لإتمام الطلب" },

      sections: {
        personal: "البيانات الشخصية",
        experience: "الخبرة والسيرة الذاتية",
        partTime: "نوع الدوام الجزئي المطلوب",
        attachments: "المرفقات",
        duration: " مدة ظهور اعلانك لأصحاب الشركات",
      },

      fields: {
        customJobTitleLabel: "حدد المسمى الوظيفي المطلوب",
        customJobTitlePlaceholder:
          "مثال: فني ألمنيوم واجهات، سائق ونش، مدرس خصوصي قرآن...",
        fullName: "الاسم ",
        fullNamePlaceholder: "اكتب اسمك الثلاثي",
        phone: "رقم الهاتف",
        phonePlaceholder: "رقمك بدون المفتاح",
        email: "البريد الإلكتروني",
        emailPlaceholder: "you@mail.com",
        age: "العمر",
        agePlaceholder: "العمر",
        nationality: "الجنسية",
        nationalityPlaceholder: "اختر الجنسية",
        yearsExp: "سنوات الخبرة",
        yearsExpPlaceholder: "السنوات",
        bio: "سيرة ذاتية قصيرة (نص)",
        bioPlaceholder: "عرّف عن نفسك وخبرتك بإيجاز… (بحد أقصى 200 حرف)",
        charsRemaining: "متبقي {{remaining}} من {{max}} حرف",
      },

      partTime: {
        hint: "يمكنك اختيار واحد فقط:",
        evening: "دوام جزئي مسائي",
        morning: "دوام جزئي صباحي",
        importantTitle: "تنبيه هام",
        importantBody:
          "وجوب موافقة من الشركتين لعمل اذن العمل مؤقت لتجنب المسائلة القانونية ولتكون نظامي.",
      },

      attachments: {
        avatarLabel: "صورة شخصية (اختياري)",
        chooseAvatar: "اختيار صورة",
        changeAvatar: "تغيير الصورة",
        cvLabel: "السيرة الذاتية (PDF / Word) (اختياري)",
        attachCV: "إرفاق السيرة الذاتية",
        changeCV: "تغيير السيرة الذاتية",
        certsLabel: "الشهادات العلمية (اختياري)",
        addCerts: "إضافة شهادات",
      },

      duration: {
        hint: "يمكنك اختيار نوع واحد فقط:",
        regular: "إعلان عادي - أسبوعين / {{price}} {{currency}}",
        premium: "إعلان مميز - شهر / {{price}} {{currency}}",

        plan2w: "أسبوعين",
        plan1m: "شهر (Premium)",
      },

      submit: {
        loading: "جار التحميل...", // ← NEW
        selectPlan: "اختر خطة", // ← NEW
        selectDuration: "اختر نوع الإعلان لإتمام الطلب",
        confirmWithAmount: "تأكيد الطلب بقيمة {{amount}} {{currency}}",
        confirmFree: "تأكيد الطلب مجاناً", // ← NEW
      },

      privacy: "",

      modals: {
        selectCountry: "اختر الدولة",
        countrySearch: "ابحث باسم الدولة أو المفتاح…",
        selectNationality: "اختر الجنسية",
        nationalitySearch: "ابحث عن الجنسية…",
      },
      plan: {
        loading: "جار التحميل...",
        noPlans: "لا توجد خطط متاحة.",
        duration: {
          week: "أسبوع",
          twoWeeks: "أسبوعين",
          month: "شهر",
          twoMonths: "شهرين",
          threeMonths: "3 أشهر",
          nDays: "{{n}} يوم",
        },
      },

      pending: {
        preparingPayment: "جار تجهيز الدفع…",
        status: "الحالة:",
        hide: "إخفاء",
      },

      checking: {
        avatarCheck: "فحص صورة الشخصية…",
        certCheck: "فحص الشهادة…",
      },
      alerts: {
        companyNotAllowed: "هذا الحساب (شركة) غير مسموح له بإنشاء إعلان.", // ← NEW

        titleError: "خطأ",
        imageCheckFailed: "فشل التحقق من الصورة. حاول مرة أخرى.",
        checkingImage: "جار فحص الصورة…",
        checkingImageSub: "يتم التحقق من المحتوى تلقائياً قبل قبول الصورة.",
        titleNotice: "تنبيه",
        missingFields: "رجاءً أكمل جميع البيانات الأساسية قبل تأكيد الطلب.",
        chooseAdType: "اختر نوع الإعلان (عادي أو مميز) قبل تأكيد الطلب.",

        sessionExpired: "انتهت جلسة تسجيل الدخول، يرجى تسجيل الدخول مرة أخرى.",
        submittedTitle: "تم إرسال الطلب",
        submittedBody:
          "تم حفظ اعلانك بنجاح. يمكنك متابعة حالة الطلب من صفحة 'الملف الشخصي' و 'إعلاناتي'.",
        unexpected: "حدث خطأ غير متوقع أثناء حفظ اعلانك.",

        imageRejectedTitle: "الصورة مرفوضة",
        imageRejectedBody: "الرجاء اختيار صورة رسمية محترمة.",
      },
    },
  },
  // ✅ Arabic (add missing keys for adDetails)
  adDetails: {
    basicInfoTitle: "البيانات الشخصية",
    fullNameLabel: "الاسم ",
    phoneLabel: "رقم الهاتف",
    emailLabel: "البريد الإلكتروني",
    ageLabel: "العمر",
    nationalityLabel: "الجنسية",
    yearsExpLabel: "سنوات الخبرة",
    jobTitleLabel: "المسمى الوظيفي",
    shortCvTitle: "نبذة مختصرة",
    attachmentsTitle: "المرفقات",

    cvTitle: "السيرة الذاتية (CV)",
    certificatesTitle: "الشهادات / المرفقات",
    noAttachments: "لا توجد مرفقات",
    certAttached: "مرفق",

    preview: "عرض",
    download: "تنزيل",

    downloadSuccessTitle: "تم التنزيل",
    downloadSuccessMessage: "تم حفظ الملف بنجاح.",
    downloadErrorTitle: "تعذر التنزيل",
    downloadErrorMessage: "حدث خطأ أثناء تنزيل الملف.",

    // ✅ used in code
    fallbackName: "بدون اسم",
    defaultJobRole: "غير محدد",
    defaultAge: "غير محدد",
    defaultNationality: "غير محدد",
    defaultYearsExp: "غير محدد",
    defaultShortCv: "لا توجد نبذة.",

    // ✅ extra strings used inside downloadAndSaveToDevice (web alert)
    webOpenedMsg:
      "تم فتح الملف في المتصفح. للتنزيل استخدم Download من المتصفح.",

    // ✅ optional (nice to have) for shift display if you later convert hardcoded text to t()
    shiftTypeLabel: "نوع الدوام",
    shiftTypeFallback: "غير محدد",
  },

  myAds: {
    common: {
      "days": "أيام",
      "day": "يوم",
      "daysOfWeek": {
        "sat": "السبت",
        "sun": "الأحد",
        "mon": "الإثنين",
        "tue": "الثلاثاء",
        "wed": "الأربعاء",
        "thu": "الخميس",
        "fri": "الجمعة",
      },
    },
    edit: {
      basic: "أساسي",

      headerSubtitle: "حدّث معلوماتك (بدون دفع).",
      savedMsg: " تم تعديل البيانات بنجاح",
      sections: {
        basic: "المعلومات الأساسية",
      },
      headerTitle: "تعديل الإعلان",
      actions: {
        save: "حفظ",
        cancel: "إلغاء",
      },
    },

    filters: {
      all: "الكل",
      active: "نشطة",
      pending: "معلقة",
      expired: "منتهية",
    },
    list: {
      headerTitle: "إعلاناتي",
      headerSubtitle: "إدارة إعلاناتك: عرض، تعديل، تجديد، حذف",
      searchPlaceholder: "ابحث بعنوان الإعلان أو المهنة...",
      filter: {
        all: "الكل",
        active: "نشط",
        expired: "منتهي",
      },
      emptyTitle: "لا توجد إعلانات",
      emptyHint: "عندما تنشئ إعلاناً سيظهر هنا.",
      card: {
        statusActive: "نشط",
        statusExpired: "منتهي",
        createdAt: "تاريخ الإنشاء",
        expiresAt: "تاريخ الانتهاء",
        sector: "القطاع",
        jobType: "نوع الطلب",
      },
      actions: {
        open: "فتح",
        edit: "تعديل",
        renew: "تجديد",
        delete: "حذف",
      },
      alerts: {
        deleteTitle: "حذف الإعلان",
        deleteMsg: "هل أنت متأكد أنك تريد حذف هذا الإعلان؟",
        cancel: "إلغاء",
        confirmDelete: "حذف",
      },
    },

    details: {
      dates: {
        createdAt: "تاريخ الإنشاء",
        expiresAt: "تاريخ الانتهاء",
      },
      stats: {
        views: "{{n}} مشاهدة",
        applicants: "{{n}} متقدم",
      },
      modal: {
        title: "اختر مدة الإعلان",
        subtitle: "اختر خياراً واحداً لتمديد ظهور إعلانك:",
        cancel: "إلغاء",
        plan: {
          normalTitle: "إعلان عادي - أسبوعين / {{price}} {{currency}}",
          normalDesc: "ظهور عادي في نتائج البحث لمدة أسبوعين.",
          premiumTitle: "إعلان مميز - أسبوعين / {{price}} {{currency}}",
          premiumDesc: "ظهور معزز لمدة أسبوعين (تجريبي حالياً).",
        },
      },

      adNumber: "رقم الإعلان: {{id}}",
      headerTitle: "تفاصيل الإعلان",
      headerSubtitle: "يمكنك هنا مراجعة بيانات الإعلان وتعديلها وتجديده.",
      loading: "جاري تحميل بيانات الإعلان...",
      notSelected: "لم يتم تحديد إعلان.",
      notFoundTitle: "الإعلان غير موجود",
      notFoundMsg: "قد يكون تم حذفه أو لا يمكن العثور عليه.",

      status: {
        active: "نشط",
        expired: "منتهي",
        pending: "بانتظار الدفع",
      },

      fields: {
        adTitleLabel: "عنوان الإعلان",
        adTitlePlaceholder: "اكتب عنوانًا مميزًا لإعلانك",
        jobTitleLabel: "المسمى الوظيفي",
        jobTitlePlaceholder: "مثال: عامل صب خرسانة، محاسب...",
        sectorLabel: "القطاع",
        jobTypeLabel: "نوع الطلب",
        createdAtLabel: "تاريخ الإنشاء",
        expiresAtLabel: "تاريخ الانتهاء",
        amountLabel: "المبلغ",
        appliedAtLabel: "تاريخ التقديم",
        attachmentsLabel: "المرفقات",
        planLabel: "الخطة",
      },

      jobType: {
        inside: "داخل الكويت",
        outside: "من خارج الكويت للعمل داخل الكويت",
        extra: "دوام إضافي داخل الكويت",
      },

      actions: {
        save: "حفظ التعديلات",
        saving: "جارٍ الحفظ...",
        renew: "تجديد الإعلان",
        renewing: "جاري التجديد...",
        continuePayment: "متابعة الدفع",
        delete: "حذف الإعلان",
        backHome: "العودة للرئيسية",
        view: "عرض الإعلان",
        edit: "تعديل الإعلان",
      },

      alerts: {
        warningTitle: "تنبيه",
        fillRequired: "يرجى تعبئة عنوان الإعلان والمسمى الوظيفي.",
        savedTitle: "تم الحفظ",
        savedMsg: "تم حفظ تعديلات الإعلان بنجاح.",
        errorTitle: "خطأ",
        saveError: "حدث خطأ أثناء حفظ التعديلات.",
        deleteTitle: "حذف الإعلان",
        deleteMsg: "هل أنت متأكد أنك تريد حذف هذا الإعلان؟",
        cancel: "إلغاء",
        confirmDelete: "حذف",
        renewedTitle: "تم التجديد",
        renewedMsg: "تم تجديد الإعلان لمدة {{days}} يوم.",
        renewError: "حدث خطأ أثناء تجديد الإعلان.",
        deleteBtn: "حذف",
        deletedMsg: "تم حذف الإعلان بنجاح.",
        deleteNoPermission: "لا تملك صلاحية حذف هذا الإعلان.",
        updateNoPermission: "لا تملك صلاحية تعديل/تجديد هذا الإعلان.",
        titleNotice: "تنبيه",
        chooseRenewDuration: "اختر مدة التجديد:",
      },
    },
    pending: {
      hint: "الدفع معلق. أكمل الدفع لنشر هذا الإعلان.",
    },

    applications: {
      headerTitle: "الإعلانات المتاحة",
      searchPlaceholder: "ابحث بالاسم أو المهنة...",
      emptyTitle: "لا يوجد إعلانات حالياً",
      emptyHint: "سيظهر هنا كل من قام بنشر إعلان ضمن هذا القسم.",
    },
  },

  payment: {
    result: {
      titleSuccess: "✓ تمت العملية بنجاح",
      titleCanceled: "تم إلغاء العملية",
      titleFailed: "لم تتم العملية",
      bodySuccess: "تم الدفع بنجاح وسيتم تفعيل إعلانك خلال لحظات.",
      bodyCanceled: "تم إلغاء عملية الدفع. يمكنك المحاولة مرة أخرى.",
      bodyFailed:
        "فشلت عملية الدفع. يرجى المحاولة مرة أخرى أو استخدام طريقة دفع مختلفة.",
      retry: "إعادة المحاولة",
      backHome: "العودة للرئيسية",
    },
    header: { title: "دفع رسوم التقديم" },
    mobile: { loading: "جاري تحميل صفحة الدفع..." },
    web: {
      infoTitle: "معلومات الدفع",
      infoText: "يرجى إتمام عملية الدفع عبر بوابة MyFatoorah الآمنة",
      openNewWindow: "سيتم فتح صفحة الدفع في نافذة جديدة",
      payLink: "اضغط هنا للدفع عبر MyFatoorah",
    },
    amount: {
      label: "المبلغ المطلوب:",
      value: "1.5 دينار كويتي",
    },
  },

  auth: {
    errors: {
      register_failed: "فشل إنشاء الحساب",
      account_exists:
        "يوجد حساب بالفعل بهذا البريد الإلكتروني. سجل الدخول بدلًا من إنشاء حساب جديد.",
      login_failed: "فشل تسجيل الدخول",
      invalid_credentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
      account_not_found: "تعذّر العثور على بيانات الحساب، يرجى التسجيل من جديد",
      two_factor_disabled: "تم تعطيل التحقق الثنائي في النظام",
      rate_limited:
        "محاولات كثيرة جداً. الرجاء الانتظار 15 دقيقة قبل المحاولة مجدداً.",
      email_unconfirmed:
        "البريد الإلكتروني لم يتم تأكيده بعد. يرجى إدخال رمز التحقق المرسل إليك.",
      verify_failed: "فشل التحقق. يرجى التأكد من الرمز والمحاولة مرة أخرى.",
    },
    rateLimit: {
      title: "محاولات كثيرة",
      msg:
        "تجاوزت الحد الأقصى للمحاولات. الرجاء الانتظار 15 دقيقة قبل المحاولة مجدداً.",
      deleteAccountMsg:
        "محاولات حذف كثيرة جداً. الرجاء الانتظار 15 دقيقة والمحاولة مجدداً.",
    },
  },
  verify: {
    title: "تأكيد البريد الإلكتروني",
    subtitle: "أرسلنا رمز تحقق مكون من 8 أرقام إلى",
    subtitleHint:
      "تحقق من صندوق الوارد (والبريد غير المرغوب فيه) عن رسالة تحتوي على رمز 8 أرقام — وليس رابطاً.",
    cardTitle: "أدخل رمز التحقق المكون من 8 أرقام",
    otpPlaceholder: "000000",
    verifyBtn: "تحقق من الرمز",
    resendBtn: "إعادة إرسال الرمز",
    resendCooldown: "إعادة الإرسال خلال {{seconds}} ثانية",
    spamHint: "💡 لم تجد الرمز؟ تحقق من مجلد البريد غير المرغوب فيه (Spam).",
    alreadyVerified: "تم التأكيد عبر الرابط؟ تسجيل الدخول",
    backToLogin: "العودة إلى تسجيل الدخول",
    alertInvalidOtp: "رمز التحقق غير صحيح. يرجى التأكد وإعادة المحاولة.",
    alertSuccessTitle: "تم التأكيد!",
    alertSuccessMsg: "تم التحقق من بريدك الإلكتروني بنجاح! جاري الدخول...",
    alertSuccessGo: "متابعة",
    alertErrorTitle: "فشل التحقق",
    alertResendSuccess: "تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني.",
    alertResendError: "فشل إرسال الرمز. يرجى المحاولة مرة أخرى.",
  },

  jobss: {
    errors: {
      login_required: "يجب تسجيل الدخول أولاً",
      already_applied: "تم التقديم على هذه الوظيفة مسبقاً",
      apply_failed: "فشل التقديم على الوظيفة",
    },
  },

  terms: {
    header: { title: "الشروط والأحكام وسياسة الخصوصية" },

    section1: {
      mainTitle: "شروط وأحكام استخدام تطبيق دايركت جوبز (Direct Jobs)",
      title: "أولاً: الشروط والأحكام",

      p1: {
        title: "1. التعريفات",
        appLabel: "التطبيق:",
        appText: "دايركت جوبز وجميع خدماته الرقمية.",
        userLabel: "المستخدم:",
        userText: "أي شخص يقوم بإنشاء حساب واستخدام التطبيق لرفع إعلان مهنة.",
        companyLabel: "الشركة:",
        companyText: "أي جهة تدخل للتطبيق بهدف البحث عن أصحاب المهن.",
        adLabel: "الإعلان:",
        adText: "إعلان مدفوع يقوم المستخدم برفعه لطلب مهنة معينة.",
        packagesLabel: "الإعلان العادي / المميز:",
        packagesText: "باقات مدفوعة تختلف في الظهور والميزات.",
        professionsLabel: "المهن:",
        professionsText:
          "الفئات المهنية التي يطلبها المستخدم، والتطبيق لا يعرض وظائف إنما فقط طلبات مهن.",
      },

      p2: {
        title: "2. طبيعة الخدمة",
        text:
          "يوفر تطبيق دايركت جوبز منصة إلكترونية مخصصة لطلبات المهن فقط، حيث يتيح للمستخدم ما يلي:\n" +
          "• رفع إعلان مدفوع يوضح المهنة التي يبحث عنها.\n" +
          "• اختيار القسم المناسب للمهنة من داخل التطبيق.\n" +
          "• اختيار نوع الدوام (كامل أو جزئي).\n" +
          "• رفع إعلان عادي أو إعلان مميز مقابل رسوم مختلفة.\n" +
          "• التقديم على عروض المهن المتاحة داخل وخارج الكويت.\n\n" +
          "التطبيق ليس جهة توظيف ولا يضمن الحصول على وظيفة، ودوره يقتصر على الربط بين المستخدم والشركات.",
      },

      p3: {
        title: "3. شروط الدوام الجزئي داخل الكويت",
        text:
          "للمستخدم الراغب بالعمل بدوام جزئي داخل دولة الكويت، يجب الالتزام بما يلي:\n" +
          "• الحصول على موافقة الشركة الحالية (صاحب العمل الأساسي).\n" +
          "• الحصول على موافقة الشركة الأخرى التي يرغب بالعمل لديها.\n" +
          "• الحصول على موافقة وزارة الشؤون والعمل وفق القوانين المعمول بها.\n\n" +
          "يتحمل المستخدم كامل المسؤولية القانونية لأي مخالفة.",
      },

      p4: {
        title: "4. شروط نشر الإعلانات",
        text: "يلتزم المستخدم بما يلي:\n" +
          "• جميع الإعلانات داخل التطبيق مدفوعة فقط، ولا يوجد أي إعلان مجاني.\n" +
          "• تقديم معلومات صحيحة وواضحة عن المهنة المطلوبة.\n" +
          "• يُمنع نشر أي محتوى مخالف للقانون أو غير لائق.\n" +
          "• يُمنع نشر مهن ممنوعة أو وهمية أو مضللة.\n" +
          "• يحق للتطبيق حذف أي إعلان مخالف دون استرجاع الرسوم.",
      },

      p5: {
        title: "5. تقديم طلبات المهن داخل وخارج الكويت",
        text: "يمكن للمستخدم:\n" +
          "• تقديم طلب مهنة داخل الكويت.\n" +
          "• تقديم طلب مهنة خارج الكويت.\n" +
          "• التقديم على عروض مهن داخل التطبيق حسب توافرها.\n\n" +
          "ويتحمل المستخدم مسؤولية التأكد من قوانين الدول الخارجية.",
      },

      p6: {
        title: "6. مسؤوليات التطبيق",
        text: "• التطبيق غير مسؤول عن صحة المعلومات التي يقدمها المستخدم.\n" +
          "• التطبيق غير مسؤول عن أي اتفاقيات تتم خارج التطبيق.\n" +
          "• التطبيق لا يضمن لأي مستخدم القبول في أي فرصة.\n" +
          "• لا يتحمل التطبيق أي مسؤولية قانونية ناتجة عن سوء استخدام الخدمة.",
      },

      p7: {
        title: "7. الرسوم",
        text: "• جميع الإعلانات مدفوعة وغير قابلة للاسترداد.\n" +
          "• تختلف أسعار الإعلانات العادية والمميزة حسب باقات التطبيق.\n" +
          "• يحق للتطبيق تغيير الأسعار في أي وقت دون إشعار مسبق.",
      },

      p8: {
        title: "8. الخصوصية",
        text: "• يلتزم التطبيق بحماية بيانات المستخدم.\n" +
          "• لا يتم مشاركة أي بيانات مع أطراف خارجية إلا وفق القانون.",
      },

      p9: {
        title: "9. إيقاف أو حذف الحساب",
        text: "يحق لإدارة التطبيق ما يلي:\n" +
          "• حذف أي إعلان مخالف.\n" +
          "• إيقاف أو حذف أي حساب يخالف الشروط.\n\n" +
          "ويحق للمستخدم حذف حسابه في أي وقت.",
      },
    },

    section2: {
      mainTitle: "سياسة الخصوصية (Privacy Policy) – دايركت جوبز",
      title: "أولاً: سياسة الخصوصية",

      p1: {
        title: "1. المعلومات التي نقوم بجمعها",
        text: "نجمع البيانات التالية عند استخدام التطبيق:\n" +
          "• الاسم ورقم الهاتف والبريد الإلكتروني.\n" +
          "• المعلومات المهنية التي تدخلها في إعلانك.\n" +
          "• بيانات الدفع الخاصة بالإعلانات المدفوعة (دون تخزين تفاصيل البطاقة).\n" +
          "• بيانات الاستخدام داخل التطبيق لتحسين الخدمة.",
      },

      p2: {
        title: "2. كيفية استخدام المعلومات",
        text: "تُستخدم بياناتك من أجل:\n" +
          "• إنشاء حسابك داخل التطبيق.\n" +
          "• نشر إعلان المهنة الخاص بك.\n" +
          "• تقديم خدمات الدعم الفني.\n" +
          "• تحسين جودة التطبيق وتجربة المستخدم.\n" +
          "• التواصل معك لإشعارات مهمة أو تحديثات.",
      },

      p3: {
        title: "3. حماية البيانات",
        text: "• نستخدم بروتوكولات أمان وتشفير لحماية البيانات.\n" +
          "• لا يتم تخزين بيانات البطاقات البنكية داخل التطبيق.",
      },

      p4: {
        title: "4. حقوق المستخدم",
        text: "يحق للمستخدم:\n" +
          "• طلب تعديل أو حذف معلوماته.\n" +
          "• حذف حسابه نهائيًا.\n" +
          "• إيقاف الإعلانات الخاصة به.",
      },

      p5: {
        title: "5. ملفات الارتباط (Cookies)",
        text: "نستخدم ملفات الارتباط لتحسين الأداء وتحليل الاستخدام.",
      },

      p6: {
        title: "6. التعديلات على سياسة الخصوصية",
        text:
          "قد يتم تحديث هذه السياسة دون إشعار مسبق، وسيتم نشر آخر تحديث داخل التطبيق، ويُعد استمرارك في استخدام التطبيق موافقةً على أي تحديثات.",
      },
    },

    section3: {
      mainTitle: "📞 الدعم والتواصل والشكاوى",
      intro:
        "للدعم الفني أو طرح أي استفسار أو تقديم شكوى، يمكنكم التواصل معنا عبر الوسائل التالية:",
      emailLabel: "البريد الإلكتروني:",
      email: "support@directcomjobs.com",
      phoneLabel: "الهاتف:",
      phone: "+965 55587990",
      whatsappLabel: "واتساب:",
      whatsapp: "+965 55587660",
      formLabel: "نموذج التواصل داخل التطبيق:",
      formText: 'قسم "اتصل بنا"',
      outro: "فريق الدعم يعمل على مدار الساعة لضمان تقديم أفضل خدمة لكم.",
    },
  },

  sectors: {
    construction: {
      title: "قطاع المقاولات",
      groups: {
        concrete_structure: "الخرسانة والهيكل",
        rebar_steel: "تسليح وحدادة",
        masonry_plaster: "مباني ولياسة",
        interior_finishing: "تشطيبات داخلية",
        mep_plumbing_electrical_ac: "سباكة وكهرباء وتكييف",
        facades_aluminum_glass: "واجهات وألمنيوم وزجاج",
        safety_site_management: "سلامة وتنظيم موقع",
        warehouses_site_support: "مخازن ودعم موقع",
      },
      professions: {
        concrete_pourer: "عامل صب خرسانة",
        formwork_carpenter_columns_slabs: "نجار شدات أعمدة وأسقف",
        concrete_structure_carpenter: "نجار هيكل خرساني",
        concrete_formwork_worker: "عامل شدات خرسانية",
        concrete_foreman: "فورمان صب خرسانة",
        foundations_worker: "عامل أساسات وقواعد",
        foundation_excavator_operator: "مشغل حفارة قواعد",

        rebar_foundations: "حداد تسليح قواعد",
        rebar_columns_slabs: "حداد تسليح أعمدة وأسقف",
        steel_foreman: "فورمان حدادة",
        rebar_tying_worker: "عامل ربط أسياخ التسليح",

        block_mason: "بنّاء بلوك",
        insulated_brick_mason: "بنّاء طابوق عازل",
        interior_plasterer: "عامل لياسة داخلية",
        exterior_plasterer: "عامل لياسة خارجية",
        facade_stone_installer: "عامل تركيب حجر واجهات",
        plasterer_qassar: "قصّار / عامل قصارة",

        interior_painter: "دهّان داخلي",
        exterior_painter: "دهّان خارجي",
        wallpaper_technician: "فني ورق جدران",
        gypsum_board_technician: "فني جبس بورد",
        gypsum_decor_technician: "فني جبس ديكور",
        doors_finish_carpenter: "نجار تشطيبات أبواب",
        cabinets_carpenter: "نجار خزائن مطابخ وغرف",
        tiles_floor_technician: "فني سيراميك أرضيات",
        tiles_bathroom_technician: "فني سيراميك حمامات",
        marble_granite_technician: "فني رخام وجرانيت",

        plumber_rough_in: "سبّاك تمديدات",
        plumber_final_install: "سبّاك تركيب نهائي",
        building_electrician_rough_in: "كهربائي تمديدات مباني",
        switchboard_electrician: "كهربائي لوحات توزيع",
        fire_alarm_technician: "فني إنذار حريق",
        central_ac_technician: "فني تكييف مركزي",
        split_ac_technician: "فني تكييف سبليت",
        elevator_installer: "فني مصاعد تركيب",
        elevator_maintenance: "فني مصاعد صيانة",

        aluminum_windows_doors: "فني شبابيك وأبواب ألمنيوم",
        sliding_glass_doors: "فني أبواب زجاج سحب",
        glass_facade_technician: "فني واجهات زجاج",
        cladding_facade_technician: "فني واجهات كلادينغ",
        stainless_handrail_technician: "فني درابزين ستانلس",

        osh_safety_officer: "مراقب سلامة مهنية",
        site_cleanliness_supervisor: "مراقب نظافة موقع",
        construction_site_guard: "حارس موقع بناء",
        debris_removal_supervisor: "مراقب إزالة مخلفات بناء",

        construction_material_storekeeper: "أمين مستودع مواد بناء",
        site_material_receiver: "مستلم مواد في الموقع",
        custody_controller: "مراقب العهدة",
        site_clerk: "كاتب موقع",
        assistant_site_supervisor: "مساعد مشرف موقع",
      },
    },

    medical: {
      title: "قطاع الخدمات الطبية",
      groups: {
        doctors: "الأطباء",
        nursing: "التمريض",
        labs_imaging: "المختبرات والأشعة",
        pharmacy: "الصيدلة",
        rehab_support: "التأهيل والعلاج المساند",
        medical_admin: "إدارة طبية",
      },
      professions: {
        internal_medicine_doctor: "طبيب باطني",
        pediatric_doctor: "طبيب أطفال",
        obgyn_doctor: "طبيب نسائية وتوليد",
        dentist: "طبيب أسنان",
        dermatologist: "طبيب جلدية",
        emergency_doctor: "طبيب طوارئ",
        icu_doctor: "طبيب عناية مركزة",
        anesthesiologist: "طبيب تخدير",
        radiologist: "طبيب أشعة",

        general_nurse: "ممرض / ممرضة عامة",
        icu_nurse: "ممرضة عناية مركزة",
        er_nurse: "ممرضة طوارئ",
        or_nurse: "ممرضة عمليات",
        pediatric_nurse: "ممرضة أطفال",
        nursing_assistant: "مساعد تمريض",
        elderly_care_assistant: "مساعد الرعاية للعجزة وكبار السن",

        lab_technician: "فني مختبر",
        blood_bank_specialist: "أخصائي بنك دم",
        radiology_technician: "فني أشعة",
        mri_technician: "فني رنين مغناطيسي",
        ultrasound_technician: "فني سونار",
        medical_sterilization_technician: "فني تعقيم أدوات طبية",

        pharmacist: "صيدلي",
        pharmacy_assistant: "مساعد صيدلي",
        pharmacy_warehouse_technician: "فني صيدلة مستودع",

        physiotherapist: "أخصائي علاج طبيعي",
        physiotherapy_assistant: "مساعد علاج طبيعي",
        clinical_dietitian: "أخصائي تغذية علاجية",
        speech_therapist: "أخصائي نطق",
        audiologist: "أخصائي سمعيات",

        clinic_receptionist: "موظف استقبال عيادة",
        appointment_coordinator: "منسق مواعيد",
        medical_records_clerk: "موظف سجلات طبية",
        medical_secretary: "سكرتير طبي",
        medical_center_manager: "مدير مركز طبي",
      },
    },

    delivery: {
      title: "قطاع التوصيل والسائقين",
      groups: {
        drivers_delivery: "سائقين وتوصيل",
        fleet_ops: "إدارة الأسطول والتشغيل",
        warehouse_sorting: "مخازن وفرز",
        heavy_transport: "معدات ثقيلة ونقل مواد",
      },
      professions: {
        delivery_driver_bike: "سائق توصيل طلبات (دراجة)",
        delivery_driver_car: "سائق توصيل طلبات (سيارة)",
        courier_van_driver: "سائق فان توصيل طرود",
        staff_bus_driver: "سائق باص موظفين",
        school_bus_driver: "سائق باص مدارس",
        private_driver: "سائق خاص",

        dispatcher: "منسق توصيل",
        fleet_supervisor: "مشرف أسطول",
        vehicle_tracking_officer: "مسؤول تتبع المركبات",
        delivery_data_entry: "مدخل بيانات طلبات توصيل",
        delivery_customer_service: "خدمة عملاء التوصيل",

        parcel_sorter: "عامل فرز طرود",
        loader_unloader: "عامل تحميل وتنزيل",
        shipping_storekeeper: "أمين مخزن شحن",
        forklift_operator: "مشغل رافعة شوكية",
        returns_officer: "مسؤول مرتجعات",

        tower_crane_operator: "سائق رافعة برجية",
        mobile_crane_operator: "سائق ونش متحرك",
        water_tanker_driver: "سائق تنكر مياه",
        truck_dump_driver: "سائق شاحنة/قلاب",
        concrete_mixer_driver: "سائق خلاطة خرسانة",
      },
    },

    food: {
      title: "قطاع المطاعم والفنادق",
      groups: {
        kitchen_prep: "المطبخ والتحضير",
        coffee_drinks: "القهوة والمشروبات",
        dining_service: "الصالة وخدمة النزلاء",
        hotel_frontdesk: "الاستقبال الفندقي",
        housekeeping_cleaning: "هاوسكيبينغ والتنظيف",
        management_ops: "إدارة وتشغيل",
      },
      professions: {
        head_chef: "شيف رئيسي",
        sous_chef: "سوس شيف",
        pastry_chef: "شيف معجنات",
        dessert_chef: "شيف حلويات",
        grill_chef: "شيف مشويات",
        assistant_chef: "مساعد شيف",
        prep_worker: "عامل تحضير",

        barista: "باريستا",
        juice_maker: "محضر عصائر",
        drinks_preparer: "محضر مشروبات باردة وساخنة",

        waiter: "ويتر / نادل",
        floor_captain: "كابتن صالة",
        floor_supervisor: "مشرف صالة",
        hostess: "مضيف مطعم",
        hotel_room_service: "موظف خدمة غرف فندق",

        hotel_receptionist: "موظف استقبال فندق",
        reservations_agent: "موظف حجوزات",
        concierge: "كونسيرج",
        bellboy: "بيلبوي",

        hotel_room_cleaner: "عامل تنظيف غرف فندق",
        housekeeping_supervisor: "مشرف هاوسكيبينغ",
        dishwasher: "عامل غسيل صحون",
        kitchen_cleaner: "عامل نظافة مطبخ",

        restaurant_manager: "مدير مطعم",
        assistant_restaurant_manager: "مساعد مدير مطعم",
        branch_manager: "مدير فرع",
        restaurant_accountant: "محاسب مطعم",
        social_media_officer_restaurant: "مسؤول سوشال ميديا مطعم/فندق",
      },
    },

    education: {
      title: "القطاع التعليمي",
      groups: {
        teaching: "التدريس",
        student_support: "الدعم الطلابي",
        school_admin: "الإدارة المدرسية",
      },
      professions: {
        kindergarten_teacher: "معلمة روضة",
        primary_teacher: "معلم صف ابتدائي",
        arabic_teacher: "معلم لغة عربية",
        english_teacher: "معلم لغة إنجليزية",
        math_teacher: "معلم رياضيات",
        science_teacher: "معلم علوم",
        computer_teacher: "معلم حاسوب",
        private_tutor: "مدرس خصوصي",

        student_counselor: "مرشد طلابي",
        school_psychologist: "أخصائي نفسي مدرسي",
        special_education_specialist: "أخصائي تربية خاصة",
        librarian: "أمين مكتبة",
        activities_supervisor: "مشرف أنشطة",

        school_principal: "مدير مدرسة",
        vice_principal: "نائب مدير",
        school_secretary: "سكرتير مدرسة",
        admissions_officer: "موظف تسجيل وقبول",
        school_accountant: "محاسب مدرسة",
      },
    },

    beauty: {
      title: "قطاع الصالونات والتجميل",
      groups: {
        women_beauty: "تجميل نسائي",
        men_salon: "صالون رجالي",
        reception_ops: "إدارة واستقبال",
      },
      professions: {
        womens_hairdresser: "كوافيرة نسائية",
        hairstylist: "مصففة شعر",
        makeup_artist: "خبيرة مكياج",
        nail_technician: "خبيرة أظافر",
        brow_lash_specialist: "خبيرة حواجب ورموش",
        massage_therapist: "خبيرة مساج",
        henna_artist: "خبيرة حنة",
        skincare_specialist: "أخصائية بشرة",

        barber: "حلاق رجالي",
        mens_manicure_pedicure: "بدكير ومنكير للرجال",
        kids_barber: "حلاق أطفال",
        mens_massage_therapist: "خبير مساج",

        salon_receptionist: "ريسبشن صالون",
        salon_cashier: "كاشير صالون",
        social_media_officer_salon: "مسؤول سوشال ميديا",
        salon_cleaner: "عامل نظافة صالون",
      },
    },

    accounting: {
      title: "قطاع المحاسبين",
      groups: {
        general_accounting: "المحاسبة العامة",
        audit_compliance: "التدقيق والالتزام",
        finance_analysis: "المالية والتحليل",
      },
      professions: {
        general_accountant: "محاسب عام",
        assistant_accountant: "مساعد محاسب",
        payroll_accountant: "محاسب رواتب",
        cost_accountant: "محاسب تكاليف",
        inventory_accountant: "محاسب مخزون",
        sales_accountant: "محاسب مبيعات",
        procurement_accountant: "محاسب مشتريات",

        internal_auditor: "مدقق حسابات داخلي",
        external_auditor: "مدقق حسابات خارجي",
        compliance_officer: "مسؤول التزام مالي",

        financial_analyst: "محلل مالي",
        finance_manager: "مدير مالي",
        chief_accountant: "رئيس حسابات",
      },
    },

    legal: {
      title: "القطاع القانوني",
      groups: {
        law: "المحاماة",
        legal_support: "مساندة قانونية",
        government_relations: "علاقات حكومية",
      },
      professions: {
        civil_lawyer: "محامي قضايا مدنية",
        commercial_lawyer: "محامي قضايا تجارية",
        labor_lawyer: "محامي قضايا عمالية",
        corporate_lawyer: "محامي شركات",
        legal_consultant: "مستشار قانوني",

        legal_assistant: "مساعد محامي",
        law_office_secretary: "سكرتير مكتب محاماة",
        court_runner: "مندوب محاكم",
        case_archive_clerk: "أرشيف قضايا",

        government_liaison: "مندوب جهات حكومية",
        licensing_officer: "مسؤول تراخيص",
        residency_permit_runner: "مندوب تجديد إقامات وتصاريح",
      },
    },

    engineering: {
      title: "قطاع المهندسين",
      groups: {
        civil_engineering: "الهندسة المدنية",
        architecture: "الهندسة المعمارية",
        mep: "ميكانيك / كهرباء / تكييف",
        software_networks: "هندسة البرمجيات والشبكات",
        engineering_management: "إدارة هندسية",
      },
      professions: {
        civil_structural_engineer: "مهندس مدني إنشائي",
        civil_infrastructure_engineer: "مهندس مدني بنية تحتية",
        qa_engineer_projects: "مهندس ضبط جودة مشاريع",
        quantity_surveyor: "مهندس كميات",

        architect: "مهندس معماري",
        interior_designer: "مهندس تصميم داخلي",
        facade_engineer: "مهندس واجهات",
        decor_engineer: "مهندس ديكور",

        hvac_mechanical_engineer: "مهندس ميكانيك تكييف",
        plumbing_engineer: "مهندس سباكة",
        electrical_building_engineer: "مهندس كهرباء مباني",
        fire_engineer: "مهندس حريق",
        elevator_engineer: "مهندس مصاعد",

        software_engineer: "مهندس برمجيات",
        network_engineer: "مهندس شبكات",
        systems_engineer: "مهندس نظم",
        information_security_engineer: "مهندس أمن معلومات",
        data_engineer: "مهندس بيانات",

        engineering_project_manager: "مدير مشروع هندسي",
        engineering_documents_coordinator: "منسق وثائق هندسية",
      },
    },

    technicians: {
      title: "قطاع فنيون كهرباء وميكانيك للسيارات والدراجات",
      groups: {
        auto_technicians: "فنيون سيارات",
        bike_technicians: "فنيون دراجات نارية وكهربائية",
        electromechanical: "فنيون كهرباء ميكانيكية",
      },
      professions: {
        auto_mechanic: "ميكانيكي سيارات",
        auto_electrician: "كهربائي سيارات",
        car_diagnostics_technician: "فني فحص كمبيوتر سيارات",
        engine_gearbox_technician: "فني جير ومكائن",
        car_ac_technician: "فني تكييف سيارات",
        tire_puncture_technician: "فني إطارات وبنشر",

        motorcycle_mechanic: "فني صيانة دراجات نارية",
        e_scooter_technician: "فني صيانة سكوتر كهربائي",
        bike_tire_technician: "فني إطارات وبنشر دراجات",

        light_industrial_electrician: "فني كهرباء صناعية خفيفة",
        light_equipment_mechanic: "فني ميكانيك معدات خفيفة",
      },
    },

    social_media: {
      title: "قطاع السوشيال ميديا والتسويق الإلكتروني",
      groups: {
        accounts_content: "إدارة الحسابات والمحتوى",
        design_graphics: "التصميم والجرافيك",
        paid_ads_analytics: "الإعلانات الممولة والتحليل",
        photo_video_production: "التصوير والإنتاج",
      },
      professions: {
        social_media_manager: "مدير سوشيال ميديا",
        social_accounts_manager: "مسؤول إدارة حسابات منصات التواصل",
        content_creator: "صانع محتوى",
        arabic_copywriter: "كاتب محتوى عربي",
        bilingual_copywriter: "كاتب محتوى عربي / إنجليزي",
        community_responder: "موظف رد على التعليقات والرسائل",
        campaign_coordinator: "منسق حملات سوشيال ميديا",

        graphic_designer: "مصمم جرافيك",
        social_posts_designer: "مصمم منشورات سوشيال ميديا",
        motion_graphics_designer: "مصمم موشن جرافيك",
        social_video_editor: "مونتير فيديو سوشيال ميديا",
        digital_ads_designer: "مصمم إعلانات رقمية",

        paid_ads_fb_ig_specialist: "أخصائي إعلانات ممولة فيسبوك وإنستغرام",
        paid_ads_snap_tiktok_specialist: "أخصائي إعلانات سناب شات وتيك توك",
        digital_marketing_generalist: "أخصائي تسويق إلكتروني عام",
        ads_data_analyst: "محلل بيانات الحملات الإعلانية",
        campaign_optimization_specialist: "أخصائي تحسين نتائج الحملات",

        product_photographer: "مصور منتجات",
        social_videographer: "مصور فيديو سوشيال ميديا",
        events_photographer: "مصور مناسبات وفعاليات",
        short_content_director: "مخرج محتوى قصير",
        lighting_assistant: "مساعد تصوير وإضاءة",
      },
    },

    other: {
      title: "قطاعات أخرى",
      groups: {
        retail: "تجارة التجزئة",
        office_admin: "مكاتب وإدارة",
        maintenance_services: "صيانة وخدمات",
      },
      professions: {
        showroom_sales: "بائع معرض",
        cashier: "كاشير",
        shelf_stocker: "مرتب رفوف",
        sales_representative: "مندوب مبيعات",

        receptionist: "موظف استقبال",
        secretary: "سكرتير",
        admin_assistant: "مساعد إداري",
        hr_officer: "موظف موارد بشرية",
        customer_service: "موظف خدمة عملاء",
        data_entry: "مدخل بيانات",
        graphic_designer_office: "مصمم جرافيك",

        ac_technician: "فني تكييف",
        building_electrician: "فني كهرباء مباني",
        plumber: "فني سباكة",
        maintenance_carpenter: "نجار صيانة",
        building_cleaner: "عامل نظافة مباني",
        security_guard: "حارس أمن",
      },
    },
  },
  countries: {
    KW: "الكويت",
    SA: "السعودية",
    AE: "الإمارات",
    QA: "قطر",
    BH: "البحرين",
    OM: "عُمان",
    EG: "مصر",
    JO: "الأردن",
    LB: "لبنان",
    SY: "سوريا",
    IQ: "العراق",
    YE: "اليمن",
    TN: "تونس",
    DZ: "الجزائر",
    MA: "المغرب",
    TR: "تركيا",
    IR: "إيران",
    PK: "باكستان",
    IN: "الهند",
    BD: "بنغلاديش",
    NP: "نيبال",
    LK: "سريلانكا",
    PH: "الفلبين",
    ET: "إثيوبيا",
    KE: "كينيا",
    NG: "نيجيريا",
    GH: "غانا",
    FR: "فرنسا",
    DE: "ألمانيا",
    IT: "إيطاليا",
    ES: "إسبانيا",
    GB: "المملكة المتحدة",
    US: "الولايات المتحدة",
    CA: "كندا",
    AU: "أستراليا",
    NZ: "نيوزيلندا",
  },

  termSs: {
    header: { title: "الشروط والأحكام" },
    accept: {
      button: "أوافق على الشروط والأحكام",
      accepted: "تمت الموافقة",
      saving: "جارٍ الحفظ...",
      alreadyAccepted: "تم حفظ موافقتك على الشروط.",
      loginRequired: "يرجى تسجيل الدخول أولاً لإتمام الموافقة.",
      failed: "فشل حفظ الموافقة. حاول مرة أخرى.",
      successTitle: "تم",
      successMsg: "تم حفظ موافقتك بنجاح.",
    },
  },
  logout: {
    title: "تسجيل الخروج",
    card: {
      title: "هل تريد تسجيل الخروج؟",
      subtitle: "سيتم إنهاء الجلسة الحالية والعودة إلى صفحة تسجيل الدخول.",
      button: "تسجيل الخروج",
      cancel: "إلغاء",
    },
    confirm: {
      title: "تأكيد تسجيل الخروج",
      message: "هل أنت متأكد أنك تريد تسجيل الخروج؟",
      cancel: "إلغاء",
      ok: "خروج",
    },
  },
};

// ✅ sectorBrowse بدون تكرار بيانات القطاعات
const sectorBrowse = {
  common: {
    loading: "جاري تحميل...",
    invalidSector: "القطاع غير صحيح",
    unknownSector: "القطاع غير معروف",
    otherProfession: "مهنة أخرى",
  },
  header: {
    subtitle: "اختر المهنة المناسبة لعرض الوظائف / التقديم",
  },
  search: {
    placeholder: "ابحث عن مهنة…",
  },
  sectors: ar.sectors,
};

(ar as any).sectorBrowse = sectorBrowse;

(ar as any).commercialAds = {
  title: "إعلانات تجارية",
  subtitle: "تصفح أو انشر إعلانات تجارية",
  browse: "تصفح الإعلانات",
  postAd: "أضف إعلان",
  myAds: "إعلاناتي التجارية",
  allCategories: "الكل",
  searchPlaceholder: "ابحث في الإعلانات...",
  noAds: "لا توجد إعلانات",
  loading: "جار التحميل...",
  create: {
    title: "إضافة إعلان تجاري",
    selectCategory: "اختر الفئة",
    description: "الوصف (مخفي، للبحث فقط)",
    descriptionHint: "كلمات مفتاحية لمساعدة المستخدمين في العثور على إعلانك",
    externalUrl: "رابط خارجي (اختياري)",
    externalUrlHint: "موقع إلكتروني أو رابط تطبيق أو صفحة تواصل",
    whatsappNumber: "رقم واتساب",
    callNumber: "رقم الاتصال المباشر",
    duration: "المدة",
    durationWeeks: "{{count}} أسبوع — {{price}} د.ك",
    uploadBanner: "رفع البانر (3:4)",
    changeBanner: "تغيير البانر",
    continuePayment: "متابعة للدفع",
    notice: "تنبيه",
    fillRequired: "يرجى إكمال جميع الحقول المطلوبة",
    invalidImage: "يرجى رفع صورة البانر",
    waRequired: "رقم واتساب مطلوب",
    callRequired: "رقم الاتصال المباشر مطلوب",
    invalidNumber: "يجب أن يحتوي رقم الهاتف على أرقام فقط",
    numberTooShort: "الرقم يبدو قصيراً للدولة المختارة. هل تريد المتابعة؟",
    jobVacancyRejectedTitle: "إعلان توظيف غير مصرح به",
    jobVacancyRejectedMsg:
      "عذراً، يمنع نشر إعلانات التوظيف والوظائف الشاغرة ضمن البنرات التجارية. لنشر إعلان وظيفة، يرجى استخدام قسم نشر الوظائف المخصص.",
    error: "خطأ",
  },
  manage: {
    title: "إعلاناتي التجارية",
    detail: "تفاصيل الإعلان",
    edit: "تعديل",
    renew: "تجديد",
    delete: "حذف",
    continuePayment: "متابعة الدفع",
    confirmDelete: "حذف الإعلان",
    confirmDeleteMsg: "هل أنت متأكد من حذف هذا الإعلان؟",
    cancel: "إلغاء",
    status: "الحالة",
    pending: "معلق",
    active: "نشط",
    expired: "منتهي",
    weeks: "{{count}} أسبوع",
    price: "{{amount}} د.ك",
    noAds: "لا توجد إعلانات تجارية بعد",
    editTitle: "تعديل إعلان تجاري",
    save: "حفظ التعديلات",
  },
  filters: {
    all: "الكل",
    active: "نشطة",
    pending: "معلقة",
    expired: "منتهية",
  },
};

(ar as any).chat = {
  navLabel: "المحادثات",
  title: "الرسائل",
  emptyTitle: "لا توجد محادثات بعد",
  emptySubtitle: "ابدأ محادثة مع أحد المتقدمين من صفحة تفاصيل إعلانه.",
  newMessage: "رسالة جديدة",
  typeMessage: "اكتب رسالة",
  send: "إرسال",
  today: "اليوم",
  yesterday: "أمس",
  attachment: "مرفق",
  attachmentPickImage: "صورة / فيديو",
  attachmentPickDocument: "مستند",
  attachmentPickCancel: "إلغاء",
  attachmentTooLarge: "حجم الملف كبير جداً (الحد 10 ميغابايت).",
  attachmentError: "تعذر إرفاق الملف. حاول مرة أخرى.",
  uploading: "جارٍ الرفع...",
  messageFailed: "فشل إرسال الرسالة. انقر للإعادة.",
  roomCreating: "جارٍ بدء المحادثة...",
  roomError: "تعذر بدء المحادثة. حاول مرة أخرى.",
  you: "أنت",
  openChat: "محادثة / Chat",
  notificationTitle: "رسالة جديدة من {{name}}",
  searchPlaceholder: "ابحث في المحادثات",
  noResults: "لا توجد محادثات مطابقة.",
  lastMessage: "آخر رسالة",
  loading: "جاري التحميل...",
  pleaseLogin: "يرجى تسجيل الدخول لعرض المحادثات الخاصة بك.",
  loginTitle: "تسجيل الدخول مطلوب",
  fallbackCompany: "شركة",
  fallbackUser: "مستخدم",
  daysAgo_one: "منذ يوم",
  daysAgo_other: "منذ {{count}} يوم",
  weeksAgo_one: "منذ أسبوع",
  weeksAgo_other: "منذ {{count}} أسبوع",
  monthsAgo_one: "منذ شهر",
  monthsAgo_other: "منذ {{count}} شهر",
  viewDetails: "عرض",
  notificationFallback: "إشعار جديد",
  loginRequired: "يرجى تسجيل الدخول لبدء محادثة.",
  cannotStart: "تعذر بدء المحادثة.",
  noCompany:
    "تعذر العثور على ملف شركتك. يرجى التأكد من تسجيل الدخول بحساب شركة.",
  auth: {
    errors: {
      register_failed: "فشل إنشاء الحساب. حاول مرة أخرى.",
      account_exists:
        "يوجد حساب مسجل بهذا البريد الإلكتروني. يرجى تسجيل الدخول.",
      login_failed: "فشل تسجيل الدخول. حاول مرة أخرى.",
      invalid_credentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
      account_not_found: "بيانات الحساب غير موجودة. يرجى إنشاء حساب جديد.",
      two_factor_disabled: "التحقق بخطوتين غير مفعّل.",
      rate_limited:
        "محاولات كثيرة جداً. يرجى الانتظار 15 دقيقة ثم المحاولة مجدداً.",
      email_unconfirmed:
        "بريدك الإلكتروني غير مؤكد بعد. يرجى إدخال رمز التحقق المرسل إليك.",
      verify_failed: "فشل التحقق. يرجى التأكد من الرمز والمحاولة مجدداً.",
    },
    rateLimit: {
      title: "تجاوزت الحد المسموح",
      msg:
        "لقد تجاوزت الحد الأقصى لعدد المحاولات. يرجى الانتظار 15 دقيقة ثم المحاولة مجدداً.",
      deleteAccountMsg:
        "محاولات حذف كثيرة جداً. يرجى الانتظار 15 دقيقة ثم المحاولة مجدداً.",
    },
  },
};

export default ar;
