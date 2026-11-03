// i18n/en.ts

const en = {
  pin: {
    badge: "Pinned",
    upgradeButton: "Pin Upgrade",
    upgradeCta: "Pin Upgrade ({{price}} KWD / {{days}} days)",
    upgradeBlocked: "Only active paid ads can be pinned.",
  },
  onboarding: {
    lang: { en: "English", ar: "Arabic" },
    goalsBadge: "Goals",
    slide1: {
      title: "Your next job starts here",
      line1:
        "Discover career opportunities that match your skills and ambitions across various sectors.",
    },
    slide2: {
      title: "Opportunities designed for you",
      line1:
        "Get job recommendations built on your experience and professional interests.",
    },
    slide3: {
      title: "Apply easily and connect with confidence",
      line1:
        "Apply for jobs directly and track your applications through a smooth and clear experience.",
    },
    slide4: {
      title: "Keep track of your applications first-hand",
      line1:
        "Stay informed of the hiring stages and updates of your applications in one place.",
      subtitleTop: "Ready to get STARTED?",
    },
    login: {
      company: "Login for Companies & Entrepreneurs",
      jobseeker: "Login for Job Seekers",
    },
    actions: {
      next: "Next",
      startNow: "Start Now",
      skip: "Skip",
    },
  },

  forms: {
    governorate: "Governorate",
    emirate: "Emirate",
    selectGovernorate: "Select Governorate",
    selectEmirate: "Select Emirate",
    all: "All",
  },

  settings: {
    title: "Settings",

    account_section: "Account",
    full_name: "Full Name",
    email: "Email",
    account_type: "Account Type",
    account_job_seeker: "Job Seeker",
    account_company: "Company / Employer",
    account_unknown: "Unknown",
    password_security: "Password & Security",
    phone: "Mobile Number",

    notifications_section: "Notifications",
    job_notifications: "Job Notifications",
    message_notifications: "Message Notifications",
    order_updates: "Application Updates",

    app_section: "Application",
    dark_mode: "Dark Mode",
    language: "Language",

    language_section: "Language & Interface",
    language_hint: "Choose the app interface language.",
    arabic: "Arabic",
    english: "English",

    support_section: "Support & Help",
    contact_us: "Contact Us",
    contact_desc: "Technical support and inquiries.",
    change_password: "Change Password",
    logout: "Log out from this device",
    logout_confirm_title: "Log out",
    logout_confirm_msg: "Are you sure you want to log out?",
    cancel: "Cancel",
    logout_confirm: "Log out",

    walkthrough_section: "App tour",
    replay_walkthrough: "Show app tour again",
    replay_walkthrough_desc:
      "Replay the spotlight guide from the home screen. You will be taken to Home first.",
    replay_walkthrough_confirm_title: "Replay app tour?",
    replay_walkthrough_confirm_msg:
      "This clears your “tour completed” choice on this device and starts the guide after a short delay.",
    replay_walkthrough_confirm: "Replay",
  },

  jobSectorPick: {
    v2: {
      headerTitle: "Select a sector",
      availableSectors: "Available sectors",
      subtitle: {
        default: "Choose the right sector to view jobs / apply",
        inside_kw: "Inside {{country}}",
        outside_kw: "Outside {{country}} (to work in {{country}})",
        part_time_kw: "Part-time inside {{country}}",
        companyFallback: "Choose a sector",
      },
      sector: {
        construction: "Construction",
        medical: "Medical",
        delivery: "Delivery",
        food: "Food",
        education: "Education",
        beauty: "Beauty",
        accounting: "Accounting",
        legal: "Legal",
        engineering: "Engineering",
        other: "Other",
        social_media: "Social Media",
        technicians: "Technicians",
        banking_money_exchange: "Banking & money exchange sector",
        security_guarding: "Security & guarding sector",
      },
    },
  },

  globalFilter: {
    title: "Smart filters",
    open: "Filters",
    close: "Close filters",
    filterProfession: "Filter profession",
    mainSector: "Main sector",
    subSector: "Sub sector",
    profession: "Profession",
    apply: "Apply",
    reset: "Reset",
    all: "All",
  },

  // ✅ English
  changePassword: {
    title: "Change Password",
    updatingTitle: "Update Password",
    updatingHint:
      "For your account security, use a strong password and never share it with anyone.",

    currentPassword: "Current password",
    newPassword: "New password",
    confirmNewPassword: "Confirm new password",

    currentPlaceholder: "Enter current password",
    newPlaceholder: "Enter new password",
    confirmPlaceholder: "Re-enter new password",

    saveButton: "Save password",
    lockedButton: "Temporarily locked",

    redirectLoading: "Redirecting to the login page...",

    // Alerts
    alertTitleWarning: "Warning",
    alertFillAll: "Please fill in all fields.",
    alertNewTooShort: "New password must be at least 8 characters.",
    alertConfirmNotMatch:
      "Password confirmation does not match the new password.",
    alertNewSameAsOld:
      "The new password must be different from the current password.",

    alertTooManyAttempts:
      "Too many attempts. Try again in {{seconds}} seconds.",
    attemptsLeft: "Attempts left: {{left}}",

    alertErrorTitle: "Error",
    alertEmailMissing:
      "No email is linked to this account. Please log in again.",
    alertCurrentWrong: "Current password is incorrect.",
    alertGenericError:
      "An error occurred while changing the password. Please try again.",

    alertSuccessTitle: "Done",
    alertSuccessMsg: "Password changed successfully.",
    alertSuccessOk: "OK",
  },

  // ✅ English
  forgotPassword: {
    title: "Forgot Password",

    // Stages
    recoverTitle: "Recover your account",
    setNewTitle: "Set a new password",
    hint: "Enter your email and we’ll send you a recovery link.",
    setNewHint: "Create a new password now.",

    // Labels / Placeholders
    emailLabel: "Email",
    emailPlaceholder: "Enter the email linked to your account",

    newPasswordLabel: "New password",
    newPasswordPlaceholder: "Enter a new password",

    confirmPasswordLabel: "Confirm password",
    confirmPasswordPlaceholder: "Re-enter the new password",

    // Buttons
    sendLinkBtn: "Send recovery link",
    resetButton: "Change password",
    backToRequest: "Back to sending the link",

    // Info messages
    recoveryReady: "Recovery link opened. You can now set a new password.",
    safeSuccessMsg:
      "If this email is registered, a password reset link will be sent to it shortly.",
    passwordUpdatedMsg: "Password updated successfully. Please log in again.",

    // Cooldown
    cooldownMsg: "Please wait a moment before trying again.",

    // Alerts
    alertWarningTitle: "Warning",
    alertFillAll: "Please fill in all fields.",
    alertEmailInvalid: "Please enter a valid email address.",
    alertNewTooShort: "New password must be at least 6 characters.",
    alertConfirmNotMatch: "Passwords do not match.",

    alertErrorTitle: "Error",
    recoverySessionMissing:
      "Recovery session not found. Please open the recovery link from your email first.",
    alertGenericError: "An unexpected error occurred. Please try again.",

    alertSuccessTitle: "Done",
    alertSuccessGoLogin: "Log in",
  },

  // ✅ English
  login: {
    title: "Ready to start?",
    subtitleTop: "Log in now and choose the account type that suits you",
    subtitleSmall:
      "You can log in as a company/entrepreneur or as a job seeker",

    companyBtn: "Companies & Entrepreneurs",
    jobseekerBtn: "Job seekers",

    modeCompany: "Login for companies & entrepreneurs",
    modeJobseeker: "Login for job seekers",

    emailPlaceholder: "Email",
    passwordPlaceholder: "Password",

    // Loading states
    checkingSession: "Checking...",
    buttonLoading: "Logging in...",

    // Alerts / Errors
    alertErrorTitle: "Error",
    alertFillFields: "Please enter a valid email and password.",
    alertLoginFailed:
      "Couldn't log in. Please check your details and try again.",
    cooldownMsg: "Please wait a moment and try again.",
    noSessionMsg:
      "Signed in but no session was returned. Your email may be unverified or sign-in settings changed.",
    bannedMsg: "This account is suspended. Please contact support.",

    // Buttons / CTAs
    buttonCompany: "Login as Company/Entrepreneur",
    buttonJobseeker: "Login",

    dividerText: "OR",
    registerText: "Create a new account",
    backToHome: "Back to home",
    forgotPassword: "Forgot your password?",
  },

  // ✅ English
  register: {
    // Titles / Subtitles
    title: "Create Account",
    subtitleCompany: "Create a company account to start posting jobs and ads.",
    subtitleJobseeker: "Create a job seeker account to apply easily.",

    // Placeholders
    fullNamePlaceholder: "Full name",
    companyNamePlaceholder: "Company name",
    emailPlaceholder: "Email",
    passwordPlaceholder: "Password",
    confirmPasswordPlaceholder: "Confirm password",
    nationalityPlaceholder: "Nationality",
    countryPlaceholder: "Country of Residency",
    selectNationalityTitle: "Select Nationality",
    selectCountryTitle: "Select Country of Residency",
    dropdownSearch: "Search...",

    // Buttons / CTAs
    buttonCompany: "Create Company Account",
    buttonJobseeker: "Create Job Seeker Account",
    loginCta: "Already have an account? Log in",
    backToHome: "Back",

    // Divider
    dividerText: "OR",

    // ✅ Terms checkbox/text
    acceptTerms: "I agree to the Terms & Conditions",
    mustAcceptTerms:
      "You must accept the Terms & Conditions before creating an account.",

    // Terms text
    termsTextPart1: "By creating an account, you agree to ",
    termsLink: "Terms & Conditions",
    termsTextPart2: " and the usage policy.",

    // Alerts / Messages
    alertGenericError:
      "Couldn't create the account. Please check your details and try again.",
    alertErrorTitle: "Error",
    alertFillJobseeker: "Please fill in all required fields.",
    alertFillCompany: "Please fill in all required fields.",
    alertPasswordTooShort: "Password is too short (minimum 6 characters).",
    alertPasswordMismatch: "Password confirmation does not match.",
    cooldownMsg: "Please wait a moment and try again.",
    alertSuccessTitle: "Done",
    alertSuccessMsg: "Account created successfully.",
    alertSuccessGoLogin: "Continue",
    partialSetupMsg:
      "Your account was created, but some setup steps failed. Please try logging in again.",
    verifyEmailMsg:
      "Account created. Please verify your email to activate the account, then log in.",
  },
  termSs: {
    header: { title: "Terms & Conditions" },
    accept: {
      button: "I agree to the Terms & Conditions",
      accepted: "Accepted",
      saving: "Saving...",
      alreadyAccepted: "Your acceptance of the terms has been saved.",
      loginRequired: "Please log in first to complete the acceptance.",
      failed: "Failed to save acceptance. Please try again.",
      successTitle: "Done",
      successMsg: "Your acceptance has been saved successfully.",
    },
  },
  // ✅ English
  adDetails: {
    basicInfoTitle: "Personal Information",
    fullNameLabel: "Full name",
    phoneLabel: "Phone",
    emailLabel: "Email",
    ageLabel: "Age",
    nationalityLabel: "Nationality",
    yearsExpLabel: "Years of experience",
    jobTitleLabel: "Job title",
    shortCvTitle: "Short bio",
    attachmentsTitle: "Attachments",

    cvTitle: "Resume (CV)",
    certificatesTitle: "Certificates / Attachments",
    noAttachments: "No attachments",
    certAttached: "Attachment",

    preview: "Preview",
    download: "Download",

    downloadSuccessTitle: "Downloaded",
    downloadSuccessMessage: "File saved successfully.",
    downloadErrorTitle: "Download failed",
    downloadErrorMessage: "Something went wrong while downloading the file.",

    fallbackName: "No name",
    defaultJobRole: "Unknown",
    defaultAge: "Unknown",
    defaultNationality: "Unknown",
    defaultYearsExp: "Unknown",
    defaultShortCv: "No bio provided.",

    webOpenedMsg:
      "Opened in the browser. Use the browser Download button to save it.",

    shiftTypeLabel: "Shift type",
    shiftTypeFallback: "Unknown",
  },

  // ✅ English
  applicants: {
    sectorFallback: "Selected sector",
    selectedProfessionFallback: "Selected profession",

    headerInside: "Applicants inside {{country}}",
    headerOutside:
      "Applicants outside {{country}} (for work inside {{country}})",
    headerExtra: "Extra shift applicants inside {{country}}",
    headerAll: "All applicants (Inside + Outside + Extra shift)",

    searchPlaceholder: "Search by nationality...",
    metaNationalityPrefix: "Nationality: ",

    filterPinnedTitle: "Filter by featured",
    filterPinnedAll: "All (featured)",
    filterPinnedAllLabel: "All (featured & not featured)",
    filterPinnedPinned: "Featured only",
    filterPinnedOnlyLabel: "Featured only",
    filterPinnedNotPinned: "Not featured only",
    filterPinnedNotLabel: "Not featured only",

    yearsMenuTitle: "Years inside {{country}}",
    yearsAll: "All years",
    yearsInsidePrefix: "Inside {{country}} {{years}} years",
    badgeYearsDefault: "Years not specified",

    nationalityMenuTitle: "Filter by country / nationality",
    nationalityAll: "All nationalities",

    pinnedLabel: "Featured",

    // ✅ used in code but missing
    defaultName: "No name",
    adTitleFallback: "No ad title",
    emptyState: "No matching applicants right now.",

    // optional
    shiftAll: "Shift: All",
    shiftMorning: "Shift: Morning",
    shiftEvening: "Shift: Evening",
  },

  common: {
    loading: "loading...",
    error: "Error", // ← ناقص

    ok: "ok",
    errorTitle: "Error",
    successTitle: "Success",
    success: "Success",
    errors: {
      generic: "Something went wrong. Please try again.",
      unexpected: "An unexpected error occurred. Please try again.",
      account_exists:
        "An account with this email already exists. Please log in instead.",
      payment_init_failed: "Could not start payment. Please retry.",
      payment_gateway_error:
        "Payment gateway is temporarily unavailable. Try again shortly.",
      delete_account_failed:
        "We could not delete your account now. Please try again.",
      wrong_password: "Incorrect current password. Please try again.",
      invalid_password_format: "Password format is invalid.",
      invalid_token: "Your session is invalid or expired. Please log in again.",
      missing_auth: "You need to be logged in to continue.",
      validation_error:
        "Please review your input and fix the highlighted fields.",
      payload_too_large:
        "The submitted data is too large. Reduce attachments and retry.",
      profile_update_failed: "Could not save profile updates. Please retry.",
      method_not_allowed: "This action is not allowed.",
      no_active_plan:
        "No active plan is available right now. Please try later.",
      rate_limited:
        "Too many attempts. Please wait a few minutes and try again.",
      internal_error: "Server error. Please try again later.",
    },

    // merged: chooseProfession + currency/actions (was duplicated)
    chooseProfessionSubtitle: "Choose the right profession to view applicants",
    searchProfessionPlaceholder: "Search for a profession...",
    invalidSector: "Invalid sector",
    unknownSector: "Unknown sector",
    otherProfession: "Other profession",

    currency: { kd: "KD" },
    actions: { close: "Close", ok: "OK", back: "Back" },

    alert: { warningTitle: "Notice", errorTitle: "Error" },
    back: "Back",
  },

  sectors: {
    construction: {
      title: "Construction Sector",
      groups: {
        concrete_structure: "Concrete & Structure",
        rebar_steel: "Rebar & Steel Fixing",
        masonry_plaster: "Masonry & Plastering",
        interior_finishing: "Interior Finishing",
        mep_plumbing_electrical_ac: "Plumbing, Electrical & AC",
        facades_aluminum_glass: "Facades, Aluminum & Glass",
        safety_site_management: "Safety & Site Organization",
        warehouses_site_support: "Warehouses & Site Support",
      },
      professions: {
        concrete_pourer: "Concrete pourer",
        formwork_carpenter_columns_slabs:
          "Formwork carpenter (columns & slabs)",
        concrete_structure_carpenter: "Concrete structure carpenter",
        concrete_formwork_worker: "Concrete formwork worker",
        concrete_foreman: "Concrete foreman",
        foundations_worker: "Foundations worker",
        foundation_excavator_operator: "Foundation excavator operator",

        rebar_foundations: "Rebar fixer (foundations)",
        rebar_columns_slabs: "Rebar fixer (columns & slabs)",
        steel_foreman: "Steel foreman",
        rebar_tying_worker: "Rebar tying worker",

        block_mason: "Block mason",
        insulated_brick_mason: "Insulated brick mason",
        interior_plasterer: "Interior plasterer",
        exterior_plasterer: "Exterior plasterer",
        facade_stone_installer: "Facade stone installer",
        plasterer_qassar: "Plasterer",

        interior_painter: "Interior painter",
        exterior_painter: "Exterior painter",
        wallpaper_technician: "Wallpaper technician",
        gypsum_board_technician: "Drywall (gypsum board) technician",
        gypsum_decor_technician: "Gypsum decor technician",
        doors_finish_carpenter: "Door finishing carpenter",
        cabinets_carpenter: "Cabinet/kitchen carpenter",
        tiles_floor_technician: "Floor tiles technician",
        tiles_bathroom_technician: "Bathroom tiles technician",
        marble_granite_technician: "Marble & granite technician",

        plumber_rough_in: "Plumber (rough-in)",
        plumber_final_install: "Plumber (final installation)",
        building_electrician_rough_in: "Building electrician (rough-in)",
        switchboard_electrician: "Switchboard electrician",
        fire_alarm_technician: "Fire alarm technician",
        central_ac_technician: "Central AC technician",
        split_ac_technician: "Split AC technician",
        elevator_installer: "Elevator installer",
        elevator_maintenance: "Elevator maintenance technician",

        aluminum_windows_doors: "Aluminum windows & doors technician",
        sliding_glass_doors: "Sliding glass doors technician",
        glass_facade_technician: "Glass facade technician",
        cladding_facade_technician: "Cladding facade technician",
        stainless_handrail_technician: "Stainless handrail technician",

        osh_safety_officer: "Occupational safety officer",
        site_cleanliness_supervisor: "Site cleanliness supervisor",
        construction_site_guard: "Construction site guard",
        debris_removal_supervisor: "Construction debris removal supervisor",

        construction_material_storekeeper: "Construction materials storekeeper",
        site_material_receiver: "Site materials receiver",
        custody_controller: "Custody controller",
        site_clerk: "Site clerk",
        assistant_site_supervisor: "Assistant site supervisor",
      },
    },

    medical: {
      title: "Medical Services Sector",
      groups: {
        doctors: "Doctors",
        nursing: "Nursing",
        labs_imaging: "Labs & Imaging",
        pharmacy: "Pharmacy",
        rehab_support: "Rehabilitation & Allied Health",
        medical_admin: "Medical Administration",
      },
      professions: {
        internal_medicine_doctor: "Internal medicine doctor",
        pediatric_doctor: "Pediatrician",
        obgyn_doctor: "Obstetrics & Gynecology doctor",
        dentist: "Dentist",
        dermatologist: "Dermatologist",
        emergency_doctor: "Emergency doctor",
        icu_doctor: "Intensive care doctor",
        anesthesiologist: "Anesthesiologist",
        radiologist: "Radiologist",

        general_nurse: "General nurse",
        icu_nurse: "ICU nurse",
        er_nurse: "ER nurse",
        or_nurse: "Operating room nurse",
        pediatric_nurse: "Pediatric nurse",
        nursing_assistant: "Nursing assistant",
        elderly_care_assistant: "Elderly care assistant",

        lab_technician: "Lab technician",
        blood_bank_specialist: "Blood bank specialist",
        radiology_technician: "Radiology technologist",
        mri_technician: "MRI technologist",
        ultrasound_technician: "Ultrasound technologist",
        medical_sterilization_technician: "Medical sterilization technician",

        pharmacist: "Pharmacist",
        pharmacy_assistant: "Pharmacy assistant",
        pharmacy_warehouse_technician: "Pharmacy warehouse technician",

        physiotherapist: "Physiotherapist",
        physiotherapy_assistant: "Physiotherapy assistant",
        clinical_dietitian: "Clinical dietitian",
        speech_therapist: "Speech therapist",
        audiologist: "Audiologist",

        clinic_receptionist: "Clinic receptionist",
        appointment_coordinator: "Appointment coordinator",
        medical_records_clerk: "Medical records clerk",
        medical_secretary: "Medical secretary",
        medical_center_manager: "Medical center manager",
      },
    },

    delivery: {
      title: "Delivery & Drivers Sector",
      groups: {
        drivers_delivery: "Drivers & Delivery",
        fleet_ops: "Fleet Operations",
        warehouse_sorting: "Warehousing & Sorting",
        heavy_transport: "Heavy Equipment & Transport",
      },
      professions: {
        delivery_driver_bike: "Delivery driver (bike)",
        delivery_driver_car: "Delivery driver (car)",
        courier_van_driver: "Courier van driver",
        staff_bus_driver: "Staff bus driver",
        school_bus_driver: "School bus driver",
        private_driver: "Private driver",

        dispatcher: "Delivery dispatcher",
        fleet_supervisor: "Fleet supervisor",
        vehicle_tracking_officer: "Vehicle tracking officer",
        delivery_data_entry: "Delivery orders data entry",
        delivery_customer_service: "Delivery customer service",

        parcel_sorter: "Parcel sorter",
        loader_unloader: "Loader / unloader",
        shipping_storekeeper: "Shipping storekeeper",
        forklift_operator: "Forklift operator",
        returns_officer: "Returns officer",

        tower_crane_operator: "Tower crane operator",
        mobile_crane_operator: "Mobile crane operator",
        water_tanker_driver: "Water tanker driver",
        truck_dump_driver: "Truck / dump driver",
        concrete_mixer_driver: "Concrete mixer driver",
      },
    },

    food: {
      title: "Restaurants & Hotels Sector",
      groups: {
        kitchen_prep: "Kitchen & Prep",
        coffee_drinks: "Coffee & Drinks",
        dining_service: "Dining & Guest Service",
        hotel_frontdesk: "Hotel Front Desk",
        housekeeping_cleaning: "Housekeeping & Cleaning",
        management_ops: "Management & Operations",
      },
      professions: {
        head_chef: "Head chef",
        sous_chef: "Sous chef",
        pastry_chef: "Pastry chef",
        dessert_chef: "Dessert chef",
        grill_chef: "Grill chef",
        assistant_chef: "Assistant chef",
        prep_worker: "Prep worker",

        barista: "Barista",
        juice_maker: "Juice maker",
        drinks_preparer: "Cold & hot drinks preparer",

        waiter: "Waiter",
        floor_captain: "Floor captain",
        floor_supervisor: "Floor supervisor",
        hostess: "Host / hostess",
        hotel_room_service: "Hotel room service attendant",

        hotel_receptionist: "Hotel receptionist",
        reservations_agent: "Reservations agent",
        concierge: "Concierge",
        bellboy: "Bellboy",

        hotel_room_cleaner: "Hotel room cleaner",
        housekeeping_supervisor: "Housekeeping supervisor",
        dishwasher: "Dishwasher",
        kitchen_cleaner: "Kitchen cleaner",

        restaurant_manager: "Restaurant manager",
        assistant_restaurant_manager: "Assistant restaurant manager",
        branch_manager: "Branch manager",
        restaurant_accountant: "Restaurant accountant",
        social_media_officer_restaurant:
          "Social media officer (restaurant/hotel)",
      },
    },

    education: {
      title: "Education Sector",
      groups: {
        teaching: "Teaching",
        student_support: "Student Support",
        school_admin: "School Administration",
      },
      professions: {
        kindergarten_teacher: "Kindergarten teacher",
        primary_teacher: "Primary teacher",
        arabic_teacher: "Arabic teacher",
        english_teacher: "English teacher",
        math_teacher: "Math teacher",
        science_teacher: "Science teacher",
        computer_teacher: "Computer teacher",
        private_tutor: "Private tutor",

        student_counselor: "Student counselor",
        school_psychologist: "School psychologist",
        special_education_specialist: "Special education specialist",
        librarian: "Librarian",
        activities_supervisor: "Activities supervisor",

        school_principal: "School principal",
        vice_principal: "Vice principal",
        school_secretary: "School secretary",
        admissions_officer: "Admissions officer",
        school_accountant: "School accountant",
      },
    },

    beauty: {
      title: "Beauty & Salons Sector",
      groups: {
        women_beauty: "Women's Beauty",
        men_salon: "Men's Salon",
        reception_ops: "Reception & Operations",
      },
      professions: {
        womens_hairdresser: "Women's hairdresser",
        hairstylist: "Hairstylist",
        makeup_artist: "Makeup artist",
        nail_technician: "Nail technician",
        brow_lash_specialist: "Brow & lash specialist",
        massage_therapist: "Massage therapist",
        henna_artist: "Henna artist",
        skincare_specialist: "Skincare specialist",

        barber: "Barber",
        mens_manicure_pedicure: "Men's manicure & pedicure",
        kids_barber: "Kids barber",
        mens_massage_therapist: "Massage therapist",

        salon_receptionist: "Salon receptionist",
        salon_cashier: "Salon cashier",
        social_media_officer_salon: "Social media officer",
        salon_cleaner: "Salon cleaner",
      },
    },

    accounting: {
      title: "Accounting Sector",
      groups: {
        general_accounting: "General Accounting",
        audit_compliance: "Audit & Compliance",
        finance_analysis: "Finance & Analysis",
      },
      professions: {
        general_accountant: "Accountant",
        assistant_accountant: "Assistant accountant",
        payroll_accountant: "Payroll accountant",
        cost_accountant: "Cost accountant",
        inventory_accountant: "Inventory accountant",
        sales_accountant: "Sales accountant",
        procurement_accountant: "Procurement accountant",

        internal_auditor: "Internal auditor",
        external_auditor: "External auditor",
        compliance_officer: "Compliance officer",

        financial_analyst: "Financial analyst",
        finance_manager: "Finance manager",
        chief_accountant: "Chief accountant",
      },
    },

    legal: {
      title: "Legal Sector",
      groups: {
        law: "Law",
        legal_support: "Legal Support",
        government_relations: "Government Relations",
      },
      professions: {
        civil_lawyer: "Civil lawyer",
        commercial_lawyer: "Commercial lawyer",
        labor_lawyer: "Labor lawyer",
        corporate_lawyer: "Corporate lawyer",
        legal_consultant: "Legal consultant",

        legal_assistant: "Legal assistant",
        law_office_secretary: "Law office secretary",
        court_runner: "Court runner",
        case_archive_clerk: "Case archive clerk",

        government_liaison: "Government liaison",
        licensing_officer: "Licensing officer",
        residency_permit_runner: "Residency & permits runner",
      },
    },

    engineering: {
      title: "Engineering Sector",
      groups: {
        civil_engineering: "Civil Engineering",
        architecture: "Architecture",
        mep: "MEP (Mechanical/Electrical/HVAC)",
        software_networks: "Software & Networks",
        engineering_management: "Engineering Management",
      },
      professions: {
        civil_structural_engineer: "Civil structural engineer",
        civil_infrastructure_engineer: "Civil infrastructure engineer",
        qa_engineer_projects: "Project QA engineer",
        quantity_surveyor: "Quantity surveyor",

        architect: "Architect",
        interior_designer: "Interior designer",
        facade_engineer: "Facade engineer",
        decor_engineer: "Decor designer",

        hvac_mechanical_engineer: "HVAC mechanical engineer",
        plumbing_engineer: "Plumbing engineer",
        electrical_building_engineer: "Electrical building engineer",
        fire_engineer: "Fire protection engineer",
        elevator_engineer: "Elevator engineer",

        software_engineer: "Software engineer",
        network_engineer: "Network engineer",
        systems_engineer: "Systems engineer",
        information_security_engineer: "Information security engineer",
        data_engineer: "Data engineer",

        engineering_project_manager: "Engineering project manager",
        engineering_documents_coordinator: "Engineering document coordinator",
      },
    },

    technicians: {
      title: "Auto & Bike Technicians Sector",
      groups: {
        auto_technicians: "Auto Technicians",
        bike_technicians: "Motorcycle & E-Bike Technicians",
        electromechanical: "Electromechanical",
      },
      professions: {
        auto_mechanic: "Auto mechanic",
        auto_electrician: "Auto electrician",
        car_diagnostics_technician: "Car diagnostics technician",
        engine_gearbox_technician: "Engine & gearbox technician",
        car_ac_technician: "Car AC technician",
        tire_puncture_technician: "Tire & puncture technician",

        motorcycle_mechanic: "Motorcycle mechanic",
        e_scooter_technician: "E-scooter technician",
        bike_tire_technician: "Motorbike tire technician",

        light_industrial_electrician: "Light industrial electrician",
        light_equipment_mechanic: "Light equipment mechanic",
      },
    },

    social_media: {
      title: "Social Media & Digital Marketing Sector",
      groups: {
        accounts_content: "Accounts & Content",
        design_graphics: "Design & Graphics",
        paid_ads_analytics: "Paid Ads & Analytics",
        photo_video_production: "Photo/Video Production",
      },
      professions: {
        social_media_manager: "Social media manager",
        social_accounts_manager: "Social accounts manager",
        content_creator: "Content creator",
        arabic_copywriter: "Arabic copywriter",
        bilingual_copywriter: "Arabic/English copywriter",
        community_responder: "Community responder",
        campaign_coordinator: "Social media campaign coordinator",

        graphic_designer: "Graphic designer",
        social_posts_designer: "Social posts designer",
        motion_graphics_designer: "Motion graphics designer",
        social_video_editor: "Social media video editor",
        digital_ads_designer: "Digital ads designer",

        paid_ads_fb_ig_specialist: "Paid ads specialist (Facebook/Instagram)",
        paid_ads_snap_tiktok_specialist:
          "Paid ads specialist (Snapchat/TikTok)",
        digital_marketing_generalist: "Digital marketing specialist",
        ads_data_analyst: "Ads data analyst",
        campaign_optimization_specialist: "Campaign optimization specialist",

        product_photographer: "Product photographer",
        social_videographer: "Social media videographer",
        events_photographer: "Events photographer",
        short_content_director: "Short-form content director",
        lighting_assistant: "Photography & lighting assistant",
      },
    },

    other: {
      title: "Other Sectors",
      groups: {
        retail: "Retail",
        office_admin: "Office & Administration",
        maintenance_services: "Maintenance & Services",
      },
      professions: {
        showroom_sales: "Showroom sales",
        cashier: "Cashier",
        shelf_stocker: "Shelf stocker",
        sales_representative: "Sales representative",

        receptionist: "Receptionist",
        secretary: "Secretary",
        admin_assistant: "Administrative assistant",
        hr_officer: "HR officer",
        customer_service: "Customer service representative",
        data_entry: "Data entry",
        graphic_designer_office: "Graphic designer",

        ac_technician: "AC technician",
        building_electrician: "Building electrician",
        plumber: "Plumber",
        maintenance_carpenter: "Maintenance carpenter",
        building_cleaner: "Building cleaner",
        security_guard: "Security guard",
      },
    },
  },

  companies: {
    sectorsSelect: {
      headerTitle: "Select Sector (Companies)",
      availableSectors: "Available Sectors",
      subtitleAll: "Choose a sector to view all applicants",
      subtitleExtra: "Choose a sector to view applicants for extra jobs",
      subtitleOutside:
        "Choose a sector to view applicants coming from outside Kuwait",
      subtitleInside: "Choose a sector to view applicants inside Kuwait",
    },
  },

  jobs: {
    applicants: {
      headerTitle: "Job Applicants",
      emptyTitle: "No applicants yet",
      totalApplicants: "Total applicants",
      pending: "Pending",
      reviewed: "Reviewed",
      accepted: "Accepted",
      rejected: "Rejected",

      emailBtn: "Email",
      callBtn: "Call",

      bio: "Bio",
      experience: "Experience",
      education: "Education",
      skills: "Skills",

      appliedPrefix: "Applied",
      jobNotFound: "Job not found",
      notAuthorized: "You are not authorized to access this page",

      errorTitle: "Error",
      phoneAppError: "Unable to open the phone app",
      emailAppError: "Unable to open the email app",

      time: {
        today: "Today",
        yesterday: "Yesterday",
        daysAgo: "{{n}} days ago",
        weeksAgo: "{{n}} weeks ago",
        monthsAgo: "{{n}} months ago",
      },
    },

    application: {
      submitFailed: "Failed to submit the request. Please try again.", // ← NEW

      errors: {
        missingJob: "Sector is not specified.", // ← NEW
        customJobTitleRequired: "Please enter the job title.", // ← NEW
        noPlan: "No plan available at the moment.", // ← NEW
        invalidPhone: "Invalid phone number.", // ← NEW
        required: "Please fill in all required fields.", // ← ناقص
      },
      selectedJobFallback: "Selected job",

      mode: {
        inside: "Job application from inside Kuwait.",
        outside: "Job application from outside Kuwait to work in Kuwait.",
        partTime: "Part-time job application from inside Kuwait.",
      },

      auth: {
        loginToContinue: "Log in to continue",
        loginHint:
          "You must log in to protect your data and track your ad status.",
        loginBtn: "Log in and continue",
      },

      header: {
        fillInfo:
          "Fill your details and attach documents to complete the request",
      },

      sections: {
        personal: "Personal information",
        experience: "Experience & bio",
        partTime: "Preferred part-time shift",
        attachments: "Attachments",
        duration: "Choose how long your ad is visible to companies",
      },

      fields: {
        customJobTitleLabel: "Enter the job title you want",
        customJobTitlePlaceholder:
          "Example: Aluminum technician, Tow truck driver, Private Quran tutor...",
        fullName: "Full name",
        fullNamePlaceholder: "Enter your full name",
        phone: "Phone number",
        phonePlaceholder: "Your number without country code",
        email: "Email",
        emailPlaceholder: "you@mail.com",
        age: "Age",
        agePlaceholder: "Age",
        nationality: "Nationality",
        nationalityPlaceholder: "Choose nationality",
        yearsExp: "Years of experience",
        yearsExpPlaceholder: "Years",
        bio: "Short bio (text)",
        bioPlaceholder: "Briefly describe yourself… (max 200 chars)",
        charsRemaining: "{{remaining}} of {{max}} characters remaining",
      },

      partTime: {
        hint: "Choose only one:",
        evening: "Evening part-time",
        morning: "Morning part-time",
        importantTitle: "Important notice",
        importantBody:
          "Both companies must approve a temporary work permit to avoid legal issues and remain compliant.",
      },

      attachments: {
        avatarLabel: "Profile photo (optional)",
        chooseAvatar: "Choose photo",
        changeAvatar: "Change photo",
        cvLabel: "CV (PDF / Word) (optional)",
        attachCV: "Attach CV",
        changeCV: "Change CV",
        certsLabel: "Certificates (optional)",
        addCerts: "Add certificates",
      },

      duration: {
        plan2w: "2 weeks",
        plan1m: "1 month (Premium)",
        hint: "Choose only one type:",
        regular: "Regular ad - 2 weeks / {{price}} {{currency}}",
        premium: "Premium ad - 1 month / {{price}} {{currency}}",
      },

      submit: {
        loading: "Loading...", // ← NEW
        selectPlan: "Select a plan", // ← NEW
        selectDuration: "Select an ad type to continue",
        confirmWithAmount: "Confirm request for {{amount}} {{currency}}",
        confirmFree: "Submit request for Free", // ← NEW
      },

      privacy:
        "Your data and attachments are handled securely and shown only to companies after your approval.",

      modals: {
        selectCountry: "Select country",
        countrySearch: "Search by country name or dial code…",
        selectNationality: "Select nationality",
        nationalitySearch: "Search nationality…",
      },
      plan: {
        loading: "Loading...",
        noPlans: "No plans available.",
        duration: {
          week: "1 week",
          twoWeeks: "2 weeks",
          month: "1 month",
          twoMonths: "2 months",
          threeMonths: "3 months",
          nDays: "{{n}} days",
        },
      },

      pending: {
        preparingPayment: "Preparing payment…",
        status: "Status:",
        hide: "Hide",
      },

      checking: {
        avatarCheck: "Checking profile photo…",
        certCheck: "Checking certificate…",
      },
      alerts: {
        companyNotAllowed:
          "This account (company) is not allowed to create an ad.", // ← NEW

        titleError: "Error",
        imageCheckFailed: "Image check failed. Please try again.",
        checkingImage: "Checking image…",
        checkingImageSub:
          "Content is being verified automatically before accepting the image.",

        titleNotice: "Notice",
        missingFields: "Please complete all required fields before confirming.",
        chooseAdType:
          "Select an ad type (regular or premium) before confirming.",
        missingFullName: "Full name is required.",
        missingPhone: "Phone number is required.",
        invalidEmail: "Invalid email address.",

        sessionExpired: "Your session expired. Please log in again.",
        submittedTitle: "Request submitted",
        submittedBody:
          "Your ad was saved successfully. You can track it from Profile and My Ads.",
        unexpected: "An unexpected error occurred while saving your ad.",

        imageRejectedTitle: "Image rejected",
        imageRejectedBody: "Please choose a proper official photo.",
      },
    },
  },
  // i18n/en.ts  (ADD ONLY)
  myAds: {
    applications: {
      headerTitle: "Available Ads",
      searchPlaceholder: "Search by profession...",
      emptyTitle: "No ads available",
      emptyHint: "Anyone who posts an ad in this section will appear here.",
    },
    common: {
      dash: "—",
      days: "days",
      day: "day",
      daysOfWeek: {
        sat: "Saturday",
        sun: "Sunday",
        mon: "Monday",
        tue: "Tuesday",
        wed: "Wednesday",
        thu: "Thursday",
        fri: "Friday",
      },
    },

    list: {
      headerTitle: "My Ads",
      headerSubtitle: "Manage your ads: view, edit, renew, delete",
      searchPlaceholder: "Search by ad title or profession...",
      filter: {
        all: "All",
        active: "Active",
        expired: "Expired",
      },
      emptyTitle: "No ads found",
      emptyHint: "When you create an ad, it will appear here.",
      card: {
        statusActive: "Active",
        statusExpired: "Expired",
        createdAt: "Created at",
        expiresAt: "Expires at",
        sector: "Sector",
        jobType: "Job type",
      },
      actions: {
        open: "Open",
        edit: "Edit",
        renew: "Renew",
        delete: "Delete",
      },
      alerts: {
        deleteTitle: "Delete Ad",
        deleteMsg: "Are you sure you want to delete this ad?",
        cancel: "Cancel",
        confirmDelete: "Delete",
      },
    },
    edit: {
      savedMsg: "Data updated successfully",

      basic: "Basic",

      headerSubtitle: "Update your info (no payment).",

      sections: {
        basic: "Basic Information",
      },
      headerTitle: "Edit Ad",
      actions: {
        save: "Save",
        cancel: "Cancel",
      },
      backToMyAds: "Back to My Ads",
      notFoundTitle: "Ad Not Found",
      notFoundMsg: "We couldn't open this ad.",
      notFoundOrNoPermission: "Not found or no permission.",
      placeholders: {
        adTitle: "Optional",
        bio: "Write a short bio...",
      },
    },

    filters: {
      all: "All",
      active: "Active",
      pending: "Pending",
      expired: "Expired",
    },

    details: {
      confirmDelete: "Delete",
      chooseRenewDuration: "Choose renewal duration:",
      headerTitle: "Ad Details",
      headerSubtitle: "Review, edit, and renew your ad duration here.",
      loading: "Loading ad details...",
      notSelected: "No ad selected.",
      notFoundTitle: "Ad Not Found",
      notFoundMsg:
        "It may have been deleted or cannot be found on your device.",

      adNumber: "Ad No: {{id}}",

      status: {
        active: "Active",
        expired: "Expired",
        pending: "Pending payment",
      },

      fields: {
        adTitleLabel: "Ad Title (Featured):",
        adTitlePlaceholder: "Write a catchy title for your ad",
        jobTitleLabel: "Job Title:",
        jobTitlePlaceholder: "Example: Accountant, Civil Engineer, Nurse...",
        sectorLabel: "Sector:",
        jobTypeLabel: "Job Type:",
        createdAtLabel: "Created At",
        expiresAtLabel: "Expires On",
        amountLabel: "Amount",
        appliedAtLabel: "Applied At",
        attachmentsLabel: "Attachments",
        planLabel: "Plan",
      },

      jobType: {
        inside: "Inside Kuwait",
        outside: "Outside Kuwait",
        extra: "Part-time inside Kuwait",
      },

      dates: {
        createdAt: "Created At",
        expiresAt: "Expires On",
      },

      stats: {
        views: "{{n}} views",
        applicants: "{{n}} applicants",
      },

      actions: {
        edit: "Edit Ad",
        save: "Save Changes",
        saving: "Saving...",
        renew: "Renew Ad",
        renewing: "Renewing...",
        continuePayment: "Continue payment",
        delete: "Delete Ad",
        backHome: "Back to Home",
        view: "View",
      },

      modal: {
        title: "Choose Ad Duration",
        subtitle: "Select one option to extend your ad visibility:",
        cancel: "Cancel",
        plan: {
          normalTitle: "Regular Ad - 2 weeks / {{price}} {{currency}}",
          normalDesc: "Standard visibility in search results for 2 weeks.",
          premiumTitle: "Premium Ad - 2 weeks / {{price}} {{currency}}",
          premiumDesc: "Boosted visibility for 2 weeks (currently a demo).",
        },
      },

      alerts: {

        warningTitle: "Notice",
        fillRequired: "Please fill in the ad title and job title.",
        savedTitle: "Saved",
        savedMsg: "Your ad changes have been saved successfully.",
        errorTitle: "Error",
        saveError: "An error occurred while saving. Please try again.",
        renewedTitle: "Renewed",
        renewedMsg:
          "The ad has been renewed for {{days}} days.\nSelected plan:\n{{planLabel}}\n(Amount {{amount}} {{currency}} is a demo now—no real payment).",
        renewError: "An error occurred while renewing. Please try again.",
        deleteTitle: "Delete Ad",
        deleteMsg: "Are you sure you want to delete this ad?",
        cancel: "Cancel",
        deleteBtn: "Delete",
        deletedMsg: "Ad deleted successfully.",
        deleteNoPermission: "Delete failed. Not found or no permission.",
        updateNoPermission: "You don't have permission to edit/renew this ad.",
        titleNotice: "Notice",
        chooseRenewDuration: "Choose renewal duration:",
      },
    },
    pending: {
      hint: "Payment pending. Complete payment to publish this ad.",
    },
  },

  countries: {
    KW: "Kuwait",
    SA: "Saudi Arabia",
    AE: "United Arab Emirates",
    QA: "Qatar",
    BH: "Bahrain",
    OM: "Oman",
    EG: "Egypt",
    JO: "Jordan",
    LB: "Lebanon",
    SY: "Syria",
    IQ: "Iraq",
    YE: "Yemen",
    TN: "Tunisia",
    DZ: "Algeria",
    MA: "Morocco",
    TR: "Turkey",
    IR: "Iran",
    PK: "Pakistan",
    IN: "India",
    BD: "Bangladesh",
    NP: "Nepal",
    LK: "Sri Lanka",
    PH: "Philippines",
    ET: "Ethiopia",
    KE: "Kenya",
    NG: "Nigeria",
    GH: "Ghana",
    FR: "France",
    DE: "Germany",
    IT: "Italy",
    ES: "Spain",
    GB: "United Kingdom",
    US: "United States",
    CA: "Canada",
    AU: "Australia",
    NZ: "New Zealand",
  },

  jobSeekerSectorsSelect: {
    headerTitle: "Select a sector",
    availableSectors: "Available sectors",

    subtitle: {
      companyFallback: "Choose a sector to view professions or applicants",
      inside: "Choose a sector for jobs inside Kuwait",
      outside: "Choose a sector for hiring from outside Kuwait",
      partTime: "Choose a sector for part-time / extra jobs in Kuwait",
      default: "Choose a sector to browse available jobs",
    },
  },
  notFound: {
    headerTitle: "Not Found",
    title: "Page not found",
    backHome: "Back to Home",
  },

  editProfile: {
    headerTitle: "Edit Profile",
    redirectLoading: "Redirecting to the login page...",

    card: {
      title: "Account Details",
      hint: "You can edit your name, phone number, and username at any time.",
    },

    fields: {
      fullNameLabel: "Full name",
      fullNamePlaceholder: "Enter your full name",

      usernameLabel: "Username (optional)",
      usernamePlaceholder: "e.g., vendar_kuwait",

      phoneLabel: "Phone number",
      phonePlaceholder: "Enter your phone number",
      cantEditPhone: "Phone number can't be edited",

      emailLabel: "Email",
      emailPlaceholder: "Enter your email",
      emailReadOnlyLabel: "Email (read-only)",
      cantEditEmail: "Email can't be edited",

      firstNameLabel: "First Name",
      firstNamePlaceholder: "First Name",
      lastNameLabel: "Last Name",
      lastNamePlaceholder: "Last Name",
      jobTitleLabel: "Job Title",
      jobTitlePlaceholder: "Job Title",
      cityCountryLabel: "City / Country",
      cityCountryPlaceholder: "City / Country",
      bioLabel: "About You",
      bioPlaceholder: "Tell us about yourself...",
      experienceLabel: "Years of Experience",
      experiencePlaceholder: "Years of Experience",
      skillsLabel: "Skills",
      skillsPlaceholder: "Skills (comma separated)",
      linkedinLabel: "LinkedIn",
      linkedinPlaceholder: "LinkedIn URL",
      githubLabel: "GitHub",
      githubPlaceholder: "GitHub URL",
    },

    actions: {
      save: "Save changes",
    },

    notes: {
      phoneReadOnly:
        "Your phone number is tied to verification/policies and can't be changed here.",
      emailReadOnly:
        "Email is linked to your login account (Auth) and can't be edited from the profile page.",
      policy:
        "Note: Some fields are read-only based on app policy to avoid conflicts (Auth vs Profile).",
    },

    alerts: {
      enterFullName: "Please enter your full name.",
      phoneInvalid: "Please enter a valid phone number.",
      emailInvalid: "Please enter a valid email address.",

      savedTitle: "Saved",
      savedMsg: "Your profile has been updated successfully.",
      saveError: "An error occurred while saving changes. Please try again.",

      emailAuthUpdateFailed:
        "Couldn't update email in authentication. Please try again.",
      emailNeedsVerification:
        "Email change requested. You may need to verify your new email.",
    },
  },
  commoon: {
    actions: {
      ok: "OK",
      back: "Back",
    },
    alert: {
      warningTitle: "Warning",
      errorTitle: "Error",
    },
  },
  home: {
    appTitle: "Direct Jobs App",
    appSubtitle: "Hiring Platform",
    loginBtn: "Login",
    guest: "Guest",
    chooseAccountType: "Choose account type",
    jobSeeker_partTime_d: "With a temporary work permit",
    companies: "Companies & Business Owners",
    companies_desc: "Browse available professions and applicants",
    leadingCompaniesBadge:
      "Visitors to leading companies on the Direct Jobs App {{n}}",

    jobSeeker_inside: "Apply for jobs inside {{country}}",
    jobSeeker_inside_desc: "Browse jobs and apply directly",

    jobSeeker_outside: "Jobs in {{country}} (Outside {{country}} Applicants)",
    jobSeeker_outside_desc: "Apply from abroad for jobs in {{country}}",
    TEST: "sentence - hire candidates directly",
    jobSeeker_partTime: "Part-time jobs in {{country}}",
    jobSeeker_partTime_desc: "Morning / Evening shifts",
  },
  profile: {
    location: {
      default: "Capital, Kuwait",
    },
    header: { title: "My Account" },

    stats: {
      applications: "Applications",
      interviews: "Interviews",
      saved: "Saved",
    },

    menu: {
      editProfile: "Edit Profile",
      cvBuilder: "CV Builder",
      savedJobs: "Saved Jobs",
      myRequests: "My Requests",
      support: "Technical Support",
      myAds: "My Ads",
      myServices: "My Services",
      myCommercialAds: "My Commercial Ads",
      notifications: "Notifications",
      settings: "Settings",
    },

    progress: {
      completed: "Completed",
      addAvatar: "Add a profile photo to improve your profile",
      addPhone: "Add a phone number to improve your profile",
      addResume: "Create a resume ad to improve your profile",
      complete: "Your profile is complete and excellent!",
    },

    loading: { redirect: "Redirecting to login..." },

    user: { fallbackName: "User" },

    badges: {
      company: "Company",
      jobseeker: "Job Seeker",
      secured: "Secured",
    },

    applications: {
      none: "No applications yet",

      title: "Submitted applications",
      viewMyAds: "View all my ads",
      empty: "You haven't applied to any job yet",
      browseJobs: "Browse jobs",
      appliedOn: "Applied on {{date}}",
    },

    payment: {
      success: "Payment successful",
      result: {
        titleSuccess: "✓ Payment Successful",
        titleCanceled: "Payment Canceled",
        titleFailed: "Payment Failed",
        bodySuccess:
          "Payment completed successfully. Your ad will be activated shortly.",
        bodyCanceled: "Payment was canceled. You can try again.",
        bodyFailed:
          "Payment failed. Please try again or use a different payment method.",
        retry: "Try Again",
        backHome: "Back to Home",
      },
    },

    accountInfo: {
      title: "Account info",
      emailLabel: "Email",
      typeLabel: "Account type",
    },

    links: { terms: "View terms & rules", privacy: "Privacy Policy" },

    actions: {
      editProfile: "Edit profile",
      logout: "Log out",
    },

    logout: {
      title: "Log out",
      message: "Are you sure you want to log out?",
      cancel: "Cancel",
      confirm: "Log out",
    },

    directFallbackSector: "Direct application",
    directFallbackTitle: "Direct job application",
  },

  "search": {
    "title": "Search",
    "inputPlaceholder": "Search jobs, professions, sectors...",
    "warningTitle": "Warning",
    "totalResults": "Total results",
    "hints": {
      "startTyping": "Start typing to search...",
      "minChars": "Type at least 2 characters",
      "invalidQuery": "Use letters and numbers only",
      "noResults": "No matching results found",
    },
    "sections": {
      "sectors": "Filter by sector",
      "sectorsResults": "Sectors",
      "professionsResults": "Professions",
      "jobsResults": "Jobs",
    },
    "actions": {
      "reset": "Reset",
    },
    "types": {
      "sector": "Sector",
      "profession": "Profession",
      "job": "Job",
    },
    "job": {
      "fallbackTitle": "Job",
    },
    "mode": {
      "company": "Employers",
      "jobSeeker": "Job seeker",
    },
  },

  view: {
    t1: "View job seeker ads within {{country}}",
    t2: "View job seeker ads within {{country}} by sector and profession",
    t3: "View job seeker ads from abroad",
    t4: "For employment within {{country}}",
    t5: "View part-time job ads within {{country}}",
    t6: "View part-time/part-time job ads within {{country}}",
  },
  applications: {
    status: {
      pending: "Pending",
      reviewed: "Reviewed",
      accepted: "Accepted",
      rejected: "Rejected",
    },
  },
  terms: {
    header: { title: "Terms, Conditions & Privacy Policy" },

    section1: {
      mainTitle: "Direct Jobs App Terms & Conditions",
      title: "Terms & Conditions",

      p1: {
        title: "1. Definitions",
        appLabel: "App:",
        appText: "Direct Jobs and all its digital services.",
        userLabel: "User:",
        userText:
          "Anyone who creates an account and uses the app to post a profession request ad.",
        companyLabel: "Company:",
        companyText: "Any entity using the app to search for professionals.",
        adLabel: "Ad:",
        adText: "A paid ad posted by the user to request a profession.",
        packagesLabel: "Standard / Featured Ad:",
        packagesText: "Paid packages with different visibility and features.",
        professionsLabel: "Professions:",
        professionsText:
          "Professional categories requested by users. The app is not a job board; it only posts profession requests.",
      },

      p2: {
        title: "2. Nature of the Service",
        text:
          "Direct Jobs provides a platform for profession requests only:\n" +
          "• Post a paid ad describing the profession you are looking for.\n" +
          "• Choose the correct category inside the app.\n" +
          "• Choose work type (full-time or part-time).\n" +
          "• Post standard or featured ads with different fees.\n" +
          "• Apply to available opportunities inside or outside Kuwait.\n\n" +
          "The app is not an employer and does not guarantee employment. It only connects users and companies.",
      },

      p3: {
        title: "3. Part-Time Work in Kuwait",
        text: "For part-time work inside Kuwait, the user must:\n" +
          "• Obtain approval from the current employer.\n" +
          "• Obtain approval from the other company.\n" +
          "• Obtain approval from the Ministry of Social Affairs & Labor according to applicable laws.\n\n" +
          "The user bears full legal responsibility for any violation.",
      },

      p4: {
        title: "4. Ad Publishing Rules",
        text: "The user must follow:\n" +
          "• All ads are paid; there are no free ads.\n" +
          "• Provide accurate profession information.\n" +
          "• No illegal or inappropriate content.\n" +
          "• No banned, fake, or misleading professions.\n" +
          "• The app may remove violating ads without refund.",
      },

      p5: {
        title: "5. Requests Inside/Outside Kuwait",
        text: "Users can:\n" +
          "• Submit a profession request inside Kuwait.\n" +
          "• Submit a profession request outside Kuwait.\n" +
          "• Apply to available requests if present.\n\n" +
          "Users are responsible for checking foreign country laws.",
      },

      p6: {
        title: "6. App Responsibilities",
        text: "• The app is not responsible for user-provided information.\n" +
          "• The app is not responsible for agreements outside the app.\n" +
          "• The app does not guarantee acceptance.\n" +
          "• The app is not liable for misuse of the service.",
      },

      p7: {
        title: "7. Fees",
        text: "• All ads are paid and non-refundable.\n" +
          "• Standard/featured prices vary by packages.\n" +
          "• The app may change prices at any time without prior notice.",
      },

      p8: {
        title: "8. Privacy",
        text: "• We protect user data.\n" +
          "• Data is not shared with third parties except as required by law.",
      },

      p9: {
        title: "9. Suspension or Deletion",
        text: "The app administration may:\n" +
          "• Remove violating ads.\n" +
          "• Suspend or delete violating accounts.\n\n" +
          "Users may delete their account at any time.",
      },
    },

    section2: {
      mainTitle: "Privacy Policy – Direct Jobs",
      title: "Privacy Policy",

      p1: {
        title: "1. Information We Collect",
        text: "We collect:\n" +
          "• Name, phone number, email.\n" +
          "• Profession details entered in your ad.\n" +
          "• Payment data for paid ads (without storing card details).\n" +
          "• Usage analytics to improve the app.",
      },

      p2: {
        title: "2. How We Use Information",
        text: "We use your data to:\n" +
          "• Create your account.\n" +
          "• Publish your profession request ad.\n" +
          "• Provide support.\n" +
          "• Improve the app experience.\n" +
          "• Send important notifications or updates.",
      },

      p3: {
        title: "3. Data Protection",
        text: "• We use security protocols and encryption.\n" +
          "• We do not store bank card details inside the app.",
      },

      p4: {
        title: "4. User Rights",
        text: "Users may:\n" +
          "• Request edits or deletion of their information.\n" +
          "• Permanently delete their account.\n" +
          "• Stop their ads.",
      },

      p5: {
        title: "5. Cookies",
        text: "We use cookies to improve performance and analyze usage.",
      },

      p6: {
        title: "6. Policy Updates",
        text:
          "This policy may be updated without prior notice. The latest version will be available in the app. Continued use means you accept updates.",
      },
    },

    section3: {
      mainTitle: "📞 Support, Contact & Complaints",
      intro:
        "For technical support, questions, or complaints, you can contact us via:",
      emailLabel: "Email:",
      email: "support@directcomjobs.com",
      phoneLabel: "Phone:",
      phone: "+965 55587990",
      whatsappLabel: "WhatsApp:",
      whatsapp: "+965 55587660",
      formLabel: "In-app contact form:",
      formText: "“Contact Us” section",
      outro: "Our support team works 24/7 to provide the best service.",
    },
  },
  payment: {
    result: {
      titleSuccess: "✓ Payment Successful",
      titleCanceled: "Payment Canceled",
      titleFailed: "Payment Failed",
      bodySuccess:
        "Payment completed successfully. Your ad will be activated shortly.",
      bodyCanceled: "Payment was canceled. You can try again.",
      bodyFailed:
        "Payment failed. Please try again or use a different payment method.",
      retry: "Try Again",
      backHome: "Back to Home",
    },
    header: {
      title: "Application Fee Payment",
    },
    mobile: {
      loading: "Loading payment page...",
    },
    web: {
      infoTitle: "Payment Information",
      infoText:
        "Please complete your payment via the secure MyFatoorah gateway",
      openNewWindow: "The payment page will open in a new window",
      payLink: "Click here to pay via MyFatoorah",
    },
    amount: {
      label: "Amount due:",
      value: "1.5 USD",
    },
  },
  auth: {
    errors: {
      register_failed: "Registration failed",
      account_exists:
        "An account with this email already exists. Please log in instead.",
      login_failed: "Login failed",
      invalid_credentials: "Invalid email or password",
      account_not_found: "Account data not found. Please register again.",
      two_factor_disabled: "Two-factor verification is disabled",
      rate_limited:
        "Too many attempts. Please wait 15 minutes before trying again.",
      email_unconfirmed:
        "Your email is not verified yet. Please enter the verification code sent to your email.",
      verify_failed:
        "Verification failed. Please check the code and try again.",
    },
    rateLimit: {
      title: "Too Many Attempts",
      msg:
        "You have exceeded the maximum number of attempts. Please wait 15 minutes before trying again.",
      deleteAccountMsg:
        "Too many deletion attempts. Please wait 15 minutes and try again.",
    },
  },
  verify: {
    title: "Verify Your Email",
    subtitle: "We sent an 8-digit code to",
    subtitleHint:
      "Check your inbox (and spam folder) for an 8-digit code — NOT a link.",
    cardTitle: "Enter the 8-digit code",
    otpPlaceholder: "000000",
    verifyBtn: "Verify Code",
    resendBtn: "Resend Code",
    resendCooldown: "Resend in {{seconds}}s",
    spamHint: "💡 Can't find the code? Check your spam or junk folder.",
    alreadyVerified: "Already confirmed via link? Sign In",
    backToLogin: "Back to Login",
    alertInvalidOtp: "Invalid verification code. Please check and try again.",
    alertSuccessTitle: "Verified!",
    alertSuccessMsg: "Email verified successfully! You are now logged in.",
    alertSuccessGo: "Continue",
    alertErrorTitle: "Verification Failed",
    alertResendSuccess: "A new verification code has been sent to your email.",
    alertResendError: "Failed to send code. Please try again.",
  },
  jobss: {
    errors: {
      login_required: "You must be logged in",
      already_applied: "You already applied for this job",
      apply_failed: "Failed to apply for the job",
    },
  },
  companiesSectorPick: {
    v2: {
      headerTitle: "Select Sector (Companies)",
      availableSectors: "Available Sectors",
      subtitle: {
        all: "Choose a sector to view all applicants",
        extra: "Choose a sector to view applicants for extra/part-time jobs",
        outside:
          "Choose a sector to view applicants from outside {{country}} to work in {{country}}",
        inside: "Choose a sector to view applicants inside {{country}}",
      },
      sector: {
        construction: "Construction Sector",
        delivery: "Delivery & Drivers Sector",
        medical: "Medical Services Sector",
        food: "Restaurants & Hotels Sector",
        education: "Education Sector",
        engineering: "Engineering Sector",
        accounting: "Accounting Sector",
        legal: "Legal Sector",
        beauty: "Beauty & Salon Sector",
        technicians: "Auto & Bike Technicians Sector",
        social_media: "Social Media & Digital Marketing Sector",
        other: "Other Sectors",
      },
    },
  },

  logout: {
    title: "Log out",
    card: {
      title: "Do you want to log out?",
      subtitle:
        "Your current session will end and you will return to the login screen.",
      button: "Log out",
      cancel: "Cancel",
    },
    confirm: {
      title: "Confirm Log Out",
      message: "Are you sure you want to log out?",
      cancel: "Cancel",
      ok: "Log out",
    },
  },
};

