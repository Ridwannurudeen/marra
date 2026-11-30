import type { Locale } from './en';

export const sw = {
  ui: {
    getAndroidApp: "Pata programu ya Android", // needs native check
    downloadAndroid: "Pakua kwa Android", // needs native check
    androidInstallNote: "Android 8 au mpya zaidi. Sakinisha nje ya Play Store.", // needs native check
    releaseDetails: "Maelezo ya toleo na checksum", // needs native check
    howItWorks: "Jinsi inavyofanya kazi", // needs native check
    howTeach: "Simu yenye Gemini Nano hujifunza muundo wa arifa ya pesa kwenye simu hiyo. Ujumbe hautoki kwenye simu.", // needs native check
    howConfirm: "Akaunti ya pili, tofauti ya Google huthibitisha muundo huo kabla ya kushirikiwa.", // needs native check
    howRead: "Baada ya kusanidiwa, hata simu ya bei nafuu isiyo na AI husoma arifa zinazolingana kwa sauti, bila intaneti.", // needs native check
    sourceCode: "Msimbo chanzo", // needs native check
    unknownReview: "Angalia maelezo", // needs native check
    unknownPreview: "Hakiki ombi la maelezo", // needs native check
    unknownGate: "Maelezo yatapatikana baada ya Marra kupita ukaguzi wa faragha na usahihi.", // needs native check
    unknownReady: "Ombi lina nafasi hizi tupu, lugha yako na kitambulisho cha ombi cha matumizi ya mara moja. Linaweza kushughulikiwa kwenye kifaa hiki au kwenye seva ya mtandaoni. Taarifa halisi za ujumbe wako zinabaki hapa.", // needs native check
    unknownShape: "Ujumbe wako ukiwa na nafasi tupu", // needs native check
    unknownBytes: "Nafasi tupu zinatumia baiti {count} za UTF-8", // needs native check
    unknownNothingSent: "Hakuna kilichotumwa.", // needs native check
    unknownApprove: "Anza kutoa idhini kwa sauti", // needs native check
    unknownConsent: "Ombi lina nafasi tupu zilizoonyeshwa, lugha yako na kitambulisho cha matumizi ya mara moja. Taarifa halisi za ujumbe wako zinabaki hapa. Ombi linaweza kushughulikiwa kwenye seva ya mtandaoni. Sema ndiyo ili kulituma, au hapana ili kulihifadhi kwa faragha.", // needs native check
    unknownYes: "ndiyo", // needs native check
    unknownListening: "Sikiliza ombi, kisha ujibu kwa sauti.", // needs native check
    unknownDenied: "Idhini ya sauti haikupatikana. Hakuna kilichotumwa. Sauti na kifurushi cha kutambua usemi bila intaneti vinahitaji kuwa vimesakinishwa kwa lugha hii.", // needs native check
    unknownRequesting: "Maelezo yanaandaliwa…", // needs native check
    unknownNoResult: "Hakuna maelezo yaliyopatikana kwa ombi hili.", // needs native check
    unknownUnconfirmed: "Maelezo ambayo hayajathibitishwa", // needs native check
    unknownCheckOriginal: "Angalia ujumbe wa awali. Maelezo haya hayawezi kuthibitisha mtumaji au taarifa za ujumbe.", // needs native check
    unknownKind: "Maana inayowezekana", // needs native check
    unknownLoan: "Malipo ya mkopo yanayodaiwa", // needs native check
    unknownToken: "Ujumbe wa tokeni", // needs native check
    unknownOtherKind: "Maana haieleweki", // needs native check
    unknownLocalFields: "Taarifa zinazoweza kuendana na ujumbe kwenye kifaa hiki", // needs native check
    unknownNoFields: "Hakuna taarifa zilizoweza kulinganishwa na ujumbe wako.", // needs native check
    unknownOnDevice: "Yameshughulikiwa kwenye kifaa hiki", // needs native check
    unknownInCloud: "Yameshughulikiwa kwenye seva ya mtandaoni", // needs native check
    cancel: "Ghairi", // needs native check
    slotAmount: "Kiasi", // needs native check
    slotBalance: "Salio", // needs native check
    slotCurrency: "Sarafu", // needs native check
    slotParty: "Mhusika mwingine", // needs native check
    slotDate: "Tarehe", // needs native check
    slotReference: "Kumbukumbu", // needs native check
    slotAccount: "Akaunti", // needs native check
    slotHolder: "Mwenye akaunti", // needs native check
    slotTime: "Saa", // needs native check
    slotFee: "Ada", // needs native check
    slotAvailable: "Salio linalopatikana", // needs native check
    slotPhone: "Simu", // needs native check
    slotBranch: "Tawi", // needs native check
    slotOther: "Taarifa nyingine", // needs native check
    startRetiredQuorum: "Anza uthibitisho mpya wa pamoja", // needs native check
    templateRetired: "Imeondolewa; inahitaji Admin au idadi ya kutosha ya wathibitishaji kuiridhia tena", // needs native check
    adminRetired: "Imeondolewa na Admin. Admin lazima airejeshe kabla ya wewe kujiunga.", // needs native check
    readingSuspended: "Usomaji umesitishwa", // needs native check
    storageBlockedTitle: "Hifadhi imezuiwa", // needs native check
    storageBlocked: "Hifadhi imezuiwa. Ruhusu tovuti kuhifadhi data, kisha ujaribu tena.", // needs native check
    resyncRequired: "Changanua tena msimbo wa usanidi wa msaidizi. Usanidi huu uliohifadhiwa hauwezi kutumika.", // needs native check
    templatesSuspended: "Vimesitishwa", // needs native check
    templatesQuarantined: "Havitumiki", // needs native check
    templatesUnchecked: "Havijakaguliwa", // needs native check
    reader: "Msomaji", // needs native check
    replay: "Sikiliza tena", // needs native check
    back: "Rudi", // needs native check
    languages: "Lugha", // needs native check
    offline: "Bila intaneti", // needs native check
    inputTitle: "Bandika arifa", // needs native check
    readAlert: "Fungua usomaji", // needs native check
    original: "Ujumbe asili · kwenye simu hii", // needs native check
    unknown: "Mtumaji hajathibitishwa", // needs native check
    readerReady: "Tayari.", // needs native check
    secret: "Msimbo wa siri. Usimwambie mtu.", // needs native check
    privateMessage: "Ujumbe binafsi", // needs native check
    audioFallback: "Sauti iliyohifadhiwa haipatikani. Simu hii inahitaji sauti iliyosakinishwa inayofanya kazi bila intaneti.", // needs native check
    badQr: "Huu si msimbo wa QR wa Marra unaokubalika. Mwombe msaidizi mwingine.", // needs native check
    balanceWarning: "Salio halilingani na ujumbe uliotangulia.", // needs native check
    errorTitle: "Haikukamilika", // needs native check
    importSetup: "Hifadhi kwenye simu hii", // needs native check
    inputIntro: "Unabaki kwenye simu hii.", // needs native check
    invalidInput: "Kagua ulichoingiza na ujaribu tena.", // needs native check
    lastSync: "Mara ya mwisho mtandaoni", // needs native check
    localReading: "Onyesho binafsi", // needs native check
    neverSynced: "Bado haijaunganishwa mtandaoni", // needs native check
    noLiveRevocation: "Usomaji ukiondolewa, simu hii itajua itakapounganishwa tena na intaneti.", // needs native check
    noMatch: "Hakuna kiolezo kinacholingana", // needs native check
    offlineStored: "Violezo vimehifadhiwa kwenye simu hii.", // needs native check
    online: "Kwenye simu hii", // needs native check
    openReader: "Fungua msomaji", // needs native check
    pasteLabel: "Arifa", // needs native check
    playing: "Inasomwa kwenye simu hii", // needs native check
    practiceNotice: "Data za mazoezi", // needs native check
    privacyText: "Arifa zinabaki kwenye kifaa hiki. Violezo vya umma na lugha ulizochagua huhifadhiwa hapa. Kushiriki kunahitaji idhini yako. Masasisho huja ukipata intaneti tena.", // needs native check
    privacyTitle: "Faragha", // needs native check
    privateResult: "Usomaji binafsi", // needs native check
    qrIntro: "Changanua QR kwenye skrini ya msaidizi.", // needs native check
    qrText: "Bandika kiungo badala yake", // needs native check
    qrTitle: "Changanua msimbo wa msaidizi", // needs native check
    readerEmpty: "Marra iko tayari. Nitasoma ujumbe wako wa pesa kwa sauti.", // needs native check
    requestFailed: "Ombi limekataliwa. Ulichoingiza bado kiko hapa.", // needs native check
    reviewSetup: "Kagua usanidi", // needs native check
    setupSaved: "Tayari bila intaneti", // needs native check
    setupTitle: "Sanidi simu", // needs native check
    shareFailed: "Arifa iliyoshirikiwa haikupokelewa. Ibandike hapa isomwe.", // needs native check
    speechUnavailable: "Hakuna sauti ya lugha hii ya kutumia bila intaneti. Mwombe msaidizi aisakinishe.", // needs native check
    startCamera: "Fungua kamera", // needs native check
    stopCamera: "Funga kamera", // needs native check
    templateSelected: "kiolezo kimechaguliwa", // needs native check
    templatesSelected: "violezo vimechaguliwa", // needs native check
    moneyIn: "Pesa zimeingia", // needs native check
    moneyOut: "Pesa zimetoka", // needs native check
    fee: "Ada imetozwa", // needs native check
    failed: "Muamala umeshindwa", // needs native check
    reversal: "Pesa zimerudishwa", // needs native check
    repeat: "Tena", // needs native check
    pasted: "Ujumbe uliobandikwa", // needs native check
    hearIt: "Sikiliza", // needs native check
    hearAgain: "Sikiliza tena", // needs native check
    readySpeech: "Marra iko tayari. Nitasoma ujumbe wako wa pesa kwa sauti.", // needs native check
    repeatSpeech: "Ujumbe huu umefika tena.", // needs native check
    pasteCaveat: "Ujumbe uliobandikwa hauna mtumaji, kwa hiyo Marra itausoma lakini haiwezi kusema nani aliutuma.", // needs native check
    usePracticeAlert: "Tumia arifa ya mazoezi", // needs native check
    shownLocally: "Inaonyeshwa kwenye simu hii pekee", // needs native check
    soundEnabled: "Cheza sauti za ujumbe", // needs native check
    cannotSpeak: "Haiwezi kuzungumza", // needs native check
    privacyLocal: "Vinabaki hapa: arifa asili, thamani na usomaji binafsi.", // needs native check
    privacyShared: "Hutoka tu kwa idhini yako: alama ya hash, taarifa za akaunti na violezo vilivyokaguliwa vyenye aina za nafasi tupu.", // needs native check
    privacyOffline: "Huhifadhiwa hapa: violezo vya umma, lugha ulizochagua na sauti za bila intaneti. Masasisho hufika simu ikipata intaneti.", // needs native check
    showFullscreen: "Onyesha skrini nzima", // needs native check
    fullscreenQrHint: "Kwenye simu nyingine, fungua kichanganuzi na uelekeze kamera hapa.", // needs native check
    scanTitle: "Changanua msimbo wa msaidizi", // needs native check
    previewTitle: "Karibu tayari", // needs native check
    previewLanguage: "Lugha", // needs native check
    previewTemplates: "Violezo", // needs native check
    previewTest: "Sikiliza mfano", // needs native check
    setupStepLanguage: "Chagua lugha", // needs native check
    setupStepTemplates: "Benki na pochi ambazo simu hii itasoma", // needs native check
    setupStepScan: "Changanua kwa simu nyingine", // needs native check
    scanSetupHelp: "Fungua kamera na uielekeze kwenye msimbo wa msaidizi.", // needs native check
    previewIntro: "Kagua lugha na violezo kabla ya kuvihifadhi kwenye simu hii.", // needs native check
    modelPresent: "API ya modeli ya kwenye kifaa imegunduliwa", // needs native check
    modelAbsent: "API ya modeli ya kwenye kifaa haijagunduliwa", // needs native check
    readHere: "Imesomwa hapa", // needs native check
    modelCallsHere: "Miito ya modeli hapa", // needs native check
    noLineage: "Nakala hii ya bila intaneti haina akaunti za waliofundisha wala tarehe ya uthibitisho.", // needs native check
    proof: "Uthibitisho", // needs native check
    close: "Funga", // needs native check
    privacyNever: "Kamwe: arifa asili na thamani binafsi hazitumwi kwa modeli ya wingu.", // needs native check
    fullPolicy: "Sera kamili ya faragha", // needs native check
    generateQr: "Tengeneza QR ya usanidi", // needs native check
    moreLanguages: "Lugha zaidi", // needs native check
    chooseLanguage: "Lugha ya msomaji", // needs native check
    englishIncluded: "Kiingereza hujumuishwa kila wakati.", // needs native check
    savedCount: "violezo vimehifadhiwa", // needs native check
    balanceCaution: "Salio halilingani", // needs native check
    setupIntro: "Chagua lugha na benki na pochi ambazo simu hii itasoma.", // needs native check
    setupQr: "Msimbo wa QR wa usanidi wa msomaji", // needs native check
    qrHint: "Kwenye simu ya msomaji, fungua kichanganuzi cha usanidi. QR hii ina violezo vya umma pekee.", // needs native check
    scanSetup: "Changanua usanidi", // needs native check
    qrTooLarge: "Umechagua violezo vingi mno kwa QR moja. Punguza idadi yake.", // needs native check
    noTemplates: "Sasisha maktaba kwanza, kisha uchague kiolezo kilichothibitishwa.", // needs native check
    chooseTemplates: "Benki na pochi ambazo simu hii itasoma", // needs native check
    refresh: "Sasisha maktaba", // needs native check
    openThisSetup: "Fungua usanidi huu", // needs native check
    moreTemplates: "Violezo zaidi", // needs native check
    connectionError: "Haiwezi kufikia viigaji vya ndani. Anzisha Auth na Firestore kisha ujaribu tena.", // needs native check
    devConnectionError: "Upakiaji haukukamilika. Kagua muunganisho wako na ujaribu tena.", // needs native check
    sampleUnavailable: "Hakuna sauti ya bila intaneti iliyosakinishwa kwa mfano huu.", // needs native check
    emulatorEvidence: "Data za majaribio ya kiigaji, si uthibitisho wa matumizi halisi", // needs native check
  },
  speech: {
    "pasted-message": "Ujumbe huu ulibandikwa. Mtumaji wake hawezi kuthibitishwa.", // needs native check
    "secret-code": "Msimbo wa siri. Usimwambie mtu.", // needs native check
    "private-message": "Ujumbe binafsi. Uangalie kwa faragha.", // needs native check
    "unknown-sender": "Huu haukutoka kwa mtumaji wa kawaida.", // needs native check
    "money-left": "Pesa zimetoka kwenye akaunti yako.", // needs native check
    "money-in": "Pesa zimeingia kwenye akaunti yako.", // needs native check
    "other-party": "Mhusika mwingine.", // needs native check
    "failed": "Muamala umeshindwa.", // needs native check
    "reversal": "Muamala umerejeshwa.", // needs native check
    "fee-charged": "Ada imetozwa.", // needs native check
    "balance-mismatch": "Salio halilingani na ujumbe uliotangulia.", // needs native check
    "token-private": "Ujumbe wa tokeni binafsi.", // needs native check
    "tariff-note": "Maelezo ya ada za umma yanapatikana.", // needs native check
  },
} satisfies Locale;
