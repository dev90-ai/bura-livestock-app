/**
 * English strings.
 *
 * Sentence case throughout, no all-caps labels (brief 5). Copy is plain
 * language: this audience includes users with limited literacy reading on a
 * small screen outdoors, so short concrete sentences beat precise jargon.
 */

export const en = {
  common: {
    continue: 'Continue',
    back: 'Back',
    cancel: 'Cancel',
    save: 'Save',
    done: 'Done',
    next: 'Next',
    skip: 'Skip',
    retry: 'Retry',
    tryAgain: 'Try again',
    search: 'Search',
    filter: 'Filter',
    clear: 'Clear',
    close: 'Close',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    loading: 'Loading',
    offline: 'You are offline',
    offlineBody: 'Changes you make will sync when you are back online.',
    pendingSync: 'Waiting to sync',
    currency: 'KSh',
    notAvailable: 'Not available',
  },

  nav: {
    home: 'Home',
    livestock: 'My livestock',
    livestockAll: 'Livestock',
    marketplace: 'Market',
    scan: 'Scan',
    profile: 'Profile',
    myStock: 'My stock',
    sales: 'Sales',
    market: 'Market',
    purchases: 'Purchases',
    trading: 'Trading',
    inspections: 'Inspections',
    animals: 'Animals',
    receive: 'Receive',
    processing: 'Processing',
    batches: 'Batches',
    dashboard: 'Dashboard',
    users: 'Users',
    activity: 'Activity',
    more: 'More',
    overview: 'Overview',
    reviews: 'Reviews',
    registry: 'Registry',
  },

  role: {
    farmer: {
      title: 'Farmer',
      blurb: 'Register and sell your livestock',
      cap1: 'Register animals and get QR ear tags',
      cap2: 'Request veterinary verification',
      cap3: 'List animals and receive offers',
      cap4: 'Track sales and earnings',
    },
    trader: {
      title: 'Trader / Buyer',
      blurb: 'Find, verify and buy livestock',
      cap1: 'Browse the county marketplace',
      cap2: 'Scan a tag to verify an animal on the spot',
      cap3: 'Make offers and negotiate',
      cap4: 'Pay by M-Pesa and track purchases',
    },
    vet: {
      title: 'Veterinary officer',
      blurb: 'Inspect and verify animal health',
      cap1: 'Carry out inspections and clear animals',
      cap2: 'Record vaccinations and treatments',
      cap3: 'Raise disease and outbreak alerts',
      cap4: 'Issue livestock movement permits',
    },
    processor: {
      title: 'Meat processor',
      blurb: 'Receive, slaughter and create meat batches',
      cap1: 'Scan tags to confirm arrival',
      cap2: 'Record ante- and post-mortem inspections',
      cap3: 'Record slaughter and carcass weight',
      cap4: 'Create traceable meat batches',
    },
    admin: {
      title: 'County administrator',
      blurb: 'Oversee the whole chain',
    },
  },

  onboarding: {
    slide1Title: 'Register every animal',
    slide1Body: 'Give each animal a QR ear tag and a permanent record you own.',
    slide2Title: 'Trade with confidence',
    slide2Body: 'Sell to verified buyers and get paid by M-Pesa, safely.',
    slide3Title: 'Traceable to the plate',
    slide3Body: 'Follow an animal from your homestead to the meat counter.',
    getStarted: 'Create account',
    haveAccount: 'I already have an account',
  },

  auth: {
    chooseRole: 'How will you use Bura Livestock?',
    chooseRoleHint: 'You cannot change this later, so choose carefully.',
    farmerTitle: 'Farmer or livestock owner',
    farmerBody: 'Register your animals, keep their records, and sell to verified buyers.',
    buyerTitle: 'Trader, buyer or processor',
    buyerBody: 'Buy verified livestock, and record slaughter and meat processing.',
    notSure: 'Not sure which to pick?',
    signUp: 'Create account',
    logIn: 'Log in',
    fullName: 'Full name',
    phone: 'Phone number',
    email: 'Email address',
    emailOptional: 'Email address (optional)',
    password: 'Password',
    confirmPassword: 'Confirm password',
    forgotPassword: 'Forgot your password?',
    acceptTerms: 'I accept the terms of use and privacy notice',
    otpTitle: 'Enter the code we sent',
    otpBody: 'We sent a 6-digit code to {{target}}.',
    otpResend: 'Send the code again',
    otpResendIn: 'You can ask for a new code in {{seconds}}s',
    passwordHintWeak: 'Too easy to guess',
    passwordHintFair: 'Could be stronger',
    passwordHintGood: 'Good password',
    passwordHintStrong: 'Strong password',
    passwordRules: 'At least 8 characters, with upper and lower case and a number.',
  },

  status: {
    animal: {
      registered: 'Registered',
      verified: 'Verified',
      availableForSale: 'For sale',
      offerPending: 'Offer pending',
      sold: 'Sold',
      inTransit: 'In transit',
      received: 'At facility',
      slaughtered: 'Slaughtered',
      processed: 'Processed',
      flagged: 'Flagged',
      stolen: 'Reported stolen',
      deceased: 'Deceased',
      archived: 'Archived',
    },
    verification: {
      unverified: 'Not verified',
      pending: 'Awaiting review',
      verified: 'Verified',
      rejected: 'Rejected',
      expired: 'Expired',
    },
    listing: {
      draft: 'Draft',
      active: 'Listed',
      reserved: 'Reserved',
      sold: 'Sold',
      withdrawn: 'Withdrawn',
      expired: 'Expired',
    },
    offer: {
      pending: 'Awaiting reply',
      countered: 'Countered',
      accepted: 'Accepted',
      rejected: 'Rejected',
      withdrawn: 'Withdrawn',
      expired: 'Expired',
      superseded: 'Superseded',
    },
    transaction: {
      offerMade: 'Offer made',
      offerCountered: 'Countered',
      offerAccepted: 'Offer accepted',
      paymentPending: 'Awaiting payment',
      paymentConfirmed: 'Payment confirmed',
      ownershipTransferred: 'Ownership transferred',
      inTransit: 'In transit',
      receivedByProcessor: 'Received',
      completed: 'Completed',
      offerRejected: 'Rejected',
      offerExpired: 'Expired',
      cancelled: 'Cancelled',
      disputed: 'Disputed',
      resolved: 'Resolved',
    },
    permit: {
      requested: 'Requested',
      approved: 'Approved',
      conditional: 'Approved with conditions',
      rejected: 'Rejected',
      inUse: 'In use',
      completed: 'Completed',
      expired: 'Expired',
      revoked: 'Revoked',
    },
    processing: {
      received: 'Received',
      anteMortemPassed: 'Passed ante-mortem',
      anteMortemRejected: 'Failed ante-mortem',
      slaughtered: 'Slaughtered',
      postMortemPassed: 'Passed inspection',
      postMortemCondemned: 'Condemned',
      processed: 'Processed',
      dispatched: 'Dispatched',
    },
  },

  animal: {
    blocked: {
      notOwner: 'You do not own this animal.',
      notVerified: 'This animal must be verified before it can be listed.',
      alreadyListed: 'This animal is already on the marketplace.',
      offerInProgress: 'There is an offer on this animal already.',
      alreadySold: 'This animal has been sold.',
      flaggedOrStolen: 'This animal is flagged and cannot be traded.',
      deceased: 'This animal is recorded as deceased.',
      alreadyProcessed: 'This animal has already been processed.',
      inTransit: 'This animal is currently moving.',
      archived: 'This record has been archived.',
      withdrawalPeriodActive:
        'This animal is still inside a medicine withdrawal period and cannot enter the food chain yet.',
      noApprovedPermit: 'An approved movement permit is required first.',
    },
  },

  notifications: {
    title: 'Notifications',
    subtitleNone: 'You are all caught up',
    subtitleUnread_one: '{{count}} unread message',
    subtitleUnread_other: '{{count}} unread messages',
    markAllRead: 'Mark all read',
    emptyTitle: 'Nothing here yet',
    emptyBody:
      'Offers, veterinary results and payment updates will appear here as they happen.',
    filterAll: 'All',
    filterUnread: 'Unread',
    today: 'Today',
    yesterday: 'Yesterday',
    earlier: 'Earlier',
    justNow: 'Just now',
    minutesAgo: '{{count}}m ago',
    hoursAgo: '{{count}}h ago',
    daysAgo: '{{count}}d ago',
  },

  /**
   * One entry per notification type.
   *
   * The database stores these keys and the interpolation values, never the
   * finished sentence — so the same row renders in English or Kiswahili
   * depending on who opens it.
   */
  notification: {
    ANIMAL_VERIFIED: {
      title: 'Animal verified',
      body: '{{code}} passed inspection by {{actor}}. It can now be listed.',
    },
    ANIMAL_VERIFICATION_REJECTED: {
      title: 'Verification not passed',
      body: '{{code}} was not cleared. Reason: {{reason}}.',
    },
    OFFER_RECEIVED: {
      title: 'New offer',
      body: '{{buyer}} offered KSh {{amount}} for {{code}}.',
    },
    OFFER_COUNTERED: {
      title: 'Offer countered',
      body: '{{actor}} countered with KSh {{amount}} for {{code}}.',
    },
    OFFER_ACCEPTED: {
      title: 'Offer accepted',
      body: 'Your offer of KSh {{amount}} for {{code}} was accepted.',
    },
    OFFER_REJECTED: {
      title: 'Offer declined',
      body: 'Your offer for {{code}} was declined.',
    },
    PAYMENT_RECEIVED: {
      title: 'Payment received',
      body: 'KSh {{amount}} received for {{code}}.',
    },
    PAYMENT_CONFIRMED: {
      title: 'Payment confirmed',
      body: 'Your payment of KSh {{amount}} for {{code}} has cleared.',
    },
    OWNERSHIP_TRANSFERRED: {
      title: 'Ownership transferred',
      body: '{{code}} is now registered to {{actor}}.',
    },
    VACCINATION_DUE: {
      title: 'Vaccination due',
      body: '{{code}} is due for {{vaccine}} in {{days}} days.',
    },
    PERMIT_APPROVED: {
      title: 'Movement permit approved',
      body: '{{code}} is cleared to move from {{from}} to {{to}}.',
    },
    PERMIT_EXPIRING: {
      title: 'Permit expiring',
      body: 'The permit for {{code}} expires in {{days}} days.',
    },
    ANIMAL_SCANNED: {
      title: 'Your animal was scanned',
      body: '{{code}} was scanned at {{place}}.',
    },
    ANIMAL_FLAGGED: {
      title: 'Animal flagged',
      body: '{{code}} has been flagged: {{reason}}.',
    },
    PROCESSING_UPDATE: {
      title: 'Processing update',
      body: '{{code}} is now {{stage}} at {{facility}}.',
    },
    SAVED_SEARCH_MATCH: {
      title: 'New match for your search',
      body: '{{code}} — {{breed}} in {{ward}} at KSh {{amount}}.',
    },
    ACCOUNT_VERIFICATION_RESULT: {
      title: 'Account review',
      body: '{{name}} is waiting for county verification.',
    },
    READY_FOR_COLLECTION: {
      title: 'Ready for collection',
      body: '{{code}} is ready for collection at {{facility}}.',
    },
    OUTBREAK_ALERT: {
      title: 'Disease alert',
      body: '{{disease}} reported in {{ward}}. Inspect animals before movement.',
    },
    DISPUTE_RAISED: {
      title: 'Dispute raised',
      body: '{{actor}} raised a dispute over {{code}}.',
    },
    DISPUTE_RESOLVED: {
      title: 'Dispute resolved',
      body: 'The dispute over {{code}} has been closed.',
    },
    MESSAGE_RECEIVED: {
      title: 'New message',
      body: '{{actor}} sent you a message about {{code}}.',
    },
    SYSTEM_ANNOUNCEMENT: {
      title: 'County notice',
      body: '{{note}}',
    },
  },

  error: {
    UNKNOWN: {
      title: 'Something went wrong',
      body: 'We could not complete that. Please try again.',
    },
    OFFLINE: {
      title: 'No internet connection',
      body: 'Check your connection. Your work is saved and will sync automatically.',
    },
    TIMEOUT: {
      title: 'That took too long',
      body: 'The connection is slow right now. Try again in a moment.',
    },
    SERVER_ERROR: {
      title: 'Service unavailable',
      body: 'Something failed on our side. Please try again shortly.',
    },
    RATE_LIMITED: {
      title: 'Too many attempts',
      body: 'Please wait a moment before trying again.',
    },
    INVALID_CREDENTIALS: {
      title: 'Could not log you in',
      body: 'Check your phone number and password and try again.',
    },
    SESSION_EXPIRED: {
      title: 'Please log in again',
      body: 'For your security, you have been signed out.',
    },
    NOT_AUTHENTICATED: {
      title: 'Please log in',
      body: 'You need to be logged in to do that.',
    },
    FORBIDDEN: {
      title: 'Not allowed',
      body: 'Your account does not have permission for this.',
    },
    PHONE_NOT_VERIFIED: {
      title: 'Verify your phone first',
      body: 'Confirm your phone number before you can trade.',
    },
    ACCOUNT_SUSPENDED: {
      title: 'Account suspended',
      body: 'Contact the county administrator for help.',
    },
    ACCOUNT_NOT_VERIFIED: {
      title: 'Account not yet verified',
      body: 'You can browse, but you cannot trade until your documents are approved.',
    },
    OTP_INVALID: {
      title: 'That code is not right',
      body: 'Check the code and enter it again.',
    },
    OTP_EXPIRED: {
      title: 'That code has expired',
      body: 'Ask for a new code and try again.',
    },
    TOO_MANY_ATTEMPTS: {
      title: 'Too many attempts',
      body: 'For your security, try again later.',
    },
    REAUTH_REQUIRED: {
      title: 'Confirm it is you',
      body: 'Enter your password again to continue.',
    },
    VALIDATION_FAILED: {
      title: 'Check the form',
      body: 'Some details need correcting.',
    },
    WEAK_PASSWORD: {
      title: 'Choose a stronger password',
      body: 'Use at least 8 characters with upper and lower case and a number.',
    },
    DUPLICATE: {
      title: 'Already exists',
      body: 'A record with these details is already registered.',
    },
    NOT_FOUND: {
      title: 'Not found',
      body: 'We could not find that record.',
    },
    CONFLICT: {
      title: 'That has changed',
      body: 'Someone else updated this first. Refresh and try again.',
    },
    ILLEGAL_TRANSITION: {
      title: 'Not possible now',
      body: 'This action is not available at this stage.',
    },
    ANIMAL_NOT_ELIGIBLE: {
      title: 'Animal not eligible',
      body: 'This animal cannot be used for that right now.',
    },
    ANIMAL_FLAGGED: {
      title: 'This animal is flagged',
      body: 'It has been reported stolen or is under investigation. Do not buy it.',
    },
    OFFER_CEILING_EXCEEDED: {
      title: 'Offer too high for now',
      body: 'Verify your business account to make offers above this amount.',
    },
    PERMIT_REQUIRED: {
      title: 'Movement permit needed',
      body: 'Request an approved permit before moving this animal.',
    },
    QR_MALFORMED: {
      title: 'Tag not recognised',
      body: 'That is not a Bura Livestock tag. Try entering the ID by hand.',
    },
    QR_SIGNATURE_INVALID: {
      title: 'This tag is not genuine',
      body: 'The tag failed our security check. Report it to the administrator.',
    },
    QR_UNKNOWN_SUBJECT: {
      title: 'Tag not recognised',
      body: 'We could not tell what this tag refers to.',
    },
    QR_REVOKED: {
      title: 'This tag is no longer active',
      body: 'The tag was replaced. Ask the owner for the current tag.',
    },
    REQUIRES_CONNECTIVITY: {
      title: 'Connection needed',
      body: 'Payments and ownership transfers need an internet connection.',
    },
    SYNC_CONFLICT: {
      title: 'Change could not be saved',
      body: 'The record changed while you were offline. Review the difference.',
    },
  },
} as const;

/**
 * The shape every locale bundle must match.
 *
 * `en` is declared `as const`, so its values are literal types. Using
 * `typeof en` directly as the contract would demand that the Kiswahili bundle
 * contain the English words. This mapped type keeps the key structure exact --
 * a missing or misspelled key is still a compile error -- while relaxing the
 * leaves to `string`.
 */
type TranslationShape<T> = {
  [K in keyof T]: T[K] extends string ? string : TranslationShape<T[K]>;
};

export type TranslationSchema = TranslationShape<typeof en>;