const sectorBrowse = {
  common: {
    invalidSector: "Invalid sector",
    unknownSector: "Unknown sector",
    otherProfession: "Other profession",
  },

  header: {
    subtitle: "Choose the right profession to view jobs / apply",
  },

  search: {
    placeholder: "Search for a profession…",
  },

  sectors: {
    construction: {
      title: "Construction Sector",
      groups: {
        concrete_structure: "Concrete & Structure",
        rebar_steel: "Rebar & Steel Works",
        masonry_plaster: "Masonry & Plastering",
        interior_finishing: "Interior Finishing",
        mep_plumbing_electrical_ac: "Plumbing, Electrical & AC",
        facades_aluminum_glass: "Facades, Aluminum & Glass",
        safety_site_management: "Safety & Site Management",
        warehouses_site_support: "Warehouses & Site Support",
      },
      professions: {
        concrete_pourer: "Concrete Pouring Worker",
        formwork_carpenter_columns_slabs: "Formwork Carpenter (Columns/Slabs)",
        concrete_structure_carpenter: "Concrete Structure Carpenter",
        concrete_formwork_worker: "Concrete Formwork Worker",
        concrete_foreman: "Concrete Foreman",
        foundations_worker: "Foundations Worker",
        foundation_excavator_operator: "Foundation Excavator Operator",

        rebar_foundations: "Rebar Fixer (Foundations)",
        rebar_columns_slabs: "Rebar Fixer (Columns/Slabs)",
        steel_foreman: "Steel Foreman",
        rebar_tying_worker: "Rebar Tying Worker",

        block_mason: "Block Mason",
        insulated_brick_mason: "Insulated Brick Mason",
        interior_plasterer: "Interior Plasterer",
        exterior_plasterer: "Exterior Plasterer",
        facade_stone_installer: "Facade Stone Installer",
        plasterer_qassar: "Plasterer",

        interior_painter: "Interior Painter",
        exterior_painter: "Exterior Painter",
        wallpaper_technician: "Wallpaper Technician",
        gypsum_board_technician: "Gypsum Board Technician",
        gypsum_decor_technician: "Gypsum Decor Technician",
        doors_finish_carpenter: "Doors Finishing Carpenter",
        cabinets_carpenter: "Kitchen/Room Cabinets Carpenter",
        tiles_floor_technician: "Floor Tiles Technician",
        tiles_bathroom_technician: "Bathroom Tiles Technician",
        marble_granite_technician: "Marble & Granite Technician",

        plumber_rough_in: "Rough-in Plumber",
        plumber_final_install: "Final Installation Plumber",
        building_electrician_rough_in: "Building Electrician (Rough-in)",
        switchboard_electrician: "Switchboard Electrician",
        fire_alarm_technician: "Fire Alarm Technician",
        central_ac_technician: "Central AC Technician",
        split_ac_technician: "Split AC Technician",
        elevator_installer: "Elevator Installer",
        elevator_maintenance: "Elevator Maintenance Technician",

        aluminum_windows_doors: "Aluminum Windows & Doors Technician",
        sliding_glass_doors: "Sliding Glass Doors Technician",
        glass_facade_technician: "Glass Facade Technician",
        cladding_facade_technician: "Cladding Facade Technician",
        stainless_handrail_technician: "Stainless Handrail Technician",

        osh_safety_officer: "Occupational Safety Officer",
        site_cleanliness_supervisor: "Site Cleanliness Supervisor",
        construction_site_guard: "Construction Site Guard",
        debris_removal_supervisor: "Debris Removal Supervisor",

        construction_material_storekeeper: "Construction Materials Storekeeper",
        site_material_receiver: "Site Material Receiver",
        custody_controller: "Custody Controller",
        site_clerk: "Site Clerk",
        assistant_site_supervisor: "Assistant Site Supervisor",
      },
    },

    medical: {
      title: "Medical Services Sector",
      groups: {
        doctors: "Doctors",
        nursing: "Nursing",
        labs_imaging: "Labs & Imaging",
        pharmacy: "Pharmacy",
        rehab_support: "Rehabilitation & Support",
        medical_admin: "Medical Administration",
      },
      professions: {
        internal_medicine_doctor: "Internal Medicine Doctor",
        pediatric_doctor: "Pediatric Doctor",
        obgyn_doctor: "OB/GYN Doctor",
        dentist: "Dentist",
        dermatologist: "Dermatologist",
        emergency_doctor: "Emergency Doctor",
        icu_doctor: "ICU Doctor",
        anesthesiologist: "Anesthesiologist",
        radiologist: "Radiologist",

        general_nurse: "General Nurse",
        icu_nurse: "ICU Nurse",
        er_nurse: "ER Nurse",
        or_nurse: "OR Nurse",
        pediatric_nurse: "Pediatric Nurse",
        nursing_assistant: "Nursing Assistant",

        lab_technician: "Lab Technician",
        blood_bank_specialist: "Blood Bank Specialist",
        radiology_technician: "Radiology Technician",
        mri_technician: "MRI Technician",
        ultrasound_technician: "Ultrasound Technician",
        medical_sterilization_technician: "Medical Sterilization Technician",

        pharmacist: "Pharmacist",
        pharmacy_assistant: "Pharmacy Assistant",
        pharmacy_warehouse_technician: "Pharmacy Warehouse Technician",

        physiotherapist: "Physiotherapist",
        physiotherapy_assistant: "Physiotherapy Assistant",
        clinical_dietitian: "Clinical Dietitian",
        speech_therapist: "Speech Therapist",
        audiologist: "Audiologist",

        clinic_receptionist: "Clinic Receptionist",
        appointment_coordinator: "Appointment Coordinator",
        medical_records_clerk: "Medical Records Clerk",
        medical_secretary: "Medical Secretary",
        medical_center_manager: "Medical Center Manager",
      },
    },

    delivery: {
      title: "Delivery & Drivers Sector",
      groups: {
        drivers_delivery: "Drivers & Delivery",
        fleet_ops: "Fleet & Operations",
        warehouse_sorting: "Warehouse & Sorting",
        heavy_transport: "Heavy Transport",
      },
      professions: {
        delivery_driver_bike: "Delivery Driver (Bike)",
        delivery_driver_car: "Delivery Driver (Car)",
        courier_van_driver: "Courier Van Driver",
        staff_bus_driver: "Staff Bus Driver",
        school_bus_driver: "School Bus Driver",
        private_driver: "Private Driver",

        dispatcher: "Dispatcher",
        fleet_supervisor: "Fleet Supervisor",
        vehicle_tracking_officer: "Vehicle Tracking Officer",
        delivery_data_entry: "Delivery Data Entry",
        delivery_customer_service: "Delivery Customer Service",

        parcel_sorter: "Parcel Sorter",
        loader_unloader: "Loader/Unloader",
        shipping_storekeeper: "Shipping Storekeeper",
        forklift_operator: "Forklift Operator",
        returns_officer: "Returns Officer",

        tower_crane_operator: "Tower Crane Operator",
        mobile_crane_operator: "Mobile Crane Operator",
        water_tanker_driver: "Water Tanker Driver",
        concrete_mixer_driver: "Concrete Mixer Driver",
        truck_dump_driver: "Truck/Dump Driver",
      },
    },

    food: {
      title: "Restaurants & Hotels Sector",
      groups: {
        kitchen_prep: "Kitchen & Prep",
        coffee_drinks: "Coffee & Drinks",
        dining_service: "Dining & Guest Service",
        hotel_frontdesk: "Hotel Front Desk",
        housekeeping_cleaning: "Housekeeping & Cleaning",
        management_ops: "Management & Operations",
      },
      professions: {
        head_chef: "Head Chef",
        sous_chef: "Sous Chef",
        pastry_chef: "Pastry Chef",
        dessert_chef: "Dessert Chef",
        grill_chef: "Grill Chef",
        assistant_chef: "Assistant Chef",
        prep_worker: "Prep Worker",

        barista: "Barista",
        juice_maker: "Juice Maker",
        drinks_preparer: "Cold/Hot Drinks Preparer",

        waiter: "Waiter",
        floor_captain: "Floor Captain",
        floor_supervisor: "Floor Supervisor",
        hostess: "Host/Hostess",
        hotel_room_service: "Hotel Room Service Staff",

        hotel_receptionist: "Hotel Receptionist",
        reservations_agent: "Reservations Agent",
        concierge: "Concierge",
        bellboy: "Bellboy",

        hotel_room_cleaner: "Hotel Room Cleaner",
        housekeeping_supervisor: "Housekeeping Supervisor",
        dishwasher: "Dishwasher",
        kitchen_cleaner: "Kitchen Cleaner",

        restaurant_manager: "Restaurant Manager",
        assistant_restaurant_manager: "Assistant Restaurant Manager",
        branch_manager: "Branch Manager",
        restaurant_accountant: "Restaurant Accountant",
        social_media_officer_restaurant:
          "Restaurant/Hotel Social Media Officer",
      },
    },

    education: {
      title: "Education Sector",
      groups: {
        teaching: "Teaching",
        student_support: "Student Support",
        school_admin: "School Administration",
      },
      professions: {
        kindergarten_teacher: "Kindergarten Teacher",
        primary_teacher: "Primary Teacher",
        arabic_teacher: "Arabic Teacher",
        english_teacher: "English Teacher",
        math_teacher: "Math Teacher",
        science_teacher: "Science Teacher",
        computer_teacher: "Computer Teacher",
        private_tutor: "Private Tutor",

        student_counselor: "Student Counselor",
        school_psychologist: "School Psychologist",
        special_education_specialist: "Special Education Specialist",
        librarian: "Librarian",
        activities_supervisor: "Activities Supervisor",

        school_principal: "School Principal",
        vice_principal: "Vice Principal",
        school_secretary: "School Secretary",
        admissions_officer: "Admissions Officer",
        school_accountant: "School Accountant",
      },
    },

    beauty: {
      title: "Beauty & Salons Sector",
      groups: {
        women_beauty: "Women Salon Institute",
        men_salon: "Men Salon Institute",
        reception_ops: "Reception & Operations",
      },
      professions: {
        womens_hairdresser: "Women Hairdresser",
        hairstylist: "Hairstylist",
        makeup_artist: "Makeup Artist",
        nail_technician: "Nail Technician",
        brow_lash_specialist: "Brows & Lashes Specialist",
        henna_artist: "Henna Artist",
        skincare_specialist: "Skincare Specialist",

        barber: "Barber",
        beard_stylist: "Beard Stylist",
        kids_barber: "Kids Barber",

        salon_receptionist: "Salon Receptionist",
        salon_cashier: "Salon Cashier",
        social_media_officer_salon: "Salon Social Media Officer",
        salon_cleaner: "Salon Cleaner",
      },
    },

    accounting: {
      title: "Accounting Sector",
      groups: {
        general_accounting: "General Accounting",
        audit_compliance: "Audit & Compliance",
        finance_analysis: "Finance & Analysis",
      },
      professions: {
        general_accountant: "General Accountant",
        assistant_accountant: "Assistant Accountant",
        payroll_accountant: "Payroll Accountant",
        cost_accountant: "Cost Accountant",
        inventory_accountant: "Inventory Accountant",
        sales_accountant: "Sales Accountant",
        procurement_accountant: "Procurement Accountant",

        internal_auditor: "Internal Auditor",
        external_auditor: "External Auditor",
        compliance_officer: "Compliance Officer",

        financial_analyst: "Financial Analyst",
        finance_manager: "Finance Manager",
        chief_accountant: "Chief Accountant",
      },
    },

    legal: {
      title: "Legal Sector",
      groups: {
        law: "Law Practice",
        legal_support: "Legal Support",
        government_relations: "Government Relations",
      },
      professions: {
        civil_lawyer: "Civil Lawyer",
        commercial_lawyer: "Commercial Lawyer",
        labor_lawyer: "Labor Lawyer",
        corporate_lawyer: "Corporate Lawyer",
        legal_consultant: "Legal Consultant",

        legal_assistant: "Legal Assistant",
        law_office_secretary: "Law Office Secretary",
        court_runner: "Court Runner",
        case_archive_clerk: "Case Archive Clerk",

        government_liaison: "Government Liaison",
        licensing_officer: "Licensing Officer",
        residency_permit_runner: "Residency/Permit Runner",
      },
    },

    engineering: {
      title: "Engineering Sector",
      groups: {
        civil_engineering: "Civil Engineering",
        architecture: "Architecture",
        mep: "Mechanical / Electrical / HVAC",
        software_networks: "Software & Networks",
        engineering_management: "Engineering Management",
      },
      professions: {
        civil_structural_engineer: "Civil Structural Engineer",
        civil_infrastructure_engineer: "Civil Infrastructure Engineer",
        qa_engineer_projects: "QA Engineer (Projects)",
        land_surveyor: "Land Surveyor",
        quantity_surveyor: "Quantity Surveyor",

        architect: "Architect",
        interior_designer: "Interior Designer",
        facade_engineer: "Facade Engineer",
        decor_engineer: "Decor Engineer",

        hvac_mechanical_engineer: "HVAC Mechanical Engineer",
        plumbing_engineer: "Plumbing Engineer",
        electrical_building_engineer: "Electrical Building Engineer",
        fire_engineer: "Fire Engineer",
        elevator_engineer: "Elevator Engineer",

        software_engineer: "Software Engineer",
        network_engineer: "Network Engineer",
        systems_engineer: "Systems Engineer",
        information_security_engineer: "Information Security Engineer",
        data_engineer: "Data Engineer",
        devops_engineer: "DevOps Engineer",

        engineering_project_manager: "Engineering Project Manager",
        engineering_documents_coordinator: "Engineering Documents Coordinator",
      },
    },

    technicians: {
      title: "Car & Bike Technicians Sector",
      groups: {
        auto_technicians: "Car Technicians",
        bike_technicians: "Motorbike & E-Bike Technicians",
        electromechanical: "Electro-Mechanical Technicians",
      },
      professions: {
        auto_mechanic: "Auto Mechanic",
        auto_electrician: "Auto Electrician",
        car_diagnostics_technician: "Car Diagnostics Technician",
        engine_gearbox_technician: "Engine & Gearbox Technician",
        car_ac_technician: "Car AC Technician",
        tire_puncture_technician: "Tires & Puncture Technician",

        motorcycle_mechanic: "Motorcycle Mechanic",
        e_scooter_technician: "E-Scooter Technician",
        bike_tire_technician: "Bike Tires Technician",

        light_industrial_electrician: "Light Industrial Electrician",
        light_equipment_mechanic: "Light Equipment Mechanic",
        heavy_equipment_mechanic: "Heavy Equipment Mechanic",
      },
    },

    social_media: {
      title: "Social Media & Digital Marketing Sector",
      groups: {
        accounts_content: "Accounts & Content",
        design_graphics: "Design & Graphics",
        paid_ads_analytics: "Paid Ads & Analytics",
        photo_video_production: "Photo & Video Production",
      },
      professions: {
        social_media_manager: "Social Media Manager",
        social_accounts_manager: "Social Accounts Manager",
        content_creator: "Content Creator",
        arabic_copywriter: "Arabic Copywriter",
        bilingual_copywriter: "Arabic/English Copywriter",
        community_responder: "Comments & Messages Responder",
        campaign_coordinator: "Social Media Campaign Coordinator",

        graphic_designer: "Graphic Designer",
        social_posts_designer: "Social Posts Designer",
        motion_graphics_designer: "Motion Graphics Designer",
        social_video_editor: "Social Media Video Editor",
        digital_ads_designer: "Digital Ads Designer",

        paid_ads_fb_ig_specialist: "Facebook/Instagram Ads Specialist",
        paid_ads_snap_tiktok_specialist: "Snapchat/TikTok Ads Specialist",
        digital_marketing_generalist: "Digital Marketing Specialist",
        ads_data_analyst: "Ads Data Analyst",
        campaign_optimization_specialist: "Campaign Optimization Specialist",

        product_photographer: "Product Photographer",
        social_videographer: "Social Media Videographer",
        events_photographer: "Events Photographer",
        short_content_director: "Short-Form Content Director",
        lighting_assistant: "Lighting/Filming Assistant",
      },
    },

    other: {
      title: "Other Sectors",
      groups: {
        retail: "Retail",
        office_admin: "Office & Administration",
        maintenance_services: "Maintenance & Services",
      },
      professions: {
        showroom_sales: "Showroom Sales",
        cashier: "Cashier",
        shelf_stocker: "Shelf Stocker",
        sales_representative: "Sales Representative",

        receptionist: "Receptionist",
        secretary: "Secretary",
        admin_assistant: "Administrative Assistant",
        hr_officer: "HR Officer",
        customer_service: "Customer Service",
        data_entry: "Data Entry",
        graphic_designer_office: "Graphic Designer",

        ac_technician: "AC Technician",
        building_electrician: "Building Electrician",
        plumber: "Plumber",
        maintenance_carpenter: "Maintenance Carpenter",
        building_cleaner: "Building Cleaner",
        security_guard: "Security Guard",
      },
    },
  },
};

