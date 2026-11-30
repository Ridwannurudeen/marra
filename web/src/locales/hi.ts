import type { Locale } from './en';

export const hi = {
  ui: {
    getAndroidApp: "Android ऐप पाएँ", // needs native check
    downloadAndroid: "Android के लिए डाउनलोड करें", // needs native check
    androidInstallNote: "Android 8 या नया। Play Store के बाहर से इंस्टॉल करें।", // needs native check
    releaseDetails: "रिलीज़ की जानकारी और चेकसम", // needs native check
    howItWorks: "यह कैसे काम करता है", // needs native check
    howTeach: "Gemini Nano वाला फ़ोन पैसों के संदेश का ढाँचा उसी फ़ोन पर सीखता है। संदेश कभी फ़ोन से बाहर नहीं जाता।", // needs native check
    howConfirm: "साझा करने से पहले एक दूसरा, अलग Google खाता उसी ढाँचे की पुष्टि करता है।", // needs native check
    howRead: "सेटअप के बाद, AI के बिना सस्ता फ़ोन भी मेल खाने वाले संदेश बिना इंटरनेट के बोलकर सुनाता है।", // needs native check
    sourceCode: "सोर्स कोड", // needs native check
    unknownReview: "व्याख्या देखें", // needs native check
    unknownPreview: "व्याख्या का पूर्वावलोकन", // needs native check
    unknownGate: "Marra की गोपनीयता और सटीकता की जाँच सफल होने के बाद ही व्याख्या उपलब्ध होगी।", // needs native check
    unknownReady: "अनुरोध में ये खाली जगहें, आपकी भाषा और अनुरोध की एक बार इस्तेमाल होने वाली आईडी शामिल हैं। इसे इस डिवाइस या क्लाउड पर समझा जा सकता है। आपके संदेश के असली विवरण यहीं रहते हैं।", // needs native check
    unknownShape: "आपका संदेश खाली जगहों के रूप में", // needs native check
    unknownBytes: "खाली जगहों का आकार {count} UTF-8 बाइट", // needs native check
    unknownNothingSent: "कुछ नहीं भेजा गया।", // needs native check
    unknownApprove: "बोलकर अनुमति दें", // needs native check
    unknownConsent: "अनुरोध में दिखाई गई खाली जगहें, आपकी भाषा और एक बार इस्तेमाल होने वाली आईडी शामिल हैं। आपके संदेश के असली विवरण यहीं रहते हैं। अनुरोध क्लाउड पर संसाधित हो सकता है। भेजने के लिए हाँ कहें या निजी रखने के लिए नहीं कहें।", // needs native check
    unknownYes: "हाँ", // needs native check
    unknownListening: "अनुरोध सुनें, फिर बोलकर जवाब दें।", // needs native check
    unknownDenied: "बोलकर दी गई अनुमति नहीं मिली। कुछ नहीं भेजा गया। इस भाषा के लिए ऑफ़लाइन आवाज़ और बोली पहचानने वाला पैक पहले से इंस्टॉल होना चाहिए।", // needs native check
    unknownRequesting: "व्याख्या प्राप्त की जा रही है…", // needs native check
    unknownNoResult: "इस अनुरोध की व्याख्या उपलब्ध नहीं है।", // needs native check
    unknownUnconfirmed: "अपुष्ट व्याख्या", // needs native check
    unknownCheckOriginal: "मूल संदेश जाँचें। यह व्याख्या भेजने वाले या संदेश के विवरण की पुष्टि नहीं कर सकती।", // needs native check
    unknownKind: "संभावित अर्थ", // needs native check
    unknownLoan: "ऋण की किस्त देय", // needs native check
    unknownToken: "टोकन से जुड़ा संदेश", // needs native check
    unknownOtherKind: "अर्थ स्पष्ट नहीं है", // needs native check
    unknownLocalFields: "इस डिवाइस पर मिलाए गए संभावित विवरण", // needs native check
    unknownNoFields: "आपके संदेश से कोई विवरण नहीं मिलाया जा सका।", // needs native check
    unknownOnDevice: "इसी डिवाइस पर संसाधित", // needs native check
    unknownInCloud: "क्लाउड पर संसाधित", // needs native check
    cancel: "रद्द करें", // needs native check
    slotAmount: "राशि", // needs native check
    slotBalance: "शेष राशि", // needs native check
    slotCurrency: "मुद्रा", // needs native check
    slotParty: "दूसरा पक्ष", // needs native check
    slotDate: "तारीख", // needs native check
    slotReference: "संदर्भ", // needs native check
    slotAccount: "खाता", // needs native check
    slotHolder: "खाताधारक", // needs native check
    slotTime: "समय", // needs native check
    slotFee: "शुल्क", // needs native check
    slotAvailable: "उपलब्ध शेष राशि", // needs native check
    slotPhone: "फ़ोन", // needs native check
    slotBranch: "शाखा", // needs native check
    slotOther: "अन्य विवरण", // needs native check
    startRetiredQuorum: "नया पुष्टि समूह शुरू करें", // needs native check
    templateRetired: "हटाया गया; Admin या ज़रूरी संख्या में पुष्टि करने वालों को फिर भरोसा बहाल करना होगा", // needs native check
    adminRetired: "Admin ने इसे हटाया है। आपके जुड़ने से पहले Admin को इसे बहाल करना होगा।", // needs native check
    readingSuspended: "पढ़ना रोका गया", // needs native check
    storageBlockedTitle: "स्टोरेज अवरुद्ध है", // needs native check
    storageBlocked: "स्टोरेज अवरुद्ध है। साइट को डेटा सहेजने की अनुमति दें, फिर कोशिश करें।", // needs native check
    resyncRequired: "मददगार का सेटअप कोड फिर स्कैन करें। यह सहेजा गया सेटअप इस्तेमाल नहीं किया जा सकता।", // needs native check
    templatesSuspended: "रोके गए", // needs native check
    templatesQuarantined: "निष्क्रिय", // needs native check
    templatesUnchecked: "बिना जाँच", // needs native check
    reader: "पाठक", // needs native check
    replay: "फिर सुनें", // needs native check
    back: "वापस", // needs native check
    languages: "भाषाएँ", // needs native check
    offline: "ऑफ़लाइन", // needs native check
    inputTitle: "संदेश पेस्ट करें", // needs native check
    readAlert: "पढ़ना खोलें", // needs native check
    original: "मूल संदेश · इस फ़ोन पर", // needs native check
    unknown: "भेजने वाले की पुष्टि नहीं हुई", // needs native check
    readerReady: "तैयार।", // needs native check
    secret: "गुप्त कोड। किसी को न बताएँ।", // needs native check
    privateMessage: "निजी संदेश", // needs native check
    audioFallback: "सहेजा गया ऑडियो उपलब्ध नहीं है। इस फ़ोन पर ऑफ़लाइन आवाज़ इंस्टॉल करें।", // needs native check
    badQr: "यह मान्य Marra सेटअप QR नहीं है। मददगार से नया कोड माँगें।", // needs native check
    balanceWarning: "शेष राशि पिछले संदेश से मेल नहीं खाती।", // needs native check
    errorTitle: "पूरा नहीं हो सका", // needs native check
    importSetup: "इस फ़ोन पर सहेजें", // needs native check
    inputIntro: "यह इसी फ़ोन पर रहता है।", // needs native check
    invalidInput: "जानकारी जाँचकर फिर कोशिश करें।", // needs native check
    lastSync: "आख़िरी बार ऑनलाइन", // needs native check
    localReading: "निजी दृश्य", // needs native check
    neverSynced: "अभी तक ऑनलाइन नहीं हुआ", // needs native check
    noLiveRevocation: "अगर कोई पढ़त वापस ली जाती है, तो अगली बार ऑनलाइन होने पर इस फ़ोन को पता चलेगा।", // needs native check
    noMatch: "कोई मेल खाता टेम्पलेट नहीं", // needs native check
    offlineStored: "टेम्पलेट इस फ़ोन पर सहेजे गए।", // needs native check
    online: "इस फ़ोन पर", // needs native check
    openReader: "पाठक खोलें", // needs native check
    pasteLabel: "संदेश", // needs native check
    playing: "इस फ़ोन पर सुनाया जा रहा है", // needs native check
    practiceNotice: "अभ्यास के आँकड़े", // needs native check
    privacyText: "संदेश इसी डिवाइस पर रहते हैं। सार्वजनिक टेम्पलेट और चुनी गई भाषाएँ यहाँ सहेजी जाती हैं। साझा करने के लिए आपकी अनुमति चाहिए। अगली बार ऑनलाइन होने पर बदलाव मिलते हैं।", // needs native check
    privacyTitle: "गोपनीयता", // needs native check
    privateResult: "निजी पढ़त", // needs native check
    qrIntro: "मददगार की स्क्रीन पर QR स्कैन करें।", // needs native check
    qrText: "इसके बजाय लिंक पेस्ट करें", // needs native check
    qrTitle: "मददगार का कोड स्कैन करें", // needs native check
    readerEmpty: "Marra तैयार है। मैं आपके पैसों के संदेश बोलकर सुनाऊँगा।", // needs native check
    requestFailed: "अनुरोध अस्वीकार हुआ। आपकी जानकारी यहीं है।", // needs native check
    reviewSetup: "सेटअप जाँचें", // needs native check
    setupSaved: "ऑफ़लाइन तैयार", // needs native check
    setupTitle: "फ़ोन सेट करें", // needs native check
    shareFailed: "साझा संदेश नहीं मिला। पढ़ने के लिए यहाँ पेस्ट करें।", // needs native check
    speechUnavailable: "इस भाषा की ऑफ़लाइन आवाज़ इंस्टॉल नहीं है। मददगार से इंस्टॉल करवाएँ।", // needs native check
    startCamera: "कैमरा खोलें", // needs native check
    stopCamera: "कैमरा बंद करें", // needs native check
    templateSelected: "टेम्पलेट चुना गया", // needs native check
    templatesSelected: "टेम्पलेट चुने गए", // needs native check
    moneyIn: "पैसे आए", // needs native check
    moneyOut: "पैसे निकले", // needs native check
    fee: "शुल्क लगा", // needs native check
    failed: "लेनदेन असफल", // needs native check
    reversal: "पैसे वापस आए", // needs native check
    repeat: "फिर से", // needs native check
    pasted: "पेस्ट किया गया संदेश", // needs native check
    hearIt: "सुनें", // needs native check
    hearAgain: "फिर सुनें", // needs native check
    readySpeech: "Marra तैयार है। मैं आपके पैसों के संदेश बोलकर सुनाऊँगा।", // needs native check
    repeatSpeech: "यह संदेश फिर आया है।", // needs native check
    pasteCaveat: "पेस्ट किए गए संदेश का भेजने वाला नहीं दिखता। Marra उसे पढ़ेगा, पर यह नहीं बता सकता कि किसने भेजा।", // needs native check
    usePracticeAlert: "अभ्यास का संदेश भरें", // needs native check
    shownLocally: "सिर्फ़ इस फ़ोन पर दिखता है", // needs native check
    soundEnabled: "संदेश की ध्वनि बजाएँ", // needs native check
    cannotSpeak: "बोल नहीं सकता", // needs native check
    privacyLocal: "इसी डिवाइस पर: मूल संदेश, मान और निजी पढ़त।", // needs native check
    privacyShared: "आपकी अनुमति से ही बाहर: हैश, खाते की जानकारी और जाँचे गए टेम्पलेट के खाली खानों के प्रकार।", // needs native check
    privacyOffline: "यहाँ सहेजे जाते हैं: सार्वजनिक टेम्पलेट, चुनी भाषाएँ और ऑफ़लाइन आवाज़ें। फ़ोन ऑनलाइन होने पर बदलाव मिलते हैं।", // needs native check
    showFullscreen: "पूरी स्क्रीन पर दिखाएँ", // needs native check
    fullscreenQrHint: "दूसरे फ़ोन पर स्कैन खोलकर कैमरा यहाँ करें।", // needs native check
    scanTitle: "मददगार का कोड स्कैन करें", // needs native check
    previewTitle: "बस तैयार है", // needs native check
    previewLanguage: "भाषा", // needs native check
    previewTemplates: "टेम्पलेट", // needs native check
    previewTest: "नमूना सुनें", // needs native check
    setupStepLanguage: "भाषा चुनें", // needs native check
    setupStepTemplates: "वे बैंक और वॉलेट जिन्हें यह फ़ोन पढ़ेगा", // needs native check
    setupStepScan: "दूसरे फ़ोन पर स्कैन करें", // needs native check
    scanSetupHelp: "कैमरा खोलकर मददगार के कोड पर करें।", // needs native check
    previewIntro: "इस फ़ोन पर सहेजने से पहले भाषा और टेम्पलेट जाँचें।", // needs native check
    modelPresent: "डिवाइस पर मॉडल API मिला", // needs native check
    modelAbsent: "डिवाइस पर मॉडल API नहीं मिला", // needs native check
    readHere: "यहाँ पढ़ा गया", // needs native check
    modelCallsHere: "यहाँ मॉडल के कॉल", // needs native check
    noLineage: "इस ऑफ़लाइन प्रति में सिखाने वाले खाते और पुष्टि की तारीख़ नहीं हैं।", // needs native check
    proof: "प्रमाण", // needs native check
    close: "बंद करें", // needs native check
    privacyNever: "कभी नहीं: मूल संदेश और निजी मान क्लाउड के मॉडल को नहीं भेजे जाते।", // needs native check
    fullPolicy: "पूरी गोपनीयता नीति", // needs native check
    generateQr: "सेटअप QR बनाएँ", // needs native check
    moreLanguages: "और भाषाएँ", // needs native check
    chooseLanguage: "पाठक की भाषा", // needs native check
    englishIncluded: "अंग्रेज़ी हमेशा शामिल रहती है।", // needs native check
    savedCount: "टेम्पलेट सहेजे गए", // needs native check
    balanceCaution: "बाकी रकम मेल नहीं खाती", // needs native check
    setupIntro: "भाषा और वे बैंक व वॉलेट चुनें जिन्हें यह फ़ोन पढ़ेगा।", // needs native check
    setupQr: "पाठक सेटअप का QR कोड", // needs native check
    qrHint: "पाठक वाले फ़ोन पर सेटअप स्कैन खोलें। इस QR में सिर्फ़ सार्वजनिक टेम्पलेट हैं।", // needs native check
    scanSetup: "सेटअप स्कैन करें", // needs native check
    qrTooLarge: "चुने गए टेम्पलेट एक QR के लिए बहुत ज़्यादा हैं। कम टेम्पलेट चुनें।", // needs native check
    noTemplates: "पहले लाइब्रेरी ताज़ा करें, फिर पुष्टि वाला टेम्पलेट चुनें।", // needs native check
    chooseTemplates: "वे बैंक और वॉलेट जिन्हें यह फ़ोन पढ़ेगा", // needs native check
    refresh: "लाइब्रेरी ताज़ा करें", // needs native check
    openThisSetup: "यह सेटअप खोलें", // needs native check
    moreTemplates: "और टेम्पलेट", // needs native check
    connectionError: "स्थानीय एमुलेटर से संपर्क नहीं हो रहा। Auth और Firestore चालू करके फिर कोशिश करें।", // needs native check
    devConnectionError: "लोड पूरा नहीं हुआ। कनेक्शन जाँचकर फिर कोशिश करें।", // needs native check
    sampleUnavailable: "इस नमूने की ऑफ़लाइन आवाज़ इंस्टॉल नहीं है।", // needs native check
    emulatorEvidence: "एमुलेटर के परीक्षण आँकड़े, वास्तविक सेवा का प्रमाण नहीं", // needs native check
  },
  speech: {
    "pasted-message": "यह संदेश पेस्ट किया गया है। इसे भेजने वाले की पुष्टि नहीं की जा सकती।", // needs native check
    "secret-code": "गुप्त कोड। किसी को न बताएँ।", // needs native check
    "private-message": "निजी संदेश। इसे अकेले देखें।", // needs native check
    "unknown-sender": "यह सामान्य भेजने वाले से नहीं आया है।", // needs native check
    "money-left": "आपके खाते से पैसे निकले।", // needs native check
    "money-in": "आपके खाते में पैसे आए।", // needs native check
    "other-party": "दूसरा पक्ष।", // needs native check
    "failed": "लेनदेन असफल रहा।", // needs native check
    "reversal": "लेनदेन वापस किया गया।", // needs native check
    "fee-charged": "शुल्क लिया गया।", // needs native check
    "balance-mismatch": "शेष राशि पिछले संदेश से मेल नहीं खाती।", // needs native check
    "token-private": "निजी टोकन संदेश।", // needs native check
    "tariff-note": "सार्वजनिक शुल्क की जानकारी उपलब्ध है।", // needs native check
  },
} satisfies Locale;
