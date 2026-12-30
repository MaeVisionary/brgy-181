import { APP_CONFIG } from './app'
import { BARANGAY, BARANGAY_CONTACT, BORROWING } from './barangay'
import { ABANDONED_UPLOAD_HOURS } from './uploads'

/**
 * PRIVACY NOTICE AND TERMS OF USE.
 *
 * Plain-language text based on what the system really collects and does, and on
 * the Data Privacy Act of 2012 (RA 10173). When what the system collects changes,
 * change this text AND the version: the version a resident accepted is saved with
 * their registration.
 *
 * TO CONFIRM WITH THE BARANGAY before official use: the Data Protection Officer's
 * name, the contact details in barangay.ts, and the approved retention schedule.
 */
export const LEGAL_VERSION = 'v1.2'
export const LEGAL_UPDATED = 'December 29, 2026'

export type LegalBlock = string | { list: string[] } | { rows: [string, string][] }
export interface LegalSection { id: string; title: string; blocks: LegalBlock[] }
export interface LegalDoc { title: string; intro: string; sections: LegalSection[] }

const CONTACT_ROWS: [string, string][] = [
  ['Office', `Data Protection Officer, ${BARANGAY_CONTACT.hall}`],
  ['Address', BARANGAY_CONTACT.address],
  ['Phone', `${BARANGAY_CONTACT.phone} or ${BARANGAY_CONTACT.mobile}`],
  ['Email', BARANGAY_CONTACT.email],
  ['Office hours', BARANGAY_CONTACT.officeHours],
]

