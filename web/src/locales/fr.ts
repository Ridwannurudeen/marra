import type { Locale } from './en';

export const fr = {
  ui: {
    getAndroidApp: "Obtenir l’application Android", // needs native check
    downloadAndroid: "Télécharger pour Android", // needs native check
    androidInstallNote: "Android 8 ou plus récent. Installation hors du Play Store.", // needs native check
    releaseDetails: "Détails de la version et somme de contrôle", // needs native check
    howItWorks: "Comment ça marche", // needs native check
    howTeach: "Un téléphone avec Gemini Nano apprend la forme d’une alerte de paiement sur le téléphone. Le message n’en sort jamais.", // needs native check
    howConfirm: "Un deuxième compte Google distinct confirme la même forme avant son partage.", // needs native check
    howRead: "Une fois configuré, même un téléphone bon marché sans IA lit les alertes correspondantes à voix haute, hors ligne.", // needs native check
    sourceCode: "Code source", // needs native check
    firstStepTitle: "Écoutez vos alertes de paiement", // needs native check
    firstStepIntro: "Marra lit à voix haute les messages des banques et des portefeuilles mobiles. Vos messages restent sur cet appareil.", // needs native check
    tryPracticeAlert: "Essayer une alerte fictive", // needs native check
    firstStepPractice: "Le même exemple à chaque essai. Fonctionne hors ligne, sans IA.", // needs native check
    setUpReader: "Configurer un lecteur", // needs native check
    clearLocalData: "Effacer les données locales", // needs native check
    clearConfirmTitle: "Effacer les données locales ?", // needs native check
    clearConfirmText: "Marra effacera la configuration du lecteur, les modèles, les fichiers audio, les réglages et les données de connexion de ce navigateur. Vous devrez configurer le lecteur à nouveau.", // needs native check
    clearInProgress: "Effacement des données locales…", // needs native check
    clearBlocked: "Fermez les autres onglets Marra pour terminer l’effacement. Cette page continuera dès leur fermeture.", // needs native check
    clearFailed: "Impossible de terminer l’effacement des données locales. Réessayez.", // needs native check
    clearRetry: "Réessayer", // needs native check
    clearReconnect: "Les données locales ont été effacées. Reconnectez-vous à Internet pour rouvrir Marra.", // needs native check
    clearReopen: "Ouvrir Marra", // needs native check
    unknownReview: "Examiner l’explication", // needs native check
    unknownPreview: "Aperçu de l’explication", // needs native check
    unknownGate: "Les explications seront disponibles quand Marra aura réussi ses contrôles de confidentialité et d’exactitude.", // needs native check
    unknownReady: "La demande contient ces cases vides, votre langue et un identifiant à usage unique. Elle peut être traitée sur cet appareil ou dans le cloud. Les valeurs de votre alerte restent ici.", // needs native check
    unknownShape: "Votre alerte avec des cases vides", // needs native check
    unknownBytes: "{count} octets UTF-8 pour les cases vides", // needs native check
    unknownNothingSent: "Rien n’a été envoyé.", // needs native check
    unknownApprove: "Donner mon accord à voix haute", // needs native check
    unknownConsent: "La demande contient les cases vides affichées, votre langue et un identifiant à usage unique. Les valeurs de votre alerte restent ici. La demande peut être traitée dans le cloud. Dites oui pour l’envoyer ou non pour la garder privée.", // needs native check
    unknownYes: "oui", // needs native check
    unknownListening: "Écoutez la demande, puis répondez à voix haute.", // needs native check
    unknownDenied: "Aucun accord vocal reçu. Rien n’a été envoyé. Une voix et un module de reconnaissance vocale hors ligne doivent être installés pour cette langue.", // needs native check
    unknownRequesting: "Explication en cours…", // needs native check
    unknownNoResult: "Aucune explication n’est disponible pour cette demande.", // needs native check
    unknownUnconfirmed: "Explication non confirmée", // needs native check
    unknownCheckOriginal: "Vérifiez l’alerte originale. Cette explication ne permet de vérifier ni l’expéditeur ni les détails.", // needs native check
    unknownKind: "Sens possible", // needs native check
    unknownLoan: "Échéance de prêt", // needs native check
    unknownToken: "Message contenant un jeton", // needs native check
    unknownOtherKind: "Sens incertain", // needs native check
    unknownLocalFields: "Détails possibles repérés sur cet appareil", // needs native check
    unknownNoFields: "Aucun détail n’a pu être associé à votre alerte.", // needs native check
    unknownOnDevice: "Traitée sur cet appareil", // needs native check
    unknownInCloud: "Traitée dans le cloud", // needs native check
    cancel: "Annuler", // needs native check
    slotAmount: "Montant", // needs native check
    slotBalance: "Solde", // needs native check
    slotCurrency: "Devise", // needs native check
    slotParty: "Autre partie", // needs native check
    slotDate: "Date", // needs native check
    slotReference: "Référence", // needs native check
    slotAccount: "Compte", // needs native check
    slotHolder: "Titulaire du compte", // needs native check
    slotTime: "Heure", // needs native check
    slotFee: "Frais", // needs native check
    slotAvailable: "Solde disponible", // needs native check
    slotPhone: "Téléphone", // needs native check
    slotBranch: "Agence", // needs native check
    slotOther: "Autres détails", // needs native check
    startRetiredQuorum: "Commencer un nouveau quorum", // needs native check
    templateRetired: "Retiré ; un Admin ou un quorum doit rétablir la confiance", // needs native check
    adminRetired: "Retiré par un Admin. Un Admin doit le rétablir avant que vous puissiez le rejoindre.", // needs native check
    readingSuspended: "Lecture suspendue", // needs native check
    storageBlockedTitle: "Stockage bloqué", // needs native check
    storageBlocked: "Le stockage est bloqué. Autorisez le stockage pour ce site, puis réessayez.", // needs native check
    resyncRequired: "Scannez à nouveau le code de configuration de la personne qui vous aide. Cette configuration enregistrée ne peut pas être utilisée.", // needs native check
    templatesSuspended: "En pause", // needs native check
    templatesQuarantined: "Inactifs", // needs native check
    templatesUnchecked: "Non contrôlés", // needs native check
    reader: "Lecteur", // needs native check
    replay: "Réécouter", // needs native check
    back: "Retour", // needs native check
    languages: "Langues", // needs native check
    offline: "Hors ligne", // needs native check
    inputTitle: "Coller une alerte", // needs native check
    readAlert: "Ouvrir la lecture", // needs native check
    original: "Alerte originale · sur ce téléphone", // needs native check
    unknown: "Expéditeur non vérifié", // needs native check
    readerReady: "Prêt.", // needs native check
    secret: "Code secret. Ne le partagez pas.", // needs native check
    privateMessage: "Message privé", // needs native check
    audioFallback: "L’audio enregistré est indisponible. Ce téléphone a besoin d’une voix hors ligne installée.", // needs native check
    badQr: "Ce code QR de configuration Marra n’est pas reconnu. Demandez-en un nouveau à la personne qui vous aide.", // needs native check
    balanceWarning: "Le solde ne correspond pas à l’alerte précédente.", // needs native check
    errorTitle: "Impossible de terminer", // needs native check
    importSetup: "Enregistrer sur ce téléphone", // needs native check
    inputIntro: "Elle reste sur ce téléphone.", // needs native check
    invalidInput: "Vérifiez la saisie et réessayez.", // needs native check
    lastSync: "Dernière connexion", // needs native check
    localReading: "Affichage privé", // needs native check
    neverSynced: "Pas encore connecté", // needs native check
    noLiveRevocation: "Si une lecture est retirée, ce téléphone l’apprendra à sa prochaine connexion.", // needs native check
    noMatch: "Aucun modèle correspondant", // needs native check
    offlineStored: "Les modèles sont enregistrés sur ce téléphone.", // needs native check
    online: "Sur ce téléphone", // needs native check
    openReader: "Ouvrir le lecteur", // needs native check
    pasteLabel: "Alerte", // needs native check
    playing: "Lecture sur ce téléphone", // needs native check
    practiceNotice: "Données d’essai", // needs native check
    privacyText: "Les alertes restent sur cet appareil. Les modèles publics et les langues choisies sont enregistrés ici. Le partage nécessite votre accord. Les mises à jour arrivent à la prochaine connexion.", // needs native check
    privacyTitle: "Confidentialité", // needs native check
    privateResult: "Lecture privée", // needs native check
    qrIntro: "Scannez le code QR sur l’écran de la personne qui vous aide.", // needs native check
    qrText: "Coller un lien à la place", // needs native check
    qrTitle: "Scanner le code de la personne qui vous aide", // needs native check
    readerEmpty: "Marra est prêt. Je lirai vos messages d’argent à voix haute.", // needs native check
    requestFailed: "L’opération a été refusée. Votre saisie est toujours ici.", // needs native check
    reviewSetup: "Vérifier la configuration", // needs native check
    setupSaved: "Prêt hors ligne", // needs native check
    setupTitle: "Configurer un téléphone", // needs native check
    shareFailed: "L’alerte partagée n’a pas été reçue. Collez-la ici pour la lire.", // needs native check
    speechUnavailable: "Aucune voix hors ligne n’est installée pour cette langue. Demandez de l’aide pour en installer une.", // needs native check
    startCamera: "Ouvrir la caméra", // needs native check
    stopCamera: "Fermer la caméra", // needs native check
    templateSelected: "modèle sélectionné", // needs native check
    templatesSelected: "modèles sélectionnés", // needs native check
    moneyIn: "Argent reçu", // needs native check
    moneyOut: "Argent sorti", // needs native check
    fee: "Frais prélevés", // needs native check
    failed: "Transaction échouée", // needs native check
    reversal: "Argent restitué", // needs native check
    repeat: "À nouveau", // needs native check
    pasted: "Message collé", // needs native check
    hearIt: "Écouter", // needs native check
    hearAgain: "Réécouter", // needs native check
    readySpeech: "Marra est prêt. Je lirai vos messages d’argent à voix haute.", // needs native check
    repeatSpeech: "Ce message est arrivé à nouveau.", // needs native check
    pasteCaveat: "Un message collé n’a pas d’expéditeur. Marra peut le lire, mais ne peut pas dire qui l’a envoyé.", // needs native check
    usePracticeAlert: "Utiliser une alerte d’essai", // needs native check
    shownLocally: "Affiché uniquement sur ce téléphone", // needs native check
    soundEnabled: "Activer les sons des messages", // needs native check
    cannotSpeak: "Lecture vocale impossible", // needs native check
    privacyLocal: "Restent sur cet appareil : alertes originales, valeurs et lectures privées.", // needs native check
    privacyShared: "Partent uniquement avec votre accord : empreinte, métadonnées du compte et modèles vérifiés avec types de champs vides.", // needs native check
    privacyOffline: "Enregistrés ici : modèles publics, langues choisies et voix hors ligne. Les mises à jour arrivent quand ce téléphone est connecté.", // needs native check
    showFullscreen: "Afficher en plein écran", // needs native check
    fullscreenQrHint: "Sur l’autre téléphone, ouvrez le scanner et pointez la caméra ici.", // needs native check
    scanTitle: "Scanner le code de la personne qui vous aide", // needs native check
    previewTitle: "Presque prêt", // needs native check
    previewLanguage: "Langue", // needs native check
    previewTemplates: "Modèles", // needs native check
    previewTest: "Écouter un exemple", // needs native check
    setupStepLanguage: "Choisir une langue", // needs native check
    setupStepTemplates: "Banques et portefeuilles que ce téléphone lira", // needs native check
    setupStepScan: "Scanner avec l’autre téléphone", // needs native check
    scanSetupHelp: "Ouvrez la caméra et pointez-la sur le code de la personne qui vous aide.", // needs native check
    previewIntro: "Vérifiez la langue et les modèles avant de les enregistrer sur ce téléphone.", // needs native check
    modelPresent: "API de modèle sur l’appareil détectée", // needs native check
    modelAbsent: "Aucune API de modèle sur l’appareil détectée", // needs native check
    readHere: "Lu ici", // needs native check
    modelCallsHere: "Appels au modèle ici", // needs native check
    noLineage: "Cette copie hors ligne ne contient ni les comptes ayant enseigné le modèle ni la date de confirmation.", // needs native check
    proof: "Preuve", // needs native check
    close: "Fermer", // needs native check
    privacyNever: "Jamais : les alertes originales et les valeurs personnelles ne sont envoyées à un modèle dans le cloud.", // needs native check
    fullPolicy: "Politique de confidentialité complète", // needs native check
    generateQr: "Créer le QR de configuration", // needs native check
    moreLanguages: "Autres langues", // needs native check
    chooseLanguage: "Langue du lecteur", // needs native check
    englishIncluded: "L’anglais est toujours inclus.", // needs native check
    savedCount: "modèles enregistrés", // needs native check
    balanceCaution: "Le solde ne correspond pas", // needs native check
    setupIntro: "Choisissez une langue ainsi que les banques et portefeuilles que ce téléphone lira.", // needs native check
    setupQr: "Code QR de configuration du lecteur", // needs native check
    qrHint: "Sur le téléphone du lecteur, ouvrez le scanner de configuration. Ce QR contient uniquement des modèles publics.", // needs native check
    scanSetup: "Scanner la configuration", // needs native check
    qrTooLarge: "Cette sélection est trop grande pour un seul QR. Choisissez moins de modèles.", // needs native check
    noTemplates: "Actualisez d’abord la bibliothèque, puis choisissez un modèle confirmé.", // needs native check
    chooseTemplates: "Banques et portefeuilles que ce téléphone lira", // needs native check
    refresh: "Actualiser la bibliothèque", // needs native check
    openThisSetup: "Ouvrir cette configuration", // needs native check
    moreTemplates: "Autres modèles", // needs native check
    connectionError: "Impossible de joindre les émulateurs locaux. Démarrez Auth et Firestore, puis réessayez.", // needs native check
    devConnectionError: "Le chargement n’a pas abouti. Vérifiez votre connexion et réessayez.", // needs native check
    sampleUnavailable: "Aucune voix hors ligne n’est installée pour cet exemple.", // needs native check
    emulatorEvidence: "Données de test de l’émulateur, pas une preuve de production", // needs native check
  },
  speech: {
    "pasted-message": "Ce message a été collé. Son expéditeur ne peut pas être vérifié.", // needs native check
    "secret-code": "Code secret. Ne le partagez pas.", // needs native check
    "private-message": "Message privé. Consultez-le en privé.", // needs native check
    "unknown-sender": "Ce message ne vient pas de l’expéditeur habituel.", // needs native check
    "money-left": "De l’argent est sorti de votre compte.", // needs native check
    "money-in": "De l’argent est entré sur votre compte.", // needs native check
    "other-party": "L’autre personne.", // needs native check
    "failed": "La transaction a échoué.", // needs native check
    "reversal": "Une transaction a été annulée.", // needs native check
    "fee-charged": "Des frais ont été prélevés.", // needs native check
    "balance-mismatch": "Le solde ne correspond pas à l’alerte précédente.", // needs native check
    "token-private": "Message de jeton privé.", // needs native check
    "tariff-note": "Une note du tarif public est disponible.", // needs native check
  },
} satisfies Locale;