// ثم داخل كائن en الأساسي:
(en as any).sectorBrowse = sectorBrowse;

(en as any).commercialAds = {
  title: "Commercial Ads",
  subtitle: "Browse or post commercial banners",
  browse: "Browse Ads",
  postAd: "Post Ad",
  myAds: "My Commercial Ads",
  allCategories: "All",
  searchPlaceholder: "Search ads...",
  noAds: "No ads found",
  loading: "Loading...",
  create: {
    title: "Post Commercial Ad",
    selectCategory: "Select Category",
    description: "Description (hidden, for search only)",
    descriptionHint: "Keywords to help users find your ad",
    externalUrl: "External Link (optional)",
    externalUrlHint: "Website, app link, or social media page",
    whatsappNumber: "WhatsApp Number",
    callNumber: "Direct Call Number",
    duration: "Duration",
    durationWeeks: "{{count}} week(s) — {{price}} KD",
    uploadBanner: "Upload Banner (3:4)",
    changeBanner: "Change Banner",
    continuePayment: "Continue to Payment",
    notice: "Notice",
    fillRequired: "Please complete all required fields",
    invalidImage: "Please upload a banner image",
    waRequired: "WhatsApp number is required",
    callRequired: "Direct call number is required",
    invalidNumber: "Phone number must contain digits only",
    numberTooShort:
      "The number seems too short for the selected country. Continue anyway?",
    jobVacancyRejectedTitle: "Unauthorized Job Vacancy Ad",
    jobVacancyRejectedMsg:
      "Job vacancy and hiring announcements are not permitted as commercial banners. To post a job, please use the Job Postings section.",
    error: "Error",
  },
  manage: {
    title: "My Commercial Ads",
    detail: "Ad Details",
    edit: "Edit",
    renew: "Renew",
    delete: "Delete",
    continuePayment: "Continue Payment",
    confirmDelete: "Delete Ad",
    confirmDeleteMsg: "Are you sure you want to delete this ad?",
    cancel: "Cancel",
    status: "Status",
    pending: "Pending",
    active: "Active",
    expired: "Expired",
    weeks: "{{count}} week(s)",
    price: "{{amount}} KD",
    noAds: "No commercial ads yet",
    editTitle: "Edit Commercial Ad",
    save: "Save Changes",
  },
  filters: {
    all: "All",
    active: "Active",
    pending: "Pending",
    expired: "Expired",
  },
};