export const PRIVACY_NOTICE: LegalDoc = {
  title: 'Privacy Policy',
  intro: `${BARANGAY.fullName} respects your right to privacy. This policy explains what information we collect through this portal, why we need it, who can see it, and what you can ask us to do with it. It follows the Data Privacy Act of 2012 (Republic Act No. 10173).`,
  sections: [
    {
      id: 'collect', title: 'What we collect', blocks: [
        'We only ask for what the service you are using needs.',
        { rows: [
          ['Your details', 'Name, birth date, sex, civil status, address, how long you have lived here, voter status, contact number and email.'],
          ['Sector information', 'Whether you are a senior citizen (OSCA ID), a person with disability, a solo parent or a 4Ps member, if you tell us.'],
          ['Proof of identity', 'Type, number, expiry date and photo of your ID, and a live selfie. If you have no valid ID: other documents, or the name and contact details of a person who can vouch for you.'],
          ['Household', 'The people registered at your address and how they are grouped into families.'],
          ['Service records', 'Your document requests, appointments, borrowed equipment, and the files you attach.'],
          ['Complaints and reports', 'What happened, where and when, the people involved, photos you add, and the hearing and settlement records.'],
          ['Account and activity', 'Your username, a protected form of your password (never the password itself), and a log of important actions in the system.'],
        ] },
        'If you give us information about another person, such as a respondent, a family member or someone who vouches for you, please give only what is needed and make sure it is true.',
      ],
    },
    {
      id: 'use', title: 'How we use it', blocks: [
        { list: [
          'To confirm that you are a resident and that the ID you show is yours.',
          'To prepare certificates, clearances and other documents you request.',
          'To record and act on complaints, incident reports and community concerns, including Katarungang Pambarangay hearings.',
          'To lend barangay equipment and keep track of its return.',
          'To schedule your visits and send you updates and reminders.',
          'To keep the barangay’s record of residents and prepare reports required from the barangay.',
          'To keep accounts safe and check who did what in the system.',
        ] },
        'We do not sell your information or use it for advertising.',
      ],
    },
    {
      id: 'basis', title: 'Why we are allowed to use it', blocks: [
        { list: [
          'The law gives the barangay duties that need this information, such as keeping a record of its residents and settling disputes under the Local Government Code of 1991 (Republic Act No. 7160).',
          'You ask us for a service, and we need the information to give it to you.',
          'You agree, for example when you register online and let us compare your selfie with your ID. You may take back your agreement at any time. You can still be served in person at the Barangay Hall.',
        ] },
      ],
    },
    {
      id: 'automatic', title: 'Automatic checks when you register', blocks: [
        'When you register online with an ID, the system reads the text on your ID, compares the photo on it with your selfie, and looks for you in the barangay’s records.',
        'These checks only help the Barangay Secretary, who reviews every registration and decides. The system never approves or rejects anyone by itself. You can also ask for a person to check your registration at the Barangay Hall.',
      ],
    },
    {
      id: 'ids', title: 'Your ID and selfie', blocks: [
        { list: [
          'We use them only to confirm who you are when you register, recover your account or correct your record.',
          'The text and the face are read inside your own browser. The photos are not sent to any other company.',
          'Only the Barangay Secretary and personnel allowed to verify residents can open them, and each time a registration is opened it is recorded in the activity log.',
          'Your ID number, ID photo and selfie are never saved in unfinished forms.',
        ] },
      ],
    },
    {
      id: 'share', title: 'Who can see it', blocks: [
        'Barangay personnel see only what their work needs:',
        { rows: [
          ['Barangay Secretary', 'Resident records, registrations, document requests, complaints and cases.'],
          ['Barangay Chairman', 'Document requests to approve, complaints, cases and reports.'],
          ['Barangay Kagawad', 'Population summaries, reports, community concerns and the cases assigned to them.'],
          ['Property Custodian', 'Borrowing requests and the details needed to identify the borrower.'],
          ['System Administrator', 'User accounts, security settings and the activity log.'],
        ] },
        'We share information outside the barangay only when the law requires or allows it, for example reports to the DILG, the senior citizen masterlist sent to OSCA, or an order from a court. We give only what is needed.',
        'The people involved in a complaint will learn of it, because they must be called to the hearing.',
      ],
    },
    {
      id: 'keep', title: 'How long we keep it', blocks: [
        `Files you upload but never submit are removed after ${ABANDONED_UPLOAD_HOURS} hours.`,
        'Official records, such as resident records, issued documents and case records, are kept for as long as the rules on government records require. After that they are disposed of securely.',
      ],
    },
    {
      id: 'protect', title: 'How we protect it', blocks: [
        { list: [
          'Each account can open only the pages and records allowed for its role.',
          `You are signed out after ${APP_CONFIG.sessionMinutes} minutes without activity, and sign-in is locked after repeated wrong passwords.`,
          'Important changes are recorded in an activity log.',
          'Sensitive changes to accounts need confirmation before they take effect.',
        ] },
        'No system is perfectly safe. If a data breach puts you at serious risk, we will inform you and the National Privacy Commission as the law requires.',
      ],
    },
    {
      id: 'device', title: 'What is saved on your device', blocks: [
        'The portal always saves your sign-in session and security records in your browser, because it cannot work without them. Your text size and unfinished forms are saved only if you choose “Accept all” in the cookie notice. You can change this any time using “Cookie settings” at the bottom of the page. We do not use advertising or tracking cookies.',
        'This is a trial version of the system. For now, the registrations, requests and files you enter are also kept in the browser of the device you use, not on a barangay server. Please do not use real IDs or private details on a shared or public computer.',
      ],
    },
    {
      id: 'rights', title: 'Your rights', blocks: [
        'Under the Data Privacy Act, you have the right to:',
        { list: [
          'be informed about how your information is used;',
          'see the information we hold about you;',
          'have wrong or outdated information corrected;',
          'object to how your information is used, or take back your agreement;',
          'ask us to block or delete information that is no longer needed or was collected wrongly;',
          'get a copy of your information in a form you can use elsewhere;',
          'be compensated for damage caused by wrong or unauthorized use of your information; and',
          'file a complaint with the National Privacy Commission.',
        ] },
        'Some records cannot be deleted while the law requires us to keep them. We will tell you if that is the case.',
        'You can see your record and ask for corrections in My Profile. For anything else, contact us using the details below. Please bring a valid ID so we can be sure we are talking to the right person.',
      ],
    },
    {
      id: 'children', title: 'Children', blocks: [
        'Only residents aged 18 and above can create an account. Information about children is kept as part of the household record. A parent or guardian may ask to see or correct it.',
      ],
    },
    {
      id: 'contact', title: 'Questions and complaints', blocks: [
        'Please talk to us first so we can help you right away.',
        { rows: CONTACT_ROWS },
        'If you are not satisfied with our answer, you may file a complaint with the National Privacy Commission at privacy.gov.ph.',
      ],
    },
    {
      id: 'changes', title: 'Changes to this policy', blocks: [
        'We may update this policy when our services or the law change. The version and date at the top of this page tell you when it was last updated.',
      ],
    },
  ],
}

