/**
 * Kiswahili strings.
 *
 * Typed against the English bundle, so adding a key to `en` without translating
 * it here is a compile error rather than a silent English fallback in front of
 * a Kiswahili-speaking user.
 *
 * Livestock vocabulary follows everyday coastal/Tana usage rather than textbook
 * forms: `mifugo` for livestock, `ofa` for a price offer, `kibali` for a permit.
 */

import type { TranslationSchema } from './en';

export const sw: TranslationSchema = {
  common: {
    continue: 'Endelea',
    back: 'Rudi',
    cancel: 'Ghairi',
    save: 'Hifadhi',
    done: 'Imekamilika',
    next: 'Ifuatayo',
    skip: 'Ruka',
    retry: 'Jaribu tena',
    tryAgain: 'Jaribu tena',
    search: 'Tafuta',
    filter: 'Chuja',
    clear: 'Futa',
    close: 'Funga',
    confirm: 'Thibitisha',
    delete: 'Futa',
    edit: 'Hariri',
    loading: 'Inapakia',
    offline: 'Hauko mtandaoni',
    offlineBody: 'Mabadiliko yako yatahifadhiwa na kutumwa ukirudi mtandaoni.',
    pendingSync: 'Inasubiri kutumwa',
    currency: 'KSh',
    notAvailable: 'Hakuna',
  },

  nav: {
    home: 'Nyumbani',
    livestock: 'Mifugo yangu',
    marketplace: 'Soko',
    scan: 'Skani',
    profile: 'Wasifu',
    myStock: 'Mifugo yangu',
    overview: 'Muhtasari',
    reviews: 'Ukaguzi',
    registry: 'Daftari',
  },

  onboarding: {
    slide1Title: 'Sajili kila mnyama',
    slide1Body: 'Mpe kila mnyama lebo ya QR na kumbukumbu ya kudumu iliyo yako.',
    slide2Title: 'Uza kwa uhakika',
    slide2Body: 'Uza kwa wanunuzi waliothibitishwa na ulipwe kwa M-Pesa, salama.',
    slide3Title: 'Fuatilia hadi mezani',
    slide3Body: 'Fuata mnyama kutoka bomani kwako hadi kwenye duka la nyama.',
    getStarted: 'Fungua akaunti',
    haveAccount: 'Tayari nina akaunti',
  },

  auth: {
    chooseRole: 'Utatumiaje Bura Livestock?',
    chooseRoleHint: 'Huwezi kubadilisha hili baadaye, hivyo chagua kwa makini.',
    farmerTitle: 'Mfugaji au mwenye mifugo',
    farmerBody:
      'Sajili mifugo yako, tunza kumbukumbu zao, na uuze kwa wanunuzi waliothibitishwa.',
    buyerTitle: 'Mfanyabiashara, mnunuzi au msindikaji',
    buyerBody:
      'Nunua mifugo iliyothibitishwa, na urekodi uchinjaji na usindikaji wa nyama.',
    notSure: 'Huna uhakika uchague lipi?',
    signUp: 'Fungua akaunti',
    logIn: 'Ingia',
    fullName: 'Jina kamili',
    phone: 'Nambari ya simu',
    email: 'Barua pepe',
    emailOptional: 'Barua pepe (si lazima)',
    password: 'Nenosiri',
    confirmPassword: 'Thibitisha nenosiri',
    forgotPassword: 'Umesahau nenosiri?',
    acceptTerms: 'Nakubali masharti ya matumizi na taarifa ya faragha',
    otpTitle: 'Weka msimbo tuliokutumia',
    otpBody: 'Tumekutumia msimbo wa tarakimu 6 kwenda {{target}}.',
    otpResend: 'Tuma msimbo tena',
    otpResendIn: 'Unaweza kuomba msimbo mpya baada ya sekunde {{seconds}}',
    passwordHintWeak: 'Ni rahisi sana kukisiwa',
    passwordHintFair: 'Linaweza kuwa imara zaidi',
    passwordHintGood: 'Nenosiri zuri',
    passwordHintStrong: 'Nenosiri imara',
    passwordRules: 'Angalau herufi 8, zenye herufi kubwa na ndogo na tarakimu.',
  },

  status: {
    animal: {
      registered: 'Amesajiliwa',
      verified: 'Amethibitishwa',
      availableForSale: 'Anauzwa',
      offerPending: 'Ofa inasubiri',
      sold: 'Ameuzwa',
      inTransit: 'Safarini',
      received: 'Kiwandani',
      slaughtered: 'Amechinjwa',
      processed: 'Amesindikwa',
      flagged: 'Amewekewa alama',
      stolen: 'Ameripotiwa kuibiwa',
      deceased: 'Amekufa',
      archived: 'Imehifadhiwa',
    },
    verification: {
      unverified: 'Hajathibitishwa',
      pending: 'Inasubiri ukaguzi',
      verified: 'Amethibitishwa',
      rejected: 'Amekataliwa',
      expired: 'Muda umeisha',
    },
    listing: {
      draft: 'Rasimu',
      active: 'Imetangazwa',
      reserved: 'Imehifadhiwa',
      sold: 'Ameuzwa',
      withdrawn: 'Imeondolewa',
      expired: 'Muda umeisha',
    },
    offer: {
      pending: 'Inasubiri jibu',
      countered: 'Imejibiwa kwa bei nyingine',
      accepted: 'Imekubaliwa',
      rejected: 'Imekataliwa',
      withdrawn: 'Imeondolewa',
      expired: 'Muda umeisha',
      superseded: 'Imepitwa',
    },
    transaction: {
      offerMade: 'Ofa imetolewa',
      offerCountered: 'Imejibiwa',
      offerAccepted: 'Ofa imekubaliwa',
      paymentPending: 'Inasubiri malipo',
      paymentConfirmed: 'Malipo yamethibitishwa',
      ownershipTransferred: 'Umiliki umehamishwa',
      inTransit: 'Safarini',
      receivedByProcessor: 'Amepokelewa',
      completed: 'Imekamilika',
      offerRejected: 'Imekataliwa',
      offerExpired: 'Muda umeisha',
      cancelled: 'Imeghairiwa',
      disputed: 'Kuna mzozo',
      resolved: 'Mzozo umetatuliwa',
    },
    permit: {
      requested: 'Kimeombwa',
      approved: 'Kimeidhinishwa',
      conditional: 'Kimeidhinishwa kwa masharti',
      rejected: 'Kimekataliwa',
      inUse: 'Kinatumika',
      completed: 'Kimekamilika',
      expired: 'Muda umeisha',
      revoked: 'Kimefutwa',
    },
    processing: {
      received: 'Amepokelewa',
      anteMortemPassed: 'Amepita ukaguzi wa kabla',
      anteMortemRejected: 'Amefeli ukaguzi wa kabla',
      slaughtered: 'Amechinjwa',
      postMortemPassed: 'Amepita ukaguzi',
      postMortemCondemned: 'Nyama imekataliwa',
      processed: 'Amesindikwa',
      dispatched: 'Imesafirishwa',
    },
  },

  animal: {
    blocked: {
      notOwner: 'Wewe si mmiliki wa mnyama huyu.',
      notVerified: 'Mnyama huyu lazima athibitishwe kabla ya kutangazwa sokoni.',
      alreadyListed: 'Mnyama huyu tayari yuko sokoni.',
      offerInProgress: 'Tayari kuna ofa kwa mnyama huyu.',
      alreadySold: 'Mnyama huyu ameshauzwa.',
      flaggedOrStolen: 'Mnyama huyu amewekewa alama na hawezi kuuzwa.',
      deceased: 'Mnyama huyu ameandikwa kuwa amekufa.',
      alreadyProcessed: 'Mnyama huyu ameshasindikwa.',
      inTransit: 'Mnyama huyu yuko safarini kwa sasa.',
      archived: 'Kumbukumbu hii imehifadhiwa.',
      withdrawalPeriodActive:
        'Mnyama huyu bado yuko ndani ya kipindi cha kusubiri dawa na hawezi kuingia kwenye chakula bado.',
      noApprovedPermit: 'Kibali cha usafirishaji kilichoidhinishwa kinahitajika kwanza.',
    },
  },

  error: {
    UNKNOWN: {
      title: 'Kuna hitilafu imetokea',
      body: 'Hatukuweza kukamilisha hilo. Tafadhali jaribu tena.',
    },
    OFFLINE: {
      title: 'Hakuna mtandao',
      body: 'Angalia mtandao wako. Kazi yako imehifadhiwa na itatumwa yenyewe.',
    },
    TIMEOUT: {
      title: 'Imechukua muda mrefu',
      body: 'Mtandao ni wa polepole kwa sasa. Jaribu tena baada ya muda.',
    },
    SERVER_ERROR: {
      title: 'Huduma haipatikani',
      body: 'Kuna hitilafu upande wetu. Tafadhali jaribu tena baadaye.',
    },
    RATE_LIMITED: {
      title: 'Umejaribu mara nyingi mno',
      body: 'Tafadhali subiri kidogo kabla ya kujaribu tena.',
    },
    INVALID_CREDENTIALS: {
      title: 'Hatukuweza kukuingiza',
      body: 'Angalia nambari yako ya simu na nenosiri kisha jaribu tena.',
    },
    SESSION_EXPIRED: {
      title: 'Tafadhali ingia tena',
      body: 'Kwa usalama wako, umetolewa nje.',
    },
    NOT_AUTHENTICATED: {
      title: 'Tafadhali ingia',
      body: 'Unahitaji kuingia ili kufanya hilo.',
    },
    FORBIDDEN: {
      title: 'Hairuhusiwi',
      body: 'Akaunti yako haina ruhusa ya hili.',
    },
    PHONE_NOT_VERIFIED: {
      title: 'Thibitisha simu yako kwanza',
      body: 'Thibitisha nambari yako ya simu kabla ya kufanya biashara.',
    },
    ACCOUNT_SUSPENDED: {
      title: 'Akaunti imesimamishwa',
      body: 'Wasiliana na msimamizi wa kaunti kwa msaada.',
    },
    ACCOUNT_NOT_VERIFIED: {
      title: 'Akaunti haijathibitishwa bado',
      body: 'Unaweza kuangalia, lakini huwezi kufanya biashara hadi hati zako zikubaliwe.',
    },
    OTP_INVALID: {
      title: 'Msimbo huo si sahihi',
      body: 'Angalia msimbo kisha uweke tena.',
    },
    OTP_EXPIRED: {
      title: 'Msimbo huo umeisha muda',
      body: 'Omba msimbo mpya kisha jaribu tena.',
    },
    TOO_MANY_ATTEMPTS: {
      title: 'Umejaribu mara nyingi mno',
      body: 'Kwa usalama wako, jaribu tena baadaye.',
    },
    REAUTH_REQUIRED: {
      title: 'Thibitisha ni wewe',
      body: 'Weka nenosiri lako tena ili kuendelea.',
    },
    VALIDATION_FAILED: {
      title: 'Angalia fomu',
      body: 'Baadhi ya maelezo yanahitaji kurekebishwa.',
    },
    WEAK_PASSWORD: {
      title: 'Chagua nenosiri imara zaidi',
      body: 'Tumia angalau herufi 8 zenye herufi kubwa na ndogo na tarakimu.',
    },
    DUPLICATE: {
      title: 'Tayari ipo',
      body: 'Kumbukumbu yenye maelezo haya tayari imesajiliwa.',
    },
    NOT_FOUND: {
      title: 'Haikupatikana',
      body: 'Hatukuweza kupata kumbukumbu hiyo.',
    },
    CONFLICT: {
      title: 'Hilo limebadilika',
      body: 'Mtu mwingine ameibadilisha kwanza. Onyesha upya kisha jaribu tena.',
    },
    ILLEGAL_TRANSITION: {
      title: 'Haiwezekani sasa',
      body: 'Kitendo hiki hakipatikani katika hatua hii.',
    },
    ANIMAL_NOT_ELIGIBLE: {
      title: 'Mnyama haruhusiwi',
      body: 'Mnyama huyu hawezi kutumika kwa hilo kwa sasa.',
    },
    ANIMAL_FLAGGED: {
      title: 'Mnyama huyu amewekewa alama',
      body: 'Ameripotiwa kuibiwa au yuko chini ya uchunguzi. Usimnunue.',
    },
    OFFER_CEILING_EXCEEDED: {
      title: 'Ofa ni kubwa mno kwa sasa',
      body: 'Thibitisha akaunti yako ya biashara ili kutoa ofa zaidi ya kiasi hiki.',
    },
    PERMIT_REQUIRED: {
      title: 'Kibali cha usafirishaji kinahitajika',
      body: 'Omba kibali kilichoidhinishwa kabla ya kumhamisha mnyama huyu.',
    },
    QR_MALFORMED: {
      title: 'Lebo haijatambulika',
      body: 'Hiyo si lebo ya Bura Livestock. Jaribu kuweka nambari kwa mkono.',
    },
    QR_SIGNATURE_INVALID: {
      title: 'Lebo hii si halali',
      body: 'Lebo imeshindwa ukaguzi wa usalama. Ripoti kwa msimamizi.',
    },
    QR_UNKNOWN_SUBJECT: {
      title: 'Lebo haijatambulika',
      body: 'Hatukuweza kujua lebo hii inahusu nini.',
    },
    QR_REVOKED: {
      title: 'Lebo hii haitumiki tena',
      body: 'Lebo ilibadilishwa. Muulize mmiliki lebo inayotumika sasa.',
    },
    REQUIRES_CONNECTIVITY: {
      title: 'Mtandao unahitajika',
      body: 'Malipo na uhamishaji wa umiliki vinahitaji mtandao.',
    },
    SYNC_CONFLICT: {
      title: 'Mabadiliko hayakuhifadhiwa',
      body: 'Kumbukumbu ilibadilika ulipokuwa nje ya mtandao. Kagua tofauti.',
    },
  },
};