(en as any).chat = {
  navLabel: "Chats",
  title: "Chats",
  emptyTitle: "No conversations yet",
  emptySubtitle:
    "Start chatting with job applicants from their ad details page.",
  newMessage: "New message",
  typeMessage: "Type a message...",
  send: "Send",
  today: "Today",
  yesterday: "Yesterday",
  attachment: "Attachment",
  attachmentPickImage: "Image / Video",
  attachmentPickDocument: "Document",
  attachmentPickCancel: "Cancel",
  attachmentTooLarge: "File is too large (max 10 MB).",
  attachmentError: "Could not attach the file. Try again.",
  uploading: "Sending...",
  messageFailed: "Message failed to send. Tap to retry.",
  roomCreating: "Starting chat...",
  roomError: "Could not start a chat. Please try again.",
  you: "You",
  openChat: "Chat",
  notificationTitle: "New message from {{name}}",
  searchPlaceholder: "Search conversations...",
  noResults: "No conversations match your search.",
  lastMessage: "Last message",
  loading: "Loading...",
  pleaseLogin: "Please log in to view your chats.",
  loginTitle: "Login Required",
  fallbackCompany: "Company",
  fallbackUser: "User",
  daysAgo_one: "{{count}} day ago",
  daysAgo_other: "{{count}} days ago",
  weeksAgo_one: "{{count}} week ago",
  weeksAgo_other: "{{count}} weeks ago",
  monthsAgo_one: "{{count}} month ago",
  monthsAgo_other: "{{count}} months ago",
  viewDetails: "View",
  notificationFallback: "New Notification",
  loginRequired: "Please log in to start a chat.",
  cannotStart: "Cannot start a chat right now.",
  noCompany:
    "Could not find your company profile. Please ensure you are logged in with a company account.",
};

module.exports = en;