export const TERMS_OF_USE: LegalDoc = {
  title: 'Terms of Use',
  intro: `These are the rules for using the ${BARANGAY.name} portal. By creating an account or using the portal, you agree to follow them. If you do not agree, you can still get every service in person at the Barangay Hall.`,
  sections: [
    {
      id: 'who', title: 'Who can use the portal', blocks: [
        { list: [
          'Anyone may view the public pages.',
          `Only residents of ${BARANGAY.name} who are at least 18 years old may create a resident account.`,
          'Staff accounts are only for barangay officials and authorized personnel.',
        ] },
      ],
    },
    {
      id: 'account', title: 'Your account', blocks: [
        { list: [
          'Keep one account only, in your own name.',
          'Keep your password to yourself. Barangay personnel will never ask for it.',
          'Sign out when you use a shared device.',
          'Tell the Barangay Hall right away if you think someone else has used your account.',
        ] },
      ],
    },
    {
      id: 'truth', title: 'Give true information', blocks: [
        'Everything you submit must be true, complete and your own. Using another person’s ID, a fake document or false information can lead to rejection of your request, suspension of your account, and a case under the law.',
      ],
    },
    {
      id: 'documents', title: 'Document requests', blocks: [
        { list: [
          'A request is checked by the Barangay Secretary and approved by the Barangay Chairman. Sending a request does not mean it will be approved.',
          'A document is official only when it is signed and sealed. A preview on the screen is not an official copy.',
          'Claim your document at the Barangay Hall and bring a valid ID.',
        ] },
      ],
    },
    {
      id: 'complaints', title: 'Complaints and reports', blocks: [
        { list: [
          'Report only what you honestly believe is true. Do not use the portal to harass or shame anyone.',
          'Complaints go through the Katarungang Pambarangay process, and you may be asked to appear in person.',
          'Keep what you learn about other people’s cases private.',
          'The portal is not for emergencies. If someone is in danger, call 911.',
        ] },
      ],
    },
    {
      id: 'borrowing', title: 'Borrowing equipment', blocks: [
        { list: [
          `You may borrow equipment for ${BORROWING.periodDays} days, counted from the day it is released, with a ${BORROWING.graceDays}-day grace period.`,
          'Return it clean and in the same condition.',
          'If it is lost or damaged, tell the Property Custodian right away.',
        ] },
      ],
    },
    {
      id: 'not-allowed', title: 'What is not allowed', blocks: [
        { list: [
          'Opening or trying to open another person’s account or records.',
          'Copying, posting or sharing other people’s personal information from the portal.',
          'Uploading harmful files, or trying to break, overload or get around the system’s security.',
          'Using the barangay’s name, seal or documents without permission.',
        ] },
      ],
    },
    {
      id: 'staff', title: 'Rules for barangay personnel', blocks: [
        { list: [
          'Open a resident’s record only when your work needs it.',
          'Do not take photos of, copy or share records outside your official duties. This continues even after you leave your position.',
          'Never lend your account. Actions done with your account are recorded under your name.',
          'Report a lost device, a wrong disclosure or any suspected breach to the Data Protection Officer right away.',
        ] },
      ],
    },
    {
      id: 'suspend', title: 'Suspending an account', blocks: [
        'The barangay may suspend an account that breaks these rules or puts other people’s information at risk. You may ask for a review at the Barangay Hall, and you can still get services in person.',
      ],
    },
    {
      id: 'availability', title: 'When the portal is not available', blocks: [
        'We try to keep the portal working, but it may be down for repairs or because of internet or power problems. If you have a deadline, please go to the Barangay Hall.',
      ],
    },
    {
      id: 'privacy', title: 'Your privacy', blocks: [
        'Our Privacy Policy explains how we collect, use and protect your information.',
      ],
    },
    {
      id: 'law', title: 'Law and changes', blocks: [
        'Philippine law applies to these terms, including the Data Privacy Act of 2012 (Republic Act No. 10173) and the Cybercrime Prevention Act of 2012 (Republic Act No. 10175).',
        'We may update these terms. The version and date at the top of this page tell you when they were last updated.',
      ],
    },
    {
      id: 'contact', title: 'Questions', blocks: [
        { rows: [['Office', BARANGAY_CONTACT.hall], ...CONTACT_ROWS.slice(1)] },
      ],
    },
  ],
}
