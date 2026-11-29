// Generated from engine/numbers/*.json by engine/scripts/generate-numbers.mjs.
export const NUMBER_RULES = {
  "en": {
    "version": "NUMBERS-A",
    "language": "en",
    "units": [
      "zero",
      "one",
      "two",
      "three",
      "four",
      "five",
      "six",
      "seven",
      "eight",
      "nine",
      "ten",
      "eleven",
      "twelve",
      "thirteen",
      "fourteen",
      "fifteen",
      "sixteen",
      "seventeen",
      "eighteen",
      "nineteen"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "ninety",
        "join": "-"
      },
      {
        "value": 80,
        "base": 80,
        "words": "eighty",
        "join": "-"
      },
      {
        "value": 70,
        "base": 70,
        "words": "seventy",
        "join": "-"
      },
      {
        "value": 60,
        "base": 60,
        "words": "sixty",
        "join": "-"
      },
      {
        "value": 50,
        "base": 50,
        "words": "fifty",
        "join": "-"
      },
      {
        "value": 40,
        "base": 40,
        "words": "forty",
        "join": "-"
      },
      {
        "value": 30,
        "base": 30,
        "words": "thirty",
        "join": "-"
      },
      {
        "value": 20,
        "base": 20,
        "words": "twenty",
        "join": "-"
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "billion",
        "plural": "billion",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "million",
        "plural": "million",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "thousand",
        "plural": "thousand",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "hundred",
        "plural": "hundred",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " and ",
      "order": "number-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "Nigerian naira",
          "Nigerian nairas"
        ],
        "minor": [
          "kobo",
          "kobo"
        ]
      },
      "KES": {
        "major": [
          "Kenyan shilling",
          "Kenyan shillings"
        ],
        "minor": [
          "cent",
          "cents"
        ]
      },
      "TZS": {
        "major": [
          "Tanzanian shilling",
          "Tanzanian shillings"
        ],
        "minor": [
          "cent",
          "cents"
        ]
      },
      "INR": {
        "major": [
          "Indian rupee",
          "Indian rupees"
        ],
        "minor": [
          "paisa",
          "paise"
        ]
      },
      "USD": {
        "major": [
          "US dollar",
          "US dollars"
        ],
        "minor": [
          "cent",
          "cents"
        ]
      },
      "EUR": {
        "major": [
          "euro",
          "euros"
        ],
        "minor": [
          "cent",
          "cents"
        ]
      },
      "GBP": {
        "major": [
          "British pound",
          "British pounds"
        ],
        "minor": [
          "penny",
          "pence"
        ]
      },
      "ZMW": {
        "major": [
          "Zambian kwacha",
          "Zambian kwachas"
        ],
        "minor": [
          "ngwee",
          "ngwee"
        ]
      },
      "XOF": {
        "major": [
          "West African CFA franc",
          "West African CFA francs"
        ],
        "minor": [
          "",
          ""
        ]
      },
      "MZN": {
        "major": [
          "Mozambican metical",
          "Mozambican meticals"
        ],
        "minor": [
          "centavo",
          "centavos"
        ]
      },
      "IDR": {
        "major": [
          "Indonesian rupiah",
          "Indonesian rupiahs"
        ],
        "minor": [
          "sen",
          "sen"
        ]
      },
      "SAR": {
        "major": [
          "Saudi riyal",
          "Saudi riyals"
        ],
        "minor": [
          "halala",
          "halalas"
        ]
      },
      "GHS": {
        "major": [
          "Ghanaian cedi",
          "Ghanaian cedis"
        ],
        "minor": [
          "pesewa",
          "pesewas"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "note": "Short-scale integers, no and inside a number, hyphenated tens. Currency major names follow CLDR; non-English minor names remain loanwords. Native approval of joined audio is pending. P1 MZN/IDR/SAR/GHS names use CLDR where available and named foreign-unit loanwords otherwise; these joined amounts and loanword transliterations remain pending native review.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/en.txt",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/en.xml",
        "https://www.cbn.gov.ng/currency/historycur.html",
        "https://www.boz.zm/currency/overview",
        "https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=3158",
        "https://www.bot.go.tz/Currency?lang=en",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.bog.gov.gh/wp-content/uploads/2019/09/bank-of-ghana-act-2002-act-612.pdf"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "fr": {
    "version": "NUMBERS-A",
    "language": "fr",
    "units": [
      "zéro",
      "un",
      "deux",
      "trois",
      "quatre",
      "cinq",
      "six",
      "sept",
      "huit",
      "neuf",
      "dix",
      "onze",
      "douze",
      "treize",
      "quatorze",
      "quinze",
      "seize",
      "dix-sept",
      "dix-huit",
      "dix-neuf"
    ],
    "tens": [
      {
        "value": 90,
        "base": 80,
        "words": "quatre-vingt",
        "join": "-"
      },
      {
        "value": 80,
        "base": 80,
        "words": "quatre-vingt",
        "join": "-",
        "exactWords": "quatre-vingts"
      },
      {
        "value": 70,
        "base": 60,
        "words": "soixante",
        "join": "-",
        "unitJoins": {
          "11": " et "
        }
      },
      {
        "value": 60,
        "base": 60,
        "words": "soixante",
        "join": "-",
        "unitJoins": {
          "1": " et "
        }
      },
      {
        "value": 50,
        "base": 50,
        "words": "cinquante",
        "join": "-",
        "unitJoins": {
          "1": " et "
        }
      },
      {
        "value": 40,
        "base": 40,
        "words": "quarante",
        "join": "-",
        "unitJoins": {
          "1": " et "
        }
      },
      {
        "value": 30,
        "base": 30,
        "words": "trente",
        "join": "-",
        "unitJoins": {
          "1": " et "
        }
      },
      {
        "value": 20,
        "base": 20,
        "words": "vingt",
        "join": "-",
        "unitJoins": {
          "1": " et "
        }
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "milliard",
        "plural": "milliards",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "million",
        "plural": "millions",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "mille",
        "plural": "mille",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": false
      },
      {
        "value": 100,
        "singular": "cent",
        "plural": "cent",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": false,
        "exactPlural": "cents"
      }
    ],
    "amount": {
      "join": " et ",
      "order": "number-first",
      "ofScale": 1000000,
      "ofJoin": " de ",
      "singularValues": [
        0,
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "naira nigérian",
          "nairas nigérians"
        ],
        "minor": [
          "kobo",
          "kobos"
        ]
      },
      "KES": {
        "major": [
          "shilling kényan",
          "shillings kényans"
        ],
        "minor": [
          "centime",
          "centimes"
        ]
      },
      "TZS": {
        "major": [
          "shilling tanzanien",
          "shillings tanzaniens"
        ],
        "minor": [
          "centime",
          "centimes"
        ]
      },
      "INR": {
        "major": [
          "roupie indienne",
          "roupies indiennes"
        ],
        "minor": [
          "paisa",
          "paise"
        ],
        "ending": [
          "un",
          "une"
        ]
      },
      "USD": {
        "major": [
          "dollar des États-Unis",
          "dollars des États-Unis"
        ],
        "minor": [
          "cent",
          "cents"
        ]
      },
      "EUR": {
        "major": [
          "euro",
          "euros"
        ],
        "minor": [
          "centime",
          "centimes"
        ]
      },
      "GBP": {
        "major": [
          "livre sterling",
          "livres sterling"
        ],
        "minor": [
          "penny",
          "pence"
        ],
        "ending": [
          "un",
          "une"
        ]
      },
      "ZMW": {
        "major": [
          "kwacha zambien",
          "kwachas zambiens"
        ],
        "minor": [
          "ngwee",
          "ngwee"
        ]
      },
      "XOF": {
        "major": [
          "franc CFA",
          "francs CFA"
        ],
        "minor": [
          "",
          ""
        ]
      },
      "MZN": {
        "major": [
          "metical mozambicain",
          "meticais mozambicains"
        ],
        "minor": [
          "centavo",
          "centavos"
        ]
      },
      "IDR": {
        "major": [
          "roupie indonésienne",
          "roupies indonésiennes"
        ],
        "minor": [
          "sen",
          "sen"
        ],
        "ending": [
          "un",
          "une"
        ]
      },
      "SAR": {
        "major": [
          "riyal saoudien",
          "riyals saoudiens"
        ],
        "minor": [
          "halala",
          "halalas"
        ]
      },
      "GHS": {
        "major": [
          "cédi ghanéen",
          "cédis ghanéens"
        ],
        "minor": [
          "pesewa",
          "pesewas"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "note": "Traditional French et uses spaces (ICU uses et hyphens). Terminal quatre-vingts and cents lose s before mille; million and milliard remain nouns. INR and GBP use feminine final une; exact million multiples take de before the currency. Native amount/audio approval remains pending. Zero and one take singular currency nouns, following the CLDR integer cardinal rule. P1 MZN/IDR/SAR/GHS names use CLDR where available and named foreign-unit loanwords otherwise; these joined amounts and loanword transliterations remain pending native review.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/fr.txt",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/fr.xml",
        "https://www.cbn.gov.ng/currency/historycur.html",
        "https://www.boz.zm/currency/overview",
        "https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=3158",
        "https://www.bot.go.tz/Currency?lang=en",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml",
        "https://vitrinelinguistique.oqlf.gouv.qc.ca/23642/la-grammaire/le-nom/nombre-des-noms-dans-certains-emplois/cas-particuliers-du-nombre-du-nom/singulier-et-pluriel-du-nom-zero",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.bog.gov.gh/wp-content/uploads/2019/09/bank-of-ghana-act-2002-act-612.pdf"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "sw": {
    "version": "NUMBERS-A",
    "language": "sw",
    "units": [
      "sifuri",
      "moja",
      "mbili",
      "tatu",
      "nne",
      "tano",
      "sita",
      "saba",
      "nane",
      "tisa"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "tisini",
        "join": " na "
      },
      {
        "value": 80,
        "base": 80,
        "words": "themanini",
        "join": " na "
      },
      {
        "value": 70,
        "base": 70,
        "words": "sabini",
        "join": " na "
      },
      {
        "value": 60,
        "base": 60,
        "words": "sitini",
        "join": " na "
      },
      {
        "value": 50,
        "base": 50,
        "words": "hamsini",
        "join": " na "
      },
      {
        "value": 40,
        "base": 40,
        "words": "arobaini",
        "join": " na "
      },
      {
        "value": 30,
        "base": 30,
        "words": "thelathini",
        "join": " na "
      },
      {
        "value": 20,
        "base": 20,
        "words": "ishirini",
        "join": " na "
      },
      {
        "value": 10,
        "base": 10,
        "words": "kumi",
        "join": " na "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "bilioni",
        "plural": "bilioni",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": ", ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "milioni",
        "plural": "milioni",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": ", ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "elfu",
        "plural": "elfu",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": ", ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "mia",
        "plural": "mia",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " na ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " na ",
      "order": "currency-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "naira",
          "naira"
        ],
        "minor": [
          "kobo",
          "kobo"
        ]
      },
      "KES": {
        "major": [
          "shilingi",
          "shilingi"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "TZS": {
        "major": [
          "shilingi",
          "shilingi"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "INR": {
        "major": [
          "rupia",
          "rupia"
        ],
        "minor": [
          "paisa",
          "paisa"
        ]
      },
      "USD": {
        "major": [
          "dola",
          "dola"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "EUR": {
        "major": [
          "yuro",
          "yuro"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "GBP": {
        "major": [
          "pauni",
          "pauni"
        ],
        "minor": [
          "peni",
          "peni"
        ]
      },
      "ZMW": {
        "major": [
          "kwacha",
          "kwacha"
        ],
        "minor": [
          "ngwee",
          "ngwee"
        ]
      },
      "XOF": {
        "major": [
          "faranga CFA",
          "faranga CFA"
        ],
        "minor": [
          "",
          ""
        ]
      },
      "MZN": {
        "major": [
          "metikali ya Msumbiji",
          "metikali za Msumbiji"
        ],
        "minor": [
          "centavo",
          "centavo"
        ]
      },
      "IDR": {
        "major": [
          "rupiah ya Indonesia",
          "rupiah za Indonesia"
        ],
        "minor": [
          "sen",
          "sen"
        ]
      },
      "SAR": {
        "major": [
          "riyal ya Saudia",
          "riyal za Saudia"
        ],
        "minor": [
          "halala",
          "halala"
        ]
      },
      "GHS": {
        "major": [
          "cedi ya Ghana",
          "cedi za Ghana"
        ],
        "minor": [
          "pesewa",
          "pesewa"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "note": "Integer words, scale-before-coefficient order, na within hundreds/tens and comma group boundaries follow ICU. Short currency nouns are used before the count; KES/TZS share shilingi. Foreign minor loanwords and joined amounts require a native review. P1 MZN/IDR/SAR/GHS names use CLDR where available and named foreign-unit loanwords otherwise; these joined amounts and loanword transliterations remain pending native review.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/sw.txt",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/sw.xml",
        "https://www.cbn.gov.ng/currency/historycur.html",
        "https://www.boz.zm/currency/overview",
        "https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=3158",
        "https://www.bot.go.tz/Currency?lang=en",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.bog.gov.gh/wp-content/uploads/2019/09/bank-of-ghana-act-2002-act-612.pdf"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "hi": {
    "version": "NUMBERS-A",
    "language": "hi",
    "units": [
      "शून्य",
      "एक",
      "दो",
      "तीन",
      "चार",
      "पाँच",
      "छह",
      "सात",
      "आठ",
      "नौ",
      "दस",
      "ग्यारह",
      "बारह",
      "तेरह",
      "चौदह",
      "पन्द्रह",
      "सोलह",
      "सत्रह",
      "अठारह",
      "उन्नीस",
      "बीस",
      "इक्कीस",
      "बाईस",
      "तेईस",
      "चौबीस",
      "पच्चीस",
      "छब्बीस",
      "सत्ताईस",
      "अट्ठाईस",
      "उनतीस",
      "तीस",
      "इकतीस",
      "बत्तीस",
      "तैंतीस",
      "चौंतीस",
      "पैंतीस",
      "छत्तीस",
      "सैंतीस",
      "अड़तीस",
      "उनतालीस",
      "चालीस",
      "इकतालीस",
      "बयालीस",
      "तैंतालीस",
      "चौवालीस",
      "पैंतालीस",
      "छियालीस",
      "सैंतालीस",
      "अड़तालीस",
      "उनचास",
      "पचास",
      "इक्यावन",
      "बावन",
      "तिरेपन",
      "चौवन",
      "पचपन",
      "छप्पन",
      "सत्तावन",
      "अट्ठावन",
      "उनसठ",
      "साठ",
      "इकसठ",
      "बासठ",
      "तिरेसठ",
      "चौंसठ",
      "पैंसठ",
      "छियासठ",
      "सड़सठ",
      "अड़सठ",
      "उनहत्तर",
      "सत्तर",
      "इकहत्तर",
      "बहत्तर",
      "तिहत्तर",
      "चौहत्तर",
      "पचहत्तर",
      "छिहत्तर",
      "सतहत्तर",
      "अठहत्तर",
      "उनासी",
      "अस्सी",
      "इक्यासी",
      "बयासी",
      "तिरासी",
      "चौरासी",
      "पचासी",
      "छियासी",
      "सत्तासी",
      "अट्ठासी",
      "नवासी",
      "नब्बे",
      "इक्यानबे",
      "बानबे",
      "तिरानबे",
      "चौरानबे",
      "पंचानबे",
      "छियानबे",
      "सत्तानबे",
      "अट्ठानबे",
      "निन्यानबे"
    ],
    "tens": [],
    "scales": [
      {
        "value": 10000000,
        "singular": "करोड़",
        "plural": "करोड़",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100000,
        "singular": "लाख",
        "plural": "लाख",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "हज़ार",
        "plural": "हज़ार",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "सौ",
        "plural": "सौ",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " और ",
      "order": "number-first",
      "singularValues": [
        0,
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "नाइरा",
          "नाइरा"
        ],
        "minor": [
          "कोबो",
          "कोबो"
        ]
      },
      "KES": {
        "major": [
          "केन्याई शिलिंग",
          "केन्याई शिलिंग"
        ],
        "minor": [
          "सेंट",
          "सेंट"
        ]
      },
      "TZS": {
        "major": [
          "तंज़ानियाई शिलिंग",
          "तंज़ानियाई शिलिंग"
        ],
        "minor": [
          "सेंट",
          "सेंट"
        ]
      },
      "INR": {
        "major": [
          "रुपया",
          "रुपए"
        ],
        "minor": [
          "पैसा",
          "पैसे"
        ]
      },
      "USD": {
        "major": [
          "यूएस डॉलर",
          "यूएस डॉलर"
        ],
        "minor": [
          "सेंट",
          "सेंट"
        ]
      },
      "EUR": {
        "major": [
          "यूरो",
          "यूरो"
        ],
        "minor": [
          "सेंट",
          "सेंट"
        ]
      },
      "GBP": {
        "major": [
          "ब्रिटिश पाउंड",
          "ब्रिटिश पाउंड"
        ],
        "minor": [
          "पेनी",
          "पेंस"
        ]
      },
      "ZMW": {
        "major": [
          "क्वाचा",
          "क्वाचा"
        ],
        "minor": [
          "न्ग्वी",
          "न्ग्वी"
        ]
      },
      "XOF": {
        "major": [
          "सीएफ़ए फ़्रैंक",
          "सीएफ़ए फ़्रैंक"
        ],
        "minor": [
          "",
          ""
        ]
      },
      "MZN": {
        "major": [
          "मोज़ाम्बिकन मेटिकल",
          "मोज़ाम्बिकन मेटिकल"
        ],
        "minor": [
          "सेंटावो",
          "सेंटावो"
        ]
      },
      "IDR": {
        "major": [
          "इंडोनेशियाई रुपिया",
          "इंडोनेशियाई रुपिये"
        ],
        "minor": [
          "सेन",
          "सेन"
        ]
      },
      "SAR": {
        "major": [
          "सउदी रियाल",
          "सउदी रियाल"
        ],
        "minor": [
          "हलाला",
          "हलाला"
        ]
      },
      "GHS": {
        "major": [
          "घानियन सेडी",
          "घानियन सेडी"
        ],
        "minor": [
          "pesewa",
          "pesewa"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "note": "Irregular 0–99 atoms follow ICU. Indian grouping uses hazaar (हज़ार), lakh (लाख), crore (करोड़), recursively expressing values above crore rather than replacing them with arab/kharab. Loanword transliterations for foreign minor units are provisional. Joined amounts require native approval. Zero and one take singular currency nouns, following the CLDR integer cardinal rule. P1 MZN/IDR/SAR/GHS names use CLDR where available and named foreign-unit loanwords otherwise; these joined amounts and loanword transliterations remain pending native review.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/hi.txt",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/hi.xml",
        "https://www.cbn.gov.ng/currency/historycur.html",
        "https://www.boz.zm/currency/overview",
        "https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=3158",
        "https://www.bot.go.tz/Currency?lang=en",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.bog.gov.gh/wp-content/uploads/2019/09/bank-of-ghana-act-2002-act-612.pdf"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "ha": {
    "version": "NUMBERS-A",
    "language": "ha",
    "units": [
      "sifiri",
      "ɗaya",
      "biyu",
      "uku",
      "huɗu",
      "biyar",
      "shida",
      "bakwai",
      "takwas",
      "tara"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "casa'in",
        "join": " da "
      },
      {
        "value": 80,
        "base": 80,
        "words": "tamanin",
        "join": " da "
      },
      {
        "value": 70,
        "base": 70,
        "words": "saba'in",
        "join": " da "
      },
      {
        "value": 60,
        "base": 60,
        "words": "sittin",
        "join": " da "
      },
      {
        "value": 50,
        "base": 50,
        "words": "hamsin",
        "join": " da "
      },
      {
        "value": 40,
        "base": 40,
        "words": "arba'in",
        "join": " da "
      },
      {
        "value": 30,
        "base": 30,
        "words": "talatin",
        "join": " da "
      },
      {
        "value": 20,
        "base": 20,
        "words": "ashirin",
        "join": " da "
      },
      {
        "value": 10,
        "base": 10,
        "words": "goma",
        "join": " sha "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "biliyan",
        "plural": "biliyan",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " da kuma ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "miliyan",
        "plural": "miliyan",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " da kuma ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "dubu",
        "plural": "dubu",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " da kuma ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "ɗari",
        "plural": "ɗari",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " da ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " da ",
      "order": "currency-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "naira",
          "naira"
        ],
        "minor": [
          "kobo",
          "kobo"
        ]
      },
      "KES": {
        "major": [
          "sulen Kenya",
          "sulen Kenya"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "TZS": {
        "major": [
          "sulen Tanzaniya",
          "sulen Tanzaniya"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "INR": {
        "major": [
          "rupee",
          "rupee"
        ],
        "minor": [
          "paisa",
          "paisa"
        ]
      },
      "USD": {
        "major": [
          "dalar Amurka",
          "dalar Amurka"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "EUR": {
        "major": [
          "yuro",
          "yuro"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "GBP": {
        "major": [
          "fam",
          "fam"
        ],
        "minor": [
          "peni",
          "peni"
        ]
      },
      "ZMW": {
        "major": [
          "kwacha",
          "kwacha"
        ],
        "minor": [
          "ngwee",
          "ngwee"
        ]
      },
      "XOF": {
        "major": [
          "sefa",
          "sefa"
        ],
        "minor": [
          "",
          ""
        ]
      },
      "MZN": {
        "major": [
          "metical na ƙasar Mozambique",
          "Metical na ƙasar Mozambique"
        ],
        "minor": [
          "centavo",
          "centavo"
        ]
      },
      "IDR": {
        "major": [
          "Rupiah na ƙasar Indonesia",
          "Rupiah na ƙasar Indonesia"
        ],
        "minor": [
          "sen",
          "sen"
        ]
      },
      "SAR": {
        "major": [
          "Riyal ɗin Saudiyya",
          "Riyal ɗin Saudiyya"
        ],
        "minor": [
          "halala",
          "halala"
        ]
      },
      "GHS": {
        "major": [
          "Sidi na Ghana",
          "Sidi na Ghana"
        ],
        "minor": [
          "pesewa",
          "pesewa"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "note": "No independent ICU spellout exists for ha. University of Wisconsin Hausa counting establishes sha teens and da composites; Hausa grammar describes descending terms and da. Hooked letters follow modern orthography. At thousand/million/billion boundaries use da kuma (and also), the reinforced nominal coordinator documented by Abdoulaye (2004, pp174-175, examples 14a-d); keep da inside sub-thousand coefficients. This careful additive reading makes 20,001 dubu ashirin da kuma ɗaya distinct from 21,000 dubu ashirin da ɗaya even without punctuation. A comma-only boundary and reversing the attested scale-first order were rejected. Applying the coordinator systematically to number groups is a deliberate disambiguating style, not a claim of native approval. The existing ɗari versus dubu ɗaya forms are unchanged. Million/billion spellings and all joined amounts remain provisional. P1 MZN/IDR/SAR/GHS names use CLDR where available and named foreign-unit loanwords otherwise; these joined amounts and loanword transliterations remain pending native review.",
      "sources": [
        "https://wisc.pb.unizin.org/lctlresources/chapter/counting/",
        "https://upload.wikimedia.org/wikipedia/commons/1/1b/A_grammar_of_the_Hausa_language_%28IA_grammarofhausala00migeiala%29.pdf",
        "https://doi.org/10.1075/tsl.58.10abd",
        "https://www.researchgate.net/publication/300848608_7_Comitative_coordinating_and_inclusory_constructions_in_Hausa",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ha.xml",
        "https://www.cbn.gov.ng/currency/historycur.html",
        "https://www.boz.zm/currency/overview",
        "https://www.rbi.org.in/commonman/english/scripts/FAQs.aspx?Id=3158",
        "https://www.bot.go.tz/Currency?lang=en",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.bog.gov.gh/wp-content/uploads/2019/09/bank-of-ghana-act-2002-act-612.pdf"
      ]
    }
  },
  "ny": {
    "version": "NUMBERS-A",
    "language": "ny",
    "units": [
      "ziro",
      "imodzi",
      "ziwiri",
      "zitatu",
      "zinayi",
      "zisanu",
      "zisanu ndi imodzi",
      "zisanu ndi ziwiri",
      "zisanu ndi zitatu",
      "zisanu ndi zinayi"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "makumi asanu ndi anayi",
        "join": " ndi mphambu "
      },
      {
        "value": 80,
        "base": 80,
        "words": "makumi asanu ndi atatu",
        "join": " ndi mphambu "
      },
      {
        "value": 70,
        "base": 70,
        "words": "makumi asanu ndi awiri",
        "join": " ndi mphambu "
      },
      {
        "value": 60,
        "base": 60,
        "words": "makumi asanu ndi limodzi",
        "join": " ndi mphambu "
      },
      {
        "value": 50,
        "base": 50,
        "words": "makumi asanu",
        "join": " ndi mphambu "
      },
      {
        "value": 40,
        "base": 40,
        "words": "makumi anayi",
        "join": " ndi mphambu "
      },
      {
        "value": 30,
        "base": 30,
        "words": "makumi atatu",
        "join": " ndi mphambu "
      },
      {
        "value": 20,
        "base": 20,
        "words": "makumi awiri",
        "join": " ndi mphambu "
      },
      {
        "value": 10,
        "base": 10,
        "words": "khumi",
        "join": " ndi mphambu "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "biliyoni",
        "plural": "mabiliyoni",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " kudza ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "imodzi"
        }
      },
      {
        "value": 1000000,
        "singular": "miliyoni",
        "plural": "mamiliyoni",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " kudza ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "imodzi"
        }
      },
      {
        "value": 1000,
        "singular": "chikwi",
        "plural": "zikwi",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " kudza ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "chimodzi",
          "2": "ziwiri",
          "3": "zitatu",
          "4": "zinayi",
          "5": "zisanu",
          "6": "zisanu ndi chimodzi",
          "7": "zisanu ndi ziwiri",
          "8": "zisanu ndi zitatu",
          "9": "zisanu ndi zinayi"
        }
      },
      {
        "value": 100,
        "singular": "zana",
        "plural": "mazana",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ndi ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "limodzi",
          "2": "awiri",
          "3": "atatu",
          "4": "anayi",
          "5": "asanu",
          "6": "asanu ndi limodzi",
          "7": "asanu ndi awiri",
          "8": "asanu ndi atatu",
          "9": "asanu ndi anayi"
        }
      }
    ],
    "amount": {
      "join": " ndi ",
      "order": "currency-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "naira",
          "naira"
        ],
        "minor": [
          "kobo",
          "kobo"
        ]
      },
      "KES": {
        "major": [
          "shilingi ya Kenya",
          "shilingi ya Kenya"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "TZS": {
        "major": [
          "shilingi ya Tanzania",
          "shilingi ya Tanzania"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "INR": {
        "major": [
          "rupiya",
          "rupiya"
        ],
        "minor": [
          "paisa",
          "paisa"
        ]
      },
      "USD": {
        "major": [
          "dola",
          "dola"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "EUR": {
        "major": [
          "yuro",
          "yuro"
        ],
        "minor": [
          "senti",
          "senti"
        ]
      },
      "GBP": {
        "major": [
          "paundi",
          "paundi"
        ],
        "minor": [
          "peni",
          "peni"
        ]
      },
      "ZMW": {
        "major": [
          "kwacha",
          "kwacha"
        ],
        "minor": [
          "ngwee",
          "ngwee"
        ]
      },
      "XOF": {
        "major": [
          "falanga CFA",
          "falanga CFA"
        ],
        "minor": [
          "",
          ""
        ]
      },
      "MZN": {
        "major": [
          "metical",
          "metical"
        ],
        "minor": [
          "centavo",
          "centavo"
        ]
      },
      "IDR": {
        "major": [
          "rupiah",
          "rupiah"
        ],
        "minor": [
          "sen",
          "sen"
        ]
      },
      "SAR": {
        "major": [
          "riyal",
          "riyal"
        ],
        "minor": [
          "halala",
          "halala"
        ]
      },
      "GHS": {
        "major": [
          "cedi",
          "cedi"
        ],
        "minor": [
          "pesewa",
          "pesewa"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "note": "No independent ICU spellout exists for ny. Peace Corps Learning Chichewa Book 2 p295 supplies class-10 mphambu residual counts, class-6 makumi concord and sixty/70/80/90. This formal counting grammar distinguishes 51 from 60; casual ndi-only forms can collide. At thousand/million/billion boundaries use the additive numeral linker kudza, documented in Gerdes (2008), section 2.6, pp58-59, reproducing Elementos da Gramática Cinyanja (1964), pp56-58. Restrict kudza to these boundaries: sub-thousand coefficients keep their existing ndi and ndi mphambu forms, so a high-group remainder cannot be swallowed into a coefficient after punctuation is removed. A comma-only ndi boundary and reversing the attested scale-first order were rejected. Extending this linker to million/billion loanwords is provisional. Hundreds/thousands retain their existing noun concord; the class-6/class-10 and imodzi/chimodzi review questions are not resolved by this fix. Foreign currency words and joined amounts need native validation; this is not a production language approval. P1 MZN/IDR/SAR/GHS names use CLDR where available and named foreign-unit loanwords otherwise; these joined amounts and loanword transliterations remain pending native review.",
      "sources": [
        "https://eric.ed.gov/?id=ED206158",
        "https://fsi-languages.yojik.eu/languages/PeaceCorps/Chichewa/ED206158.pdf",
        "https://www.academia.edu/166077866/A_Numeração_em_Moçambique_Contribuição_para_uma_reflexão_sobre_cultura_língua_e_educação_matemática",
        "https://www.cambridge.org/core/journals/language/article/abs/e-numerals/2094DD0B735770FDE6180CF356308BE8",
        "https://www.boz.zm/currency/overview",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.bog.gov.gh/wp-content/uploads/2019/09/bank-of-ghana-act-2002-act-612.pdf"
      ]
    }
  },
  "pcm": {
    "version": "NUMBERS-A",
    "language": "pcm",
    "demoProfile": "NGN_DOT",
    "units": [
      "zero",
      "won",
      "tu",
      "tre",
      "fo",
      "fayv",
      "sis",
      "sevin",
      "et",
      "nayn",
      "ten",
      "ilevin",
      "twef",
      "tetin",
      "fotin",
      "fiftin",
      "sistin",
      "sevintin",
      "etin",
      "nayntin"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "naynti",
        "join": "-"
      },
      {
        "value": 80,
        "base": 80,
        "words": "eti",
        "join": "-"
      },
      {
        "value": 70,
        "base": 70,
        "words": "sevinti",
        "join": "-"
      },
      {
        "value": 60,
        "base": 60,
        "words": "sisti",
        "join": "-"
      },
      {
        "value": 50,
        "base": 50,
        "words": "fifti",
        "join": "-"
      },
      {
        "value": 40,
        "base": 40,
        "words": "foti",
        "join": "-"
      },
      {
        "value": 30,
        "base": 30,
        "words": "teti",
        "join": "-"
      },
      {
        "value": 20,
        "base": 20,
        "words": "twenti",
        "join": "-"
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "bilyon",
        "plural": "bilyon",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "milyon",
        "plural": "milyon",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "tawsend",
        "plural": "tawsend",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "hondred",
        "plural": "hondred",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " an ",
      "order": "number-first",
      "singularValues": [
        0,
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "naira",
          "naira"
        ],
        "minor": [
          "kobo",
          "kobo"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "features": "English-derived decimal cardinal stems, hyphenated tens, coefficient-first short-scale groups; invariant naira/kobo and an between major/minor.",
      "note": "Faraclas's numeral table supplies 1–million; scholarly tone/stress marks are omitted for a consistent minimal-marking demo spelling. Zero retains the spelling attested in BBC Pidgin corpus research. Bilyon is a phonographic extension of the billion label independently recorded by CLDR, not a claimed published standard spelling. No and is inserted inside integers. Joined amount register and spellings remain unapproved.",
      "sources": [
        "https://www.routledge.com/Nigerian-Pidgin/Faraclas/p/book/9780203192801",
        "https://www.ifra-nigeria.org/research/former-projects/89-guide-to-standard-naija-orthography-an-nla-harmonized-writing-system-for-common-naija-publications",
        "https://apics-online.info/surveys/17",
        "https://asjp.cerist.dz/en/downArticle/880/4/2/244387",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/pcm.xml",
        "https://www.cbn.gov.ng/currency/historycur.html"
      ]
    },
    "nativeQuestions": [
      "Are won/tre/fayv/sis/tawsend the clearest shared Nigerian Pidgin readings, or should this demo adopt wan/tri/faiv/siks/tauzan?",
      "Is bilyon the right high-group spelling and short-scale value for spoken financial alerts?",
      "Does an naturally join a naira component to kobo, while integers omit it? Confirm zero naira an won kobo.",
      "Confirm naira and kobo remain invariant, and that no minor-unit word is preferred for zero kobo."
    ]
  },
  "ig": {
    "version": "NUMBERS-A",
    "language": "ig",
    "demoProfile": "NGN_DOT",
    "units": [
      "efu",
      "otu",
      "abụọ",
      "atọ",
      "anọ",
      "ise",
      "isii",
      "asaa",
      "asatọ",
      "itolu",
      "iri"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "iri itolu",
        "join": " na "
      },
      {
        "value": 80,
        "base": 80,
        "words": "iri asatọ",
        "join": " na "
      },
      {
        "value": 70,
        "base": 70,
        "words": "iri asaa",
        "join": " na "
      },
      {
        "value": 60,
        "base": 60,
        "words": "iri isii",
        "join": " na "
      },
      {
        "value": 50,
        "base": 50,
        "words": "iri ise",
        "join": " na "
      },
      {
        "value": 40,
        "base": 40,
        "words": "iri anọ",
        "join": " na "
      },
      {
        "value": 30,
        "base": 30,
        "words": "iri atọ",
        "join": " na "
      },
      {
        "value": 20,
        "base": 20,
        "words": "iri abụọ",
        "join": " na "
      },
      {
        "value": 11,
        "base": 10,
        "words": "iri",
        "join": " na "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "ijeri",
        "plural": "ijeri",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " tinye ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "otu ijeri"
        }
      },
      {
        "value": 1000000,
        "singular": "nde",
        "plural": "nde",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " tinye ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "otu nde"
        }
      },
      {
        "value": 1000,
        "singular": "puku",
        "plural": "puku",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " tinye ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "otu puku"
        }
      },
      {
        "value": 100,
        "singular": "narị",
        "plural": "narị",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " na ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " na ",
      "order": "currency-first",
      "numberFirstValues": [
        1
      ],
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "NGN": {
        "major": [
          "naira",
          "naira"
        ],
        "minor": [
          "kobo",
          "kobo"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "features": "Modern decimal Igbo with iri + multiplier, narị/puku/nde/ijeri; noun-first amounts except otu; explicit tinye at high-group boundaries.",
      "note": "Units and decimal composition follow Harvard ELIAS; efu follows NOUN IGB122. Tinye (add) has a plus/add sense documented in Unicode CLDR. Its systematic use only between a thousand/million/billion head and the remainder is a constructed explicit-addition register to separate 20,001 from 21,000; it is not an attested banking norm or native approval. Sub-thousand na remains unchanged. Mixed amount wording, tone-less spellings and group linker need native review.",
      "sources": [
        "https://elias.unix.fas.harvard.edu/languages/igbo/beginning/5/numbers",
        "https://nou.edu.ng/coursewarecontent/IGB%20122%20INTRODUCTION%20TO%20GRAMMATICAL%20PATTERNS%20IN%20IGBO%20.pdf",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ig.xml",
        "https://unicode.org/cldr/charts/45/summary/ig.html",
        "https://www.cbn.gov.ng/currency/historycur.html"
      ]
    },
    "nativeQuestions": [
      "Confirm modern decimal narị/puku/nde/ijeri rather than a traditional vigesimal alternative for bank amounts, and itolu versus itoolu/iteghete.",
      "Does the explicit-addition tinye boundary sound acceptable? Compare puku iri abụọ tinye otu (20,001) with puku iri abụọ na otu (21,000) without punctuation.",
      "Confirm otu naira/otu kobo but naira abụọ/kobo abụọ, and whether zero should also follow the currency noun.",
      "Is na the right major/minor connector, with invariant naira/kobo and a dropped zero minor component?"
    ]
  },
  "yo": {
    "version": "NUMBERS-A",
    "language": "yo",
    "demoProfile": "NGN_DOT",
    "units": [
      "òdo",
      "ọ̀kan",
      "méjì",
      "mẹ́ta",
      "mẹ́rin",
      "márùn-ún",
      "mẹ́fà",
      "méje",
      "mẹ́jọ",
      "mẹ́sàn-án",
      "mẹ́wàá",
      "mọ́kànlá",
      "méjìlá",
      "mẹ́tàlá",
      "mẹ́rìnlá",
      "mẹ́ẹ̀dógún",
      "mẹ́rìndínlógún",
      "mẹ́tàdínlógún",
      "méjìdínlógún",
      "mọ́kàndínlógún",
      "ogún",
      "ọ̀kan lé ní ogún",
      "méjì lé ní ogún",
      "mẹ́ta lé ní ogún",
      "mẹ́rin lé ní ogún",
      "mẹ́ẹ̀dọ́gbọ̀n",
      "mẹ́rin dín ní ọgbọ̀n",
      "mẹ́ta dín ní ọgbọ̀n",
      "méjì dín ní ọgbọ̀n",
      "ọ̀kan dín ní ọgbọ̀n",
      "ọgbọ̀n",
      "ọ̀kan lé ní ọgbọ̀n",
      "méjì lé ní ọgbọ̀n",
      "mẹ́ta lé ní ọgbọ̀n",
      "mẹ́rin lé ní ọgbọ̀n",
      "márùndínlógójì",
      "mẹ́rin dín ní ogójì",
      "mẹ́ta dín ní ogójì",
      "méjì dín ní ogójì",
      "ọ̀kan dín ní ogójì",
      "ogójì",
      "ọ̀kan lé ní ogójì",
      "méjì lé ní ogójì",
      "mẹ́ta lé ní ogójì",
      "mẹ́rin lé ní ogójì",
      "márùndínláàdọ́ta",
      "mẹ́rin dín ní àádọ́ta",
      "mẹ́ta dín ní àádọ́ta",
      "méjì dín ní àádọ́ta",
      "ọ̀kan dín ní àádọ́ta",
      "àádọ́ta",
      "ọ̀kan lé ní àádọ́ta",
      "méjì lé ní àádọ́ta",
      "mẹ́ta lé ní àádọ́ta",
      "mẹ́rin lé ní àádọ́ta",
      "márùndínlọ́gọ́ta",
      "mẹ́rin dín ní ọgọ́ta",
      "mẹ́ta dín ní ọgọ́ta",
      "méjì dín ní ọgọ́ta",
      "ọ̀kan dín ní ọgọ́ta",
      "ọgọ́ta",
      "ọ̀kan lé ní ọgọ́ta",
      "méjì lé ní ọgọ́ta",
      "mẹ́ta lé ní ọgọ́ta",
      "mẹ́rin lé ní ọgọ́ta",
      "márùndínláàdọ́rin",
      "mẹ́rin dín ní àádọ́rin",
      "mẹ́ta dín ní àádọ́rin",
      "méjì dín ní àádọ́rin",
      "ọ̀kan dín ní àádọ́rin",
      "àádọ́rin",
      "ọ̀kan lé ní àádọ́rin",
      "méjì lé ní àádọ́rin",
      "mẹ́ta lé ní àádọ́rin",
      "mẹ́rin lé ní àádọ́rin",
      "márùndínlọ́gọ́rin",
      "mẹ́rin dín ní ọgọ́rin",
      "mẹ́ta dín ní ọgọ́rin",
      "méjì dín ní ọgọ́rin",
      "ọ̀kan dín ní ọgọ́rin",
      "ọgọ́rin",
      "ọ̀kan lé ní ọgọ́rin",
      "méjì lé ní ọgọ́rin",
      "mẹ́ta lé ní ọgọ́rin",
      "mẹ́rin lé ní ọgọ́rin",
      "márùndínláàdọ́rùn-ún",
      "mẹ́rin dín ní àádọ́rùn-ún",
      "mẹ́ta dín ní àádọ́rùn-ún",
      "méjì dín ní àádọ́rùn-ún",
      "ọ̀kan dín ní àádọ́rùn-ún",
      "àádọ́rùn-ún",
      "ọ̀kan lé ní àádọ́rùn-ún",
      "méjì lé ní àádọ́rùn-ún",
      "mẹ́ta lé ní àádọ́rùn-ún",
      "mẹ́rin lé ní àádọ́rùn-ún",
      "márùndínlọ́gọ́rùn-ún",
      "mẹ́rin dín ní ọgọ́rùn-ún",
      "mẹ́ta dín ní ọgọ́rùn-ún",
      "méjì dín ní ọgọ́rùn-ún",
      "ọ̀kan dín ní ọgọ́rùn-ún",
      "ọgọ́rùn-ún",
      "ọ̀kan lé ní ọgọ́rùn-ún",
      "méjì lé ní ọgọ́rùn-ún",
      "mẹ́ta lé ní ọgọ́rùn-ún",
      "mẹ́rin lé ní ọgọ́rùn-ún",
      "márùndínláàdọ́fà",
      "mẹ́rin dín ní àádọ́fà",
      "mẹ́ta dín ní àádọ́fà",
      "méjì dín ní àádọ́fà",
      "ọ̀kan dín ní àádọ́fà",
      "àádọ́fà",
      "ọ̀kan lé ní àádọ́fà",
      "méjì lé ní àádọ́fà",
      "mẹ́ta lé ní àádọ́fà",
      "mẹ́rin lé ní àádọ́fà",
      "márùndínlọ́gọ́fà",
      "mẹ́rin dín ní ọgọ́fà",
      "mẹ́ta dín ní ọgọ́fà",
      "méjì dín ní ọgọ́fà",
      "ọ̀kan dín ní ọgọ́fà",
      "ọgọ́fà",
      "ọ̀kan lé ní ọgọ́fà",
      "méjì lé ní ọgọ́fà",
      "mẹ́ta lé ní ọgọ́fà",
      "mẹ́rin lé ní ọgọ́fà",
      "márùndínláàdọ́je",
      "mẹ́rin dín ní àádọ́je",
      "mẹ́ta dín ní àádọ́je",
      "méjì dín ní àádọ́je",
      "ọ̀kan dín ní àádọ́je",
      "àádọ́je",
      "ọ̀kan lé ní àádọ́je",
      "méjì lé ní àádọ́je",
      "mẹ́ta lé ní àádọ́je",
      "mẹ́rin lé ní àádọ́je",
      "márùndínlọ́gọ́je",
      "mẹ́rin dín ní ọgọ́je",
      "mẹ́ta dín ní ọgọ́je",
      "méjì dín ní ọgọ́je",
      "ọ̀kan dín ní ọgọ́je",
      "ọgọ́je",
      "ọ̀kan lé ní ọgọ́je",
      "méjì lé ní ọgọ́je",
      "mẹ́ta lé ní ọgọ́je",
      "mẹ́rin lé ní ọgọ́je",
      "márùndínláàdọ́jọ",
      "mẹ́rin dín ní àádọ́jọ",
      "mẹ́ta dín ní àádọ́jọ",
      "méjì dín ní àádọ́jọ",
      "ọ̀kan dín ní àádọ́jọ",
      "àádọ́jọ",
      "ọ̀kan lé ní àádọ́jọ",
      "méjì lé ní àádọ́jọ",
      "mẹ́ta lé ní àádọ́jọ",
      "mẹ́rin lé ní àádọ́jọ",
      "márùndínlọ́gọ́jọ",
      "mẹ́rin dín ní ọgọ́jọ",
      "mẹ́ta dín ní ọgọ́jọ",
      "méjì dín ní ọgọ́jọ",
      "ọ̀kan dín ní ọgọ́jọ",
      "ọgọ́jọ",
      "ọ̀kan lé ní ọgọ́jọ",
      "méjì lé ní ọgọ́jọ",
      "mẹ́ta lé ní ọgọ́jọ",
      "mẹ́rin lé ní ọgọ́jọ",
      "márùndínláàdọ́sàn-án",
      "mẹ́rin dín ní àádọ́sàn-án",
      "mẹ́ta dín ní àádọ́sàn-án",
      "méjì dín ní àádọ́sàn-án",
      "ọ̀kan dín ní àádọ́sàn-án",
      "àádọ́sàn-án",
      "ọ̀kan lé ní àádọ́sàn-án",
      "méjì lé ní àádọ́sàn-án",
      "mẹ́ta lé ní àádọ́sàn-án",
      "mẹ́rin lé ní àádọ́sàn-án",
      "márùndínlọ́gọ́sàn-án",
      "mẹ́rin dín ní ọgọ́sàn-án",
      "mẹ́ta dín ní ọgọ́sàn-án",
      "méjì dín ní ọgọ́sàn-án",
      "ọ̀kan dín ní ọgọ́sàn-án",
      "ọgọ́sàn-án",
      "ọ̀kan lé ní ọgọ́sàn-án",
      "méjì lé ní ọgọ́sàn-án",
      "mẹ́ta lé ní ọgọ́sàn-án",
      "mẹ́rin lé ní ọgọ́sàn-án",
      "márùndínláàdọ́wàá",
      "mẹ́rin dín ní mẹ́wàá dín ní igba",
      "mẹ́ta dín ní mẹ́wàá dín ní igba",
      "méjì dín ní mẹ́wàá dín ní igba",
      "ọ̀kan dín ní mẹ́wàá dín ní igba",
      "mẹ́wàá dín ní igba",
      "ọ̀kan lé ní mẹ́wàá dín ní igba",
      "méjì lé ní mẹ́wàá dín ní igba",
      "mẹ́ta lé ní mẹ́wàá dín ní igba",
      "mẹ́rin lé ní mẹ́wàá dín ní igba",
      "márùndínnígba",
      "mẹ́rin dín ní igba",
      "mẹ́ta dín ní igba",
      "méjì dín ní igba",
      "ọ̀kan dín ní igba"
    ],
    "tens": [],
    "scales": [
      {
        "value": 1000000000,
        "singular": "bílíọ̀nù",
        "plural": "bílíọ̀nù",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " lé ní ",
        "remainderOrder": "remainder-first",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "kan"
        }
      },
      {
        "value": 1000000,
        "singular": "mílíọ̀nù",
        "plural": "mílíọ̀nù",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " lé ní ",
        "remainderOrder": "remainder-first",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "kan"
        }
      },
      {
        "value": 20000,
        "singular": "ọ̀kẹ́",
        "plural": "ọ̀kẹ́",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " lé ní ",
        "remainderOrder": "remainder-first",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "kan"
        }
      },
      {
        "value": 1000,
        "singular": "ẹgbẹ̀rún",
        "plural": "ẹgbẹ̀rún",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " lé ní ",
        "remainderOrder": "remainder-first",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "kan"
        },
        "headWords": {
          "1": "ẹgbẹ̀rún",
          "2": "ẹgbàá",
          "3": "ẹ̀ẹ́dẹ́-ẹgbàájì",
          "4": "ẹgbàájì",
          "5": "ẹ̀ẹ́dẹ́-ẹgbàáta",
          "6": "ẹgbàáta",
          "7": "ẹ̀ẹ́dẹ́-ẹgbàárin",
          "8": "ẹgbàárin",
          "9": "ẹ̀ẹ́dẹ́-ẹgbàárùn-ún",
          "10": "ẹgbàárùn-ún"
        }
      },
      {
        "value": 100,
        "singular": "ọgọ́rùn-ún",
        "plural": "ọgọ́rùn-ún",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " lé ní ",
        "remainderOrder": "remainder-first",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "kan"
        },
        "headWords": {
          "1": "ọgọ́rùn-ún",
          "2": "igba",
          "3": "ọ̀ọ́dúnrún",
          "4": "irinwó",
          "5": "ẹ̀ẹ́dẹ́-ẹgbẹ̀ta",
          "6": "ẹgbẹ̀ta",
          "7": "ẹ̀ẹ́dẹ́-ẹgbẹ̀rin",
          "8": "ẹgbẹ̀rin",
          "9": "ẹ̀ẹ́dẹ́-ẹgbẹ̀rún"
        }
      }
    ],
    "amount": {
      "join": " àti ",
      "order": "currency-first",
      "numberFirstFrom": 20,
      "singularValues": [
        1
      ],
      "componentWords": {
        "1": "kan"
      }
    },
    "currencies": {
      "NGN": {
        "major": [
          "náírà",
          "náírà"
        ],
        "minor": [
          "kọ́bọ̀",
          "kọ́bọ̀"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "features": "Traditional vigesimal/subtractive 0–199 with contracted five-below-decade forms, irregular hundreds and 2,000-based thousand heads, ọ̀kẹ́ grouping, right-to-left lé ní addition, modern mílíọ̀nù/bílíọ̀nù financial loanwords; counted-noun amount forms.",
      "note": "Babarinde (2013) supplies cardinal forms and additive/subtractive derivation, including contracted 15, 25, 35 and 45. 25 follows that paper's mẹ́ẹ̀dọ́gbọ̀n; the variant mẹ́ẹ̀ẹ́dọ́gbọ̀n (extra ẹ́) is offered to the native reviewer. The five-below-decade family through 195 is contracted; later forms follow the documented pattern and remain review choices. Other lé ní/dín ní operators stay expanded. Higher additive composition and the exact mixed ọ̀kẹ́/thousand/million register are constructed canonical choices, not a claimed universal banking/radio norm. Real banknote evidence attests currency-first small denominations and number-first ogún/àádọ́ta; applying the order split to all values from 20 is an inference needing review. Ekiti's official financial report attests subtractive coefficients and mílíọ̀nù/bílíọ̀nù; its rounded summary amounts are not copied. The Orisun FM study tests date numerals, not monetary style. No published comprehensive modern banking/radio amount style guide was verified. Native validation of every join, high-group choice and kọ́bọ̀ is pending.",
      "sources": [
        "https://www.iiste.org/Journals/index.php/JLLL/article/viewFile/9206/9423",
        "https://bop.unibe.ch/linguistik-online/article/download/411/653/1503",
        "https://africa.uga.edu/Yoruba/unit_04/cultureunit.html",
        "https://iljs.org.ng/index.php/iljs/article/download/99/91/93",
        "https://theartsjournal.org/index.php/site/article/viewFile/50/50",
        "https://www.ekitistate.gov.ng/wp-content/uploads/2023/2023AkojopoAbajadeAyewoOwo.pdf",
        "https://faculty.georgetown.edu/rtk8/Ajiboye%202010%20plural%20strategies%20in%20yoruba.pdf",
        "https://www.ijcaonline.org/archives/volume177/number20/olayinka-2019-ijca-919646.pdf",
        "https://www.cbn.gov.ng/currency/historycur.html"
      ]
    },
    "nativeQuestions": [
      "Confirm every five-below-decade contraction from 15 through 195, especially whether 25 is the published mẹ́ẹ̀dọ́gbọ̀n or the variant mẹ́ẹ̀ẹ́dọ́gbọ̀n, the contracted 185/195 forms, and whether the other expanded lé ní/dín ní forms suit bank/radio amounts.",
      "Confirm the vigesimal century heads, ẹgbàá thousand heads, ọ̀kẹ́, mílíọ̀nù/bílíọ̀nù, and whether their mixture is acceptable for clear financial speech.",
      "Confirm currency-first through 19 and number-first from 20, including compound amounts; are kan and the selected m-prefixed cardinal forms correct with both currency nouns?",
      "Confirm kọ́bọ̀ and its tones, àti between the major/minor parts, and whether zero major should be spoken when only kobo are nonzero."
    ]
  },
  "zh": {
    "version": "NUMBERS-A",
    "language": "zh",
    "demoProfile": "CNY_DOT",
    "units": [
      "零",
      "一",
      "二",
      "三",
      "四",
      "五",
      "六",
      "七",
      "八",
      "九"
    ],
    "tens": [],
    "scales": [
      {
        "value": 100000000,
        "coefficientWords": {
          "2": "两"
        },
        "singular": "亿",
        "plural": "亿",
        "order": "coefficient-first",
        "omitOne": false,
        "join": "",
        "remainderJoin": "",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 10000000,
            "join": "零"
          }
        ]
      },
      {
        "value": 10000,
        "coefficientWords": {
          "2": "两"
        },
        "singular": "万",
        "plural": "万",
        "order": "coefficient-first",
        "omitOne": false,
        "join": "",
        "remainderJoin": "",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 1000,
            "join": "零"
          }
        ]
      },
      {
        "value": 1000,
        "coefficientWords": {
          "2": "两"
        },
        "singular": "千",
        "plural": "千",
        "order": "coefficient-first",
        "omitOne": false,
        "join": "",
        "remainderJoin": "",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 100,
            "join": "零"
          }
        ]
      },
      {
        "value": 100,
        "singular": "百",
        "plural": "百",
        "order": "coefficient-first",
        "omitOne": false,
        "join": "",
        "remainderJoin": "",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 10,
            "join": "零"
          }
        ]
      },
      {
        "value": 10,
        "singular": "十",
        "plural": "十",
        "order": "coefficient-first",
        "omitOne": false,
        "join": "",
        "remainderJoin": "",
        "coefficientTerminal": true,
        "omitOneAtStart": true
      }
    ],
    "amount": {
      "join": "",
      "unitJoin": "",
      "order": "number-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "CNY": {
        "majorWords": {
          "2": "两"
        },
        "minorParts": [
          {
            "value": 10,
            "labels": [
              "角",
              "角"
            ]
          },
          {
            "value": 1,
            "labels": [
              "分",
              "分"
            ]
          }
        ],
        "minorZeroJoin": "零",
        "omitZeroMajor": true,
        "major": [
          "元",
          "元"
        ],
        "minor": [
          "分",
          "分"
        ]
      }
    },
    "nativeQuestions": [
      "Confirm 两 before 千/万/亿 and 元 when the coefficient is exactly two, while 二 remains in 二十, 十二, 二百 and final digits such as 一百零二. Are these canonical choices natural in this careful spoken-amount register?",
      "Confirm the single 零 bridge in 101, 1,001, 10,001, 100,010,000 and 100,000,001, and 一 before internal 十.",
      "Confirm that no 和/又 is needed between 元, 角 and 分, and that a missing 角 slot requires 零 when 元 is present: 两元零五分.",
      "Approve the 角/分 split and omission of zero components: 十元五角, 五角, 五分, 十二元三角四分; the all-zero amount remains 零元."
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "Simplified Mandarin; four-digit 万/亿 grouping; single 零 gaps; initial 十 versus internal 一十; 两 before 千/万/亿 and 元 for exact two; 元/角/分 with zero-slot omission.",
      "note": "Use 零 and ordinary simplified speech numerals. Exact-two coefficients use 两 before 千/万/亿, and two yuan is 两元; 二 remains in units, tens, hundreds and final digits. Use 元 rather than colloquial 块. 万/亿 group zero gaps are explicit; at 亿 a remaining value below 10^7 receives 零. Minor units split into 角 and 分; omit 零元 below one yuan and a zero trailing 分, and insert 零 after 元 when only 分 remains. Examples: 两元零五分, 十元五角, 五角 and 五分. All-zero is 零元. This is speech text, not uppercase financial voucher transcription; it needs native confirmation.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/zh.txt",
        "https://ivantsoi.myds.me/web/schoolebook/pdf/008073.pdf",
        "https://xzfg.moj.gov.cn/law/download?LawID=778&t=1782153755625&type=pdf",
        "https://ltx.ustb.edu.cn/wxqy/zscl/bddd1e18b41c4d94bc42035c55f449eb.htm",
        "https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_b133589d1e1c4d3ea6ac7929c23839f3.html"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "ar": {
    "version": "NUMBERS-A",
    "language": "ar",
    "demoProfile": "EGP_DOT",
    "units": [
      "صفر",
      "واحد",
      "اثنان",
      "ثلاثة",
      "أربعة",
      "خمسة",
      "ستة",
      "سبعة",
      "ثمانية",
      "تسعة",
      "عشرة",
      "أحد عشر",
      "اثنا عشر",
      "ثلاثة عشر",
      "أربعة عشر",
      "خمسة عشر",
      "ستة عشر",
      "سبعة عشر",
      "ثمانية عشر",
      "تسعة عشر",
      "عشرون",
      "واحد وعشرون",
      "اثنان وعشرون",
      "ثلاثة وعشرون",
      "أربعة وعشرون",
      "خمسة وعشرون",
      "ستة وعشرون",
      "سبعة وعشرون",
      "ثمانية وعشرون",
      "تسعة وعشرون",
      "ثلاثون",
      "واحد وثلاثون",
      "اثنان وثلاثون",
      "ثلاثة وثلاثون",
      "أربعة وثلاثون",
      "خمسة وثلاثون",
      "ستة وثلاثون",
      "سبعة وثلاثون",
      "ثمانية وثلاثون",
      "تسعة وثلاثون",
      "أربعون",
      "واحد وأربعون",
      "اثنان وأربعون",
      "ثلاثة وأربعون",
      "أربعة وأربعون",
      "خمسة وأربعون",
      "ستة وأربعون",
      "سبعة وأربعون",
      "ثمانية وأربعون",
      "تسعة وأربعون",
      "خمسون",
      "واحد وخمسون",
      "اثنان وخمسون",
      "ثلاثة وخمسون",
      "أربعة وخمسون",
      "خمسة وخمسون",
      "ستة وخمسون",
      "سبعة وخمسون",
      "ثمانية وخمسون",
      "تسعة وخمسون",
      "ستون",
      "واحد وستون",
      "اثنان وستون",
      "ثلاثة وستون",
      "أربعة وستون",
      "خمسة وستون",
      "ستة وستون",
      "سبعة وستون",
      "ثمانية وستون",
      "تسعة وستون",
      "سبعون",
      "واحد وسبعون",
      "اثنان وسبعون",
      "ثلاثة وسبعون",
      "أربعة وسبعون",
      "خمسة وسبعون",
      "ستة وسبعون",
      "سبعة وسبعون",
      "ثمانية وسبعون",
      "تسعة وسبعون",
      "ثمانون",
      "واحد وثمانون",
      "اثنان وثمانون",
      "ثلاثة وثمانون",
      "أربعة وثمانون",
      "خمسة وثمانون",
      "ستة وثمانون",
      "سبعة وثمانون",
      "ثمانية وثمانون",
      "تسعة وثمانون",
      "تسعون",
      "واحد وتسعون",
      "اثنان وتسعون",
      "ثلاثة وتسعون",
      "أربعة وتسعون",
      "خمسة وتسعون",
      "ستة وتسعون",
      "سبعة وتسعون",
      "ثمانية وتسعون",
      "تسعة وتسعون"
    ],
    "tens": [],
    "scales": [
      {
        "value": 1000000000,
        "singular": "مليار",
        "plural": "مليارات",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " و",
        "coefficientTerminal": true,
        "counted": {
          "one": "مليار",
          "two": "ملياران",
          "singular": "مليار",
          "plural": "مليارات",
          "accusative": "مليارا"
        }
      },
      {
        "value": 1000000,
        "singular": "مليون",
        "plural": "ملايين",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " و",
        "coefficientTerminal": true,
        "counted": {
          "one": "مليون",
          "two": "مليونان",
          "singular": "مليون",
          "plural": "ملايين",
          "accusative": "مليونا"
        }
      },
      {
        "value": 1000,
        "singular": "ألف",
        "plural": "آلاف",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " و",
        "coefficientTerminal": true,
        "counted": {
          "one": "ألف",
          "two": "ألفان",
          "singular": "ألف",
          "plural": "آلاف",
          "accusative": "ألفا"
        }
      },
      {
        "value": 100,
        "singular": "مائة",
        "plural": "مائة",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " و",
        "coefficientTerminal": true,
        "headWords": {
          "1": "مائة",
          "2": "مائتان",
          "3": "ثلاثمائة",
          "4": "أربعمائة",
          "5": "خمسمائة",
          "6": "ستمائة",
          "7": "سبعمائة",
          "8": "ثمانمائة",
          "9": "تسعمائة"
        }
      }
    ],
    "counted": {
      "modulus": 100,
      "pluralFrom": 3,
      "pluralTo": 10,
      "accusativeFrom": 11,
      "tailJoin": " و",
      "constructEndings": [
        [
          "مائتان",
          "مائتا"
        ],
        [
          "ألفان",
          "ألفا"
        ],
        [
          "مليونان",
          "مليونا"
        ],
        [
          "ملياران",
          "مليارا"
        ],
        [
          "ألفا",
          "ألف"
        ],
        [
          "مليونا",
          "مليون"
        ],
        [
          "مليارا",
          "مليار"
        ]
      ]
    },
    "amount": {
      "join": " و",
      "order": "number-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "EGP": {
        "major": [
          "جنيه",
          "جنيهات"
        ],
        "minor": [
          "قرش",
          "قروش"
        ],
        "majorCounts": {
          "one": "جنيه واحد",
          "two": "جنيهان",
          "singular": "جنيه",
          "plural": "جنيهات",
          "accusative": "جنيها"
        },
        "minorCounts": {
          "one": "قرش واحد",
          "two": "قرشان",
          "singular": "قرش",
          "plural": "قروش",
          "accusative": "قرشا"
        }
      },
      "SAR": {
        "major": [
          "ريال سعودي",
          "ريالات سعودية"
        ],
        "minor": [
          "هللة",
          "هللات"
        ],
        "majorCounts": {
          "one": "ريال سعودي واحد",
          "two": "ريالان سعوديان",
          "singular": "ريال سعودي",
          "plural": "ريالات سعودية",
          "accusative": "ريالا سعوديا"
        },
        "minorCounts": {
          "context": "halala-feminine",
          "one": "هللة واحدة",
          "two": "هللتان",
          "singular": "هللة",
          "plural": "هللات",
          "accusative": "هللة"
        }
      }
    },
    "nativeQuestions": [
      "Are nominative ألفان/مليونان/ملياران and construct ألفا/مليونا/مليارا, plus مائة and fused ثلاثمائة, the preferred MSA banking/radio forms?",
      "Confirm the attached و connector between units and tens, groups, and major/minor components.",
      "Confirm جنيه واحد / جنيهان / ثلاثة جنيهات / أحد عشر جنيها / مائتا جنيه and the corresponding قرش forms.",
      "Confirm the deliberately explicit additive 101/102 forms مائة جنيه وجنيه واحد / مائة جنيه وجنيهان, including the same decomposition for a scale coefficient such as 101 million."
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "MSA masculine counting; unit-before-ten order; nominative duals; 3–10 plural nouns; 11–99 accusative singular; construct singular after hundreds and scales; explicit one/two remainders; Egyptian pound/piastre.",
      "note": "Choose Egyptian جنيه/قرش, 100 piastres per pound, in an MSA nominative amount-label register rather than Egyptian colloquial. Counted nouns use exact one/two phrases, 3–10 plural and 11–99 accusative singular. Construct state drops dual nun; first matching suffix only. A coefficient or amount above 100 ending in 1 or 2 is decomposed explicitly (101 pounds = مائة جنيه وجنيه واحد) to avoid disputed flat counted-noun constructions. Arabic ICU defaults have known spelling, gender and dual differences; these must be classified, not silently copied. SAR uses the same counted-noun register with Saudi riyal and halala labels. Halala takes feminine one/two and compound-number forms, with gender polarity at three to ten; native joined-amount approval remains pending.",
      "sources": [
        "https://learning.aljazeera.net/en/Blogs/قواعد-العدد-في-اللغة-العربية",
        "https://learning.aljazeera.net/ar/node/590",
        "https://shms-prod.s3.amazonaws.com/media/editor/141583/الدرس_الخامس_الحروف_التي_تزاد_في_الكلمة.pdf",
        "https://www.cbe.org.eg/-/media/project/cbe/listing/research/volumes/2023-2024/مجلد-64-رقم-2.pdf",
        "https://www.bundesbank.de/resource/blob/710190/2df8b7d11fede7eb7ec63b1fd9ee86ec/472B63F073F071307366337C94F8C870/metadaten-en-data.pdf",
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ar.txt",
        "https://rulebook.sama.gov.sa/sites/default/files/en_net_file_store/SAMA_EN_979_VER1.pdf",
        "https://www.sama.gov.sa/en-US/Currency/Pages/sixthIssue.aspx"
      ],
      "license": "../unicode/LICENSE.txt"
    },
    "contexts": {
      "halala-feminine": {
        "أحد عشر": "إحدى عشرة",
        "اثنا عشر": "اثنتا عشرة",
        "ثلاثة عشر": "ثلاث عشرة",
        "أربعة عشر": "أربع عشرة",
        "خمسة عشر": "خمس عشرة",
        "ستة عشر": "ست عشرة",
        "سبعة عشر": "سبع عشرة",
        "ثمانية عشر": "ثماني عشرة",
        "تسعة عشر": "تسع عشرة",
        "واحد": "إحدى",
        "اثنان": "اثنتان",
        "ثلاثة": "ثلاث",
        "أربعة": "أربع",
        "خمسة": "خمس",
        "ستة": "ست",
        "سبعة": "سبع",
        "ثمانية": "ثماني",
        "تسعة": "تسع",
        "عشرة": "عشر"
      }
    }
  },
  "es": {
    "version": "NUMBERS-A",
    "language": "es",
    "demoProfile": "MXN_DOT",
    "units": [
      "cero",
      "uno",
      "dos",
      "tres",
      "cuatro",
      "cinco",
      "seis",
      "siete",
      "ocho",
      "nueve",
      "diez",
      "once",
      "doce",
      "trece",
      "catorce",
      "quince",
      "dieciséis",
      "diecisiete",
      "dieciocho",
      "diecinueve",
      "veinte",
      "veintiuno",
      "veintidós",
      "veintitrés",
      "veinticuatro",
      "veinticinco",
      "veintiséis",
      "veintisiete",
      "veintiocho",
      "veintinueve",
      "treinta",
      "treinta y uno",
      "treinta y dos",
      "treinta y tres",
      "treinta y cuatro",
      "treinta y cinco",
      "treinta y seis",
      "treinta y siete",
      "treinta y ocho",
      "treinta y nueve",
      "cuarenta",
      "cuarenta y uno",
      "cuarenta y dos",
      "cuarenta y tres",
      "cuarenta y cuatro",
      "cuarenta y cinco",
      "cuarenta y seis",
      "cuarenta y siete",
      "cuarenta y ocho",
      "cuarenta y nueve",
      "cincuenta",
      "cincuenta y uno",
      "cincuenta y dos",
      "cincuenta y tres",
      "cincuenta y cuatro",
      "cincuenta y cinco",
      "cincuenta y seis",
      "cincuenta y siete",
      "cincuenta y ocho",
      "cincuenta y nueve",
      "sesenta",
      "sesenta y uno",
      "sesenta y dos",
      "sesenta y tres",
      "sesenta y cuatro",
      "sesenta y cinco",
      "sesenta y seis",
      "sesenta y siete",
      "sesenta y ocho",
      "sesenta y nueve",
      "setenta",
      "setenta y uno",
      "setenta y dos",
      "setenta y tres",
      "setenta y cuatro",
      "setenta y cinco",
      "setenta y seis",
      "setenta y siete",
      "setenta y ocho",
      "setenta y nueve",
      "ochenta",
      "ochenta y uno",
      "ochenta y dos",
      "ochenta y tres",
      "ochenta y cuatro",
      "ochenta y cinco",
      "ochenta y seis",
      "ochenta y siete",
      "ochenta y ocho",
      "ochenta y nueve",
      "noventa",
      "noventa y uno",
      "noventa y dos",
      "noventa y tres",
      "noventa y cuatro",
      "noventa y cinco",
      "noventa y seis",
      "noventa y siete",
      "noventa y ocho",
      "noventa y nueve",
      "cien"
    ],
    "tens": [],
    "scales": [
      {
        "value": 1000000,
        "singular": "millón",
        "plural": "millones",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": false
      },
      {
        "value": 1000,
        "singular": "mil",
        "plural": "mil",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": false
      },
      {
        "value": 100,
        "singular": "ciento",
        "plural": "cientos",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "ciento",
          "2": "doscientos",
          "3": "trescientos",
          "4": "cuatrocientos",
          "5": "quinientos",
          "6": "seiscientos",
          "7": "setecientos",
          "8": "ochocientos",
          "9": "novecientos"
        }
      }
    ],
    "nonterminalEndings": [
      [
        "veintiuno",
        "veintiún"
      ],
      [
        "uno",
        "un"
      ]
    ],
    "amount": {
      "join": " y ",
      "order": "number-first",
      "singularValues": [
        1
      ],
      "ofScale": 1000000,
      "ofJoin": " de "
    },
    "currencies": {
      "MXN": {
        "major": [
          "peso",
          "pesos"
        ],
        "minor": [
          "centavo",
          "centavos"
        ],
        "endings": [
          [
            "veintiuno",
            "veintiún"
          ],
          [
            "uno",
            "un"
          ]
        ],
        "minorEndings": [
          [
            "veintiuno",
            "veintiún"
          ],
          [
            "uno",
            "un"
          ]
        ]
      }
    },
    "nativeQuestions": [
      "Are mil and millón/millones, including mil millones for 10^9, the preferred Mexican banking/radio group words?",
      "Is y correct only between tens and units and between the peso/centavo components, with plain spaces at hundred/thousand/million boundaries?",
      "Are un/veintiún before both pesos and centavos, and de pesos after an exact million multiple, natural in every sample?",
      "Are peso/pesos and centavo/centavos sufficient for this local MXN profile, and is dropping a zero minor component correct?"
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "Mexican Spanish; irregular hundreds; long scale through mil millones; masculine apocope before scales and currency nouns; de before currency after exact million multiples.",
      "note": "Rules follow RAE cardinales and uno, with Mexican peso/centavo names. Standalone uno remains full; scale coefficients and both currency components use un/veintiún. Spanish 10^9 is mil millones, not billón. The speech profile is local MXN, not a global currency translation. Written-rule verification does not approve spoken amounts.",
      "sources": [
        "https://www.rae.es/dpd/cardinales",
        "https://www.rae.es/dpd/uno",
        "https://www.banxico.org.mx/billetes-y-monedas/d/%7BBC672DAE-4644-C05B-57E2-2ECFF669A152%7D.pdf",
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/es.txt"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "pt": {
    "version": "NUMBERS-A",
    "language": "pt",
    "demoProfile": "BRL_COMMA",
    "units": [
      "zero",
      "um",
      "dois",
      "três",
      "quatro",
      "cinco",
      "seis",
      "sete",
      "oito",
      "nove",
      "dez",
      "onze",
      "doze",
      "treze",
      "catorze",
      "quinze",
      "dezesseis",
      "dezessete",
      "dezoito",
      "dezenove",
      "vinte",
      "vinte e um",
      "vinte e dois",
      "vinte e três",
      "vinte e quatro",
      "vinte e cinco",
      "vinte e seis",
      "vinte e sete",
      "vinte e oito",
      "vinte e nove",
      "trinta",
      "trinta e um",
      "trinta e dois",
      "trinta e três",
      "trinta e quatro",
      "trinta e cinco",
      "trinta e seis",
      "trinta e sete",
      "trinta e oito",
      "trinta e nove",
      "quarenta",
      "quarenta e um",
      "quarenta e dois",
      "quarenta e três",
      "quarenta e quatro",
      "quarenta e cinco",
      "quarenta e seis",
      "quarenta e sete",
      "quarenta e oito",
      "quarenta e nove",
      "cinquenta",
      "cinquenta e um",
      "cinquenta e dois",
      "cinquenta e três",
      "cinquenta e quatro",
      "cinquenta e cinco",
      "cinquenta e seis",
      "cinquenta e sete",
      "cinquenta e oito",
      "cinquenta e nove",
      "sessenta",
      "sessenta e um",
      "sessenta e dois",
      "sessenta e três",
      "sessenta e quatro",
      "sessenta e cinco",
      "sessenta e seis",
      "sessenta e sete",
      "sessenta e oito",
      "sessenta e nove",
      "setenta",
      "setenta e um",
      "setenta e dois",
      "setenta e três",
      "setenta e quatro",
      "setenta e cinco",
      "setenta e seis",
      "setenta e sete",
      "setenta e oito",
      "setenta e nove",
      "oitenta",
      "oitenta e um",
      "oitenta e dois",
      "oitenta e três",
      "oitenta e quatro",
      "oitenta e cinco",
      "oitenta e seis",
      "oitenta e sete",
      "oitenta e oito",
      "oitenta e nove",
      "noventa",
      "noventa e um",
      "noventa e dois",
      "noventa e três",
      "noventa e quatro",
      "noventa e cinco",
      "noventa e seis",
      "noventa e sete",
      "noventa e oito",
      "noventa e nove",
      "cem"
    ],
    "tens": [],
    "scales": [
      {
        "value": 1000000000,
        "singular": "bilhão",
        "plural": "bilhões",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 100,
            "join": " e "
          },
          {
            "divisibleBy": 100,
            "join": " e "
          }
        ]
      },
      {
        "value": 1000000,
        "singular": "milhão",
        "plural": "milhões",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 100,
            "join": " e "
          },
          {
            "divisibleBy": 100,
            "join": " e "
          }
        ]
      },
      {
        "value": 1000,
        "singular": "mil",
        "plural": "mil",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true,
        "remainderJoins": [
          {
            "below": 100,
            "join": " e "
          },
          {
            "divisibleBy": 100,
            "join": " e "
          }
        ]
      },
      {
        "value": 100,
        "singular": "cento",
        "plural": "centos",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " e ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "cento",
          "2": "duzentos",
          "3": "trezentos",
          "4": "quatrocentos",
          "5": "quinhentos",
          "6": "seiscentos",
          "7": "setecentos",
          "8": "oitocentos",
          "9": "novecentos"
        }
      }
    ],
    "amount": {
      "join": " e ",
      "order": "number-first",
      "singularValues": [
        1
      ],
      "ofScale": 1000000,
      "ofJoin": " de "
    },
    "currencies": {
      "BRL": {
        "major": [
          "real",
          "reais"
        ],
        "minor": [
          "centavo",
          "centavos"
        ]
      },
      "MZN": {
        "major": [
          "metical",
          "meticais"
        ],
        "minor": [
          "centavo",
          "centavos"
        ]
      }
    },
    "nativeQuestions": [
      "Are milhão/milhões and Brazilian bilhão/bilhões the appropriate group words and short scale for this profile?",
      "Confirm e at 1,001 and 1,100, no e at 1,101, and the same round-remainder convention at million/billion boundaries.",
      "Should the selected catorze be retained, or is quatorze preferred for Brazilian banking/radio speech?",
      "Are real/reais and centavo/centavos correct, including de reais at exact million multiples and dropping the zero centavo component?"
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "Brazilian Portuguese; cem versus cento; irregular hundreds; bilhão short scale; conditional e group connectors; real/reais and de reais at exact million multiples.",
      "note": "Brazilian forms catorze, dezesseis, dezessete and dezenove follow ICU. Yale Bom Dia, Brasil lesson 2 supplies the conditional e convention. The demo chooses BRL with a comma display profile and real/reais plus centavo/centavos. Written-rule verification does not approve spoken amounts. P1 MZN_COMMA uses metical/meticais and centavo/centavos from Banco de Moçambique; joined amounts remain pending native review.",
      "sources": [
        "https://drupal.yalebooks.yale.edu/sites/default/files/files/Media/9780300116311_Bom_dia_excerpt.pdf",
        "https://sme.goiania.go.gov.br/conexaoescola/ensino_fundamental/contando-o-dinheiro-do-cofrinho/",
        "https://www12.senado.leg.br/manualdecomunicacao/estilos/dinheiro",
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/pt.txt",
        "https://www.bancomoc.mz/media/v41le3wr/aviso-n-%C2%BA-8-gbm-2024-estabelece-a-emiss%C3%A3o-de-notas-e-moedas-do-metical-da-s%C3%A9rie-2024-e-define-as-respectivas-caracter%C3%ADsticas.pdf"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "bn": {
    "version": "NUMBERS-A",
    "language": "bn",
    "demoProfile": "BDT_DOT",
    "units": [
      "শূন্য",
      "এক",
      "দুই",
      "তিন",
      "চার",
      "পাঁচ",
      "ছয়",
      "সাত",
      "আট",
      "নয়",
      "দশ",
      "এগারো",
      "বারো",
      "তেরো",
      "চৌদ্দ",
      "পনেরো",
      "ষোলো",
      "সতেরো",
      "আঠারো",
      "উনিশ",
      "কুড়ি",
      "একুশ",
      "বাইশ",
      "তেইশ",
      "চব্বিশ",
      "পঁচিশ",
      "ছাব্বিশ",
      "সাতাশ",
      "আঠাশ",
      "উনত্রিশ",
      "ত্রিশ",
      "একত্রিশ",
      "বত্রিশ",
      "তেত্রিশ",
      "চৌত্রিশ",
      "পঁয়ত্রিশ",
      "ছত্রিশ",
      "সাঁইত্রিশ",
      "আটত্রিশ",
      "উনচল্লিশ",
      "চল্লিশ",
      "একচল্লিশ",
      "বিয়াল্লিশ",
      "তেতাল্লিশ",
      "চুয়াল্লিশ",
      "পঁয়তাল্লিশ",
      "ছেচল্লিশ",
      "সাতচল্লিশ",
      "আটচল্লিশ",
      "উনপঞ্চাশ",
      "পঞ্চাশ",
      "একান্ন",
      "বায়ান্ন",
      "তিপান্ন",
      "চুয়ান্ন",
      "পঞ্চান্ন",
      "ছাপান্ন",
      "সাতান্ন",
      "আটান্ন",
      "উনষাট",
      "ষাট",
      "একষট্টি",
      "বাষট্টি",
      "তেষট্টি",
      "চৌষট্টি",
      "পঁয়ষট্টি",
      "ছেষট্টি",
      "সাতষট্টি",
      "আটষট্টি",
      "উনসত্তর",
      "সত্তর",
      "একাত্তর",
      "বাহাত্তর",
      "তিয়াত্তর",
      "চুয়াত্তর",
      "পঁচাত্তর",
      "ছিয়াত্তর",
      "সাতাত্তর",
      "আটাত্তর",
      "উনআশি",
      "আশি",
      "একাশি",
      "বিরাশি",
      "তিরাশি",
      "চুরাশি",
      "পঁচাশি",
      "ছিয়াশি",
      "সাতাশি",
      "অষ্টআশি",
      "উননব্বই",
      "নব্বই",
      "একানব্বই",
      "বিরানব্বই",
      "তিরানব্বই",
      "চুরানব্বই",
      "পঁচানব্বই",
      "ছিয়ানব্বই",
      "সাতানব্বই",
      "আটানব্বই",
      "নিরানব্বই"
    ],
    "tens": [],
    "scales": [
      {
        "value": 10000000,
        "singular": "কোটি",
        "plural": "কোটি",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100000,
        "singular": "লাখ",
        "plural": "লাখ",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "হাজার",
        "plural": "হাজার",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "শো",
        "plural": "শো",
        "order": "coefficient-first",
        "omitOne": false,
        "join": "",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " এবং ",
      "order": "number-first",
      "singularValues": [
        0,
        1
      ]
    },
    "currencies": {
      "BDT": {
        "major": [
          "টাকা",
          "টাকা"
        ],
        "minor": [
          "পয়সা",
          "পয়সা"
        ]
      }
    },
    "nativeQuestions": [
      "Are লাখ and কোটি, including recursive কোটি above ten million, the preferred Bangladesh banking and radio group words? Compare একশো with একশ and the retained ICU 0–99 spellings, especially 25, 60 and 88.",
      "Is এবং natural between টাকা and পয়সা, with no and between integer groups? Does dropping a zero minor component sound right?",
      "Are টাকা and পয়সা the preferred amount nouns, including zero taka and one poisha, without a plural suffix or a classifier?"
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "ICU 0–99 atoms; fused শো hundreds; thousand/lakh/crore grouping; Bangladesh taka/poisha.",
      "note": "0–99 atoms match the installed ICU4J 79.1 formatter exactly. As for hi, high values recursively retain lakh/crore rather than ICU arab/kharab. Bangladesh two-decimal number-only profile; joined currency phrasing is provisional. Companion notes map each rule and inference to written sources.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/bn.txt",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/bn.xml",
        "https://bdlaws.minlaw.gov.bd/act-print-405/section-print-8967.html",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "id": {
    "version": "NUMBERS-A",
    "language": "id",
    "demoProfile": "IDR_DOT",
    "units": [
      "nol",
      "satu",
      "dua",
      "tiga",
      "empat",
      "lima",
      "enam",
      "tujuh",
      "delapan",
      "sembilan",
      "sepuluh",
      "sebelas",
      "dua belas",
      "tiga belas",
      "empat belas",
      "lima belas",
      "enam belas",
      "tujuh belas",
      "delapan belas",
      "sembilan belas"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "sembilan puluh",
        "join": " "
      },
      {
        "value": 80,
        "base": 80,
        "words": "delapan puluh",
        "join": " "
      },
      {
        "value": 70,
        "base": 70,
        "words": "tujuh puluh",
        "join": " "
      },
      {
        "value": 60,
        "base": 60,
        "words": "enam puluh",
        "join": " "
      },
      {
        "value": 50,
        "base": 50,
        "words": "lima puluh",
        "join": " "
      },
      {
        "value": 40,
        "base": 40,
        "words": "empat puluh",
        "join": " "
      },
      {
        "value": 30,
        "base": 30,
        "words": "tiga puluh",
        "join": " "
      },
      {
        "value": 20,
        "base": 20,
        "words": "dua puluh",
        "join": " "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "miliar",
        "plural": "miliar",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "juta",
        "plural": "juta",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "seribu",
        "plural": "ribu",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "seratus",
        "plural": "ratus",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " ",
      "order": "number-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "IDR": {
        "major": [
          "rupiah",
          "rupiah"
        ],
        "minor": [
          "sen",
          "sen"
        ]
      }
    },
    "nativeQuestions": [
      "Confirm juta and miliar as the preferred modern Indonesian group names, and seratus/seribu for exactly one hundred/thousand.",
      "Confirm that integer groups and the rupiah noun join without dan, including long amounts and zero rupiah.",
      "The requested demo profile speaks whole rupiah only. Confirm that no sen or decimal fraction should be spoken; this is a profile policy, not a claim that rupiah has no legal subdivision."
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "sebelas/belas teens; puluh tens; seratus/seribu allomorphs; juta/miliar; rupiah-only profile.",
      "note": "Number grammar follows ICU4J 79.1, including nol, sebelas, seratus, seribu, juta and miliar. IDR_DOT is deliberately a zero-spoken-minor-unit demo profile, even though Indonesian law defines 100 sen to one rupiah. No rounding or suppression of an accepted fractional input occurs: this profile counts input units directly as rupiah. The separate IDR_COMMA alert profile accepts two minor digits and speaks nonzero sen explicitly; IDR_DOT remains a whole-rupiah speech profile.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/id.txt",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Konsolidasi-UU-No.7-Tahun-2011-Mata%20Uang.pdf",
        "https://www.bi.go.id/id/publikasi/peraturan/pages/pbi_183916.aspx",
        "https://www.bi.go.id/id/tentang-bi/profil/uu-bi/UndangUndang%20BI/Undang-Undang-Republik-Indonesia-Nomor-7-Tahun-2011-Tentang-Mata-Uang.pdf"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "am": {
    "version": "NUMBERS-A",
    "language": "am",
    "demoProfile": "ETB_DOT",
    "units": [
      "ባዶ",
      "አንድ",
      "ሁለት",
      "ሦስት",
      "አራት",
      "አምስት",
      "ስድስት",
      "ሰባት",
      "ስምንት",
      "ዘጠኝ"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "ዘጠና",
        "join": " "
      },
      {
        "value": 80,
        "base": 80,
        "words": "ሰማንያ",
        "join": " "
      },
      {
        "value": 70,
        "base": 70,
        "words": "ሰባ",
        "join": " "
      },
      {
        "value": 60,
        "base": 60,
        "words": "ስልሳ",
        "join": " "
      },
      {
        "value": 50,
        "base": 50,
        "words": "ሃምሳ",
        "join": " "
      },
      {
        "value": 40,
        "base": 40,
        "words": "አርባ",
        "join": " "
      },
      {
        "value": 30,
        "base": 30,
        "words": "ሰላሳ",
        "join": " "
      },
      {
        "value": 20,
        "base": 20,
        "words": "ሃያ",
        "join": " "
      },
      {
        "value": 10,
        "base": 10,
        "words": "አስራ",
        "exactWords": "አስር",
        "join": " "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "ቢሊዮን",
        "plural": "ቢሊዮን",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000000,
        "singular": "ሚሊዮን",
        "plural": "ሚሊዮን",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "ሺህ",
        "plural": "ሺህ",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "መቶ",
        "plural": "መቶ",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " ከ",
      "order": "number-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "ETB": {
        "major": [
          "ብር",
          "ብር"
        ],
        "minor": [
          "ሳንቲም",
          "ሳንቲም"
        ]
      }
    },
    "nativeQuestions": [
      "Confirm the selected modern tens ሃያ, ሰላሳ, ሃምሳ, ስልሳ and the teen form አስራ; should the banking register prefer alternate spellings such as ሠላሳ, አምሳ or ስድሳ?",
      "Are retained አንድ before ሺህ/ሚሊዮን/ቢሊዮን, omitted one before መቶ, and space-only integer joins natural and unambiguous in amounts?",
      "Is ከ attached to the minor numeral the preferred join between ብር and ሳንቲም, rather than እና? Confirm both noun forms and zero-major/nonzero-minor amounts."
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "Modern lexical tens and አስራ teens; መቶ/ሺህ groups; birr/santim with the attested ከ amount join.",
      "note": "Modern lexical tens follow written Amharic grammars, deliberately differing from ICU's compositional multiple-of-ten output. Keep one before thousand/million/billion for explicit amounts, and use the full ሺህ spelling instead of ICU ሺ. The birr/santim amount join follows the written shopping exercise's ብር ከ... ሳንቲም construction. Orthographic variants and long financial readings require native approval; this is not an audio release.",
      "sources": [
        "https://e-learning.tsu.ge/pluginfile.php/6767/mod_resource/content/0/Colloquial_Ahmaric.pdf",
        "https://e-learning.tsu.ge/pluginfile.php/6774/mod_resource/content/0/amharic_rg.pdf",
        "https://upload.wikimedia.org/wikipedia/commons/9/9c/Grammer_of_the_Amharic_Language_%28IA_dli.granth.41167%29.pdf",
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/am.txt",
        "https://nbe.gov.et/about-us/bank-notes/"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "so": {
    "version": "NUMBERS-A",
    "language": "so",
    "demoProfile": "SOS_DOT",
    "units": [
      "eber",
      "kow",
      "laba",
      "saddex",
      "afar",
      "shan",
      "lix",
      "toddoba",
      "siddeed",
      "sagaal",
      "toban",
      "kow iyo toban",
      "laba iyo toban",
      "saddex iyo toban",
      "afar iyo toban",
      "shan iyo toban",
      "lix iyo toban",
      "toddoba iyo toban",
      "siddeed iyo toban",
      "sagaal iyo toban",
      "labaatan",
      "kow iyo labaatan",
      "laba iyo labaatan",
      "saddex iyo labaatan",
      "afar iyo labaatan",
      "shan iyo labaatan",
      "lix iyo labaatan",
      "toddoba iyo labaatan",
      "siddeed iyo labaatan",
      "sagaal iyo labaatan",
      "soddon",
      "kow iyo soddon",
      "laba iyo soddon",
      "saddex iyo soddon",
      "afar iyo soddon",
      "shan iyo soddon",
      "lix iyo soddon",
      "toddoba iyo soddon",
      "siddeed iyo soddon",
      "sagaal iyo soddon",
      "afartan",
      "kow iyo afartan",
      "laba iyo afartan",
      "saddex iyo afartan",
      "afar iyo afartan",
      "shan iyo afartan",
      "lix iyo afartan",
      "toddoba iyo afartan",
      "siddeed iyo afartan",
      "sagaal iyo afartan",
      "konton",
      "kow iyo konton",
      "laba iyo konton",
      "saddex iyo konton",
      "afar iyo konton",
      "shan iyo konton",
      "lix iyo konton",
      "toddoba iyo konton",
      "siddeed iyo konton",
      "sagaal iyo konton",
      "lixdan",
      "kow iyo lixdan",
      "laba iyo lixdan",
      "saddex iyo lixdan",
      "afar iyo lixdan",
      "shan iyo lixdan",
      "lix iyo lixdan",
      "toddoba iyo lixdan",
      "siddeed iyo lixdan",
      "sagaal iyo lixdan",
      "toddobaatan",
      "kow iyo toddobaatan",
      "laba iyo toddobaatan",
      "saddex iyo toddobaatan",
      "afar iyo toddobaatan",
      "shan iyo toddobaatan",
      "lix iyo toddobaatan",
      "toddoba iyo toddobaatan",
      "siddeed iyo toddobaatan",
      "sagaal iyo toddobaatan",
      "siddeetan",
      "kow iyo siddeetan",
      "laba iyo siddeetan",
      "saddex iyo siddeetan",
      "afar iyo siddeetan",
      "shan iyo siddeetan",
      "lix iyo siddeetan",
      "toddoba iyo siddeetan",
      "siddeed iyo siddeetan",
      "sagaal iyo siddeetan",
      "sagaashan",
      "kow iyo sagaashan",
      "laba iyo sagaashan",
      "saddex iyo sagaashan",
      "afar iyo sagaashan",
      "shan iyo sagaashan",
      "lix iyo sagaashan",
      "toddoba iyo sagaashan",
      "siddeed iyo sagaashan",
      "sagaal iyo sagaashan"
    ],
    "tens": [],
    "scales": [
      {
        "value": 1000000000,
        "singular": "bilyan",
        "plural": "bilyan",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " iyo ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "hal"
        }
      },
      {
        "value": 1000000,
        "singular": "milyan",
        "plural": "milyan",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " iyo ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "1": "hal"
        }
      },
      {
        "value": 1000,
        "singular": "kun",
        "plural": "kun",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " iyo ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "boqol",
        "plural": "boqol",
        "order": "coefficient-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " iyo ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " iyo ",
      "order": "number-first",
      "singularValues": [
        1
      ],
      "componentWords": {
        "1": "hal"
      }
    },
    "currencies": {
      "SOS": {
        "major": [
          "shilin Soomaali",
          "shilin Soomaali"
        ],
        "minor": [
          "",
          ""
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "features": "Northern/common Somali units-before-tens compounds with iyo, coefficient-first boqol/kun/milyan/bilyan, hal for one counted shilling; Somali-shilling major-only demo.",
      "note": "University of Gothenburg grammar verifies 0–90 and the northern units-before-tens option. Harvard ELIAS directly attests high currency groups including shan bilyan shilin soomaali, with iyo joining high additive groups. Laba/toddoba are selected variants of labo/toddobo. This demo omits the alternative associative oo linker in nested coefficients, following ELIAS's seddex boqol kun example; appropriateness in formal alerts needs review. SOS_DOT deliberately speaks whole Somali shillings only; this is a demo speech policy, not a claim that SOS has no historical subunit.",
      "sources": [
        "https://www.morgannilsson.se/BeginnersSomaliGrammar.2021.pdf",
        "https://elias.unix.fas.harvard.edu/languages/somali/beginning/5/numbers",
        "https://arcadia.sba.uniroma3.it/bitstream/2307/5859/3/Somali%20Grammar_Vol.1_Warner.pdf",
        "https://centralbank.gov.so/so/kooxda-siyaasadda-lacagta-xeer-dejinta/"
      ]
    },
    "nativeQuestions": [
      "Confirm northern kow iyo labaatan versus the tens-first variant for the intended audience, and laba/toddoba versus labo/toddobo.",
      "Confirm milyan/bilyan spellings, whether hal is required for one million/billion, and when nested coefficients require oo before kun.",
      "Is iyo natural at every high-group remainder boundary and is its pronunciation distinct in all supplied amounts?",
      "Confirm hal shilin Soomaali and invariant shilin after other numerals; confirm the requested whole-shilling-only demo without minor-unit speech."
    ]
  },
  "ak": {
    "version": "NUMBERS-A",
    "language": "ak",
    "demoProfile": "GHS_DOT",
    "units": [
      "hwee",
      "baako",
      "mienu",
      "miɛnsa",
      "ɛnan",
      "enum",
      "nsia",
      "nson",
      "nwɔtwe",
      "nkron",
      "du",
      "du baako",
      "dumienu",
      "dumiɛnsa",
      "dunan",
      "dunum",
      "dunsia",
      "dunson",
      "dunwɔtwe",
      "dunkron"
    ],
    "tens": [
      {
        "value": 90,
        "base": 90,
        "words": "aduokron",
        "join": " "
      },
      {
        "value": 80,
        "base": 80,
        "words": "aduowɔtwe",
        "join": " "
      },
      {
        "value": 70,
        "base": 70,
        "words": "aduoson",
        "join": " "
      },
      {
        "value": 60,
        "base": 60,
        "words": "aduosia",
        "join": " "
      },
      {
        "value": 50,
        "base": 50,
        "words": "aduonum",
        "join": " "
      },
      {
        "value": 40,
        "base": 40,
        "words": "aduanan",
        "join": " "
      },
      {
        "value": 30,
        "base": 30,
        "words": "aduasa",
        "join": " "
      },
      {
        "value": 20,
        "base": 20,
        "words": "aduonu",
        "join": " "
      }
    ],
    "scales": [
      {
        "value": 1000000000,
        "singular": "ɔpepepem",
        "plural": "ɔpepepem",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ka ho ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "ɔpepepem"
        }
      },
      {
        "value": 1000000,
        "singular": "ɔpepem",
        "plural": "ɔpepem",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ka ho ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "ɔpepem"
        }
      },
      {
        "value": 1000,
        "singular": "apem",
        "plural": "mpem",
        "order": "scale-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ka ho ",
        "coefficientTerminal": true,
        "headWords": {
          "1": "apem"
        }
      },
      {
        "value": 100,
        "singular": "ɔha",
        "plural": "aha",
        "order": "scale-first",
        "omitOne": true,
        "join": "",
        "remainderJoin": " ne ",
        "coefficientTerminal": true,
        "coefficientWords": {
          "2": "anu",
          "3": "asa",
          "4": "nan",
          "5": "num",
          "6": "nsia",
          "7": "nson",
          "8": "nwɔtwe",
          "9": "nkron"
        }
      }
    ],
    "amount": {
      "join": " ne ",
      "order": "currency-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "GHS": {
        "major": [
          "sidi",
          "sidi"
        ],
        "minor": [
          "pesewa",
          "pesewa"
        ]
      }
    },
    "review": {
      "status": "needs-native-speaker",
      "features": "Asante Twi object-counting forms, contracted hundreds, scale-first apem/mpem/ɔpepem/ɔpepepem; ne below 1,000 and constructed explicit ka ho high-group boundaries.",
      "note": "Harvard ELIAS supplies Asante stems, contracted hundreds and group words through billion. It assigns ɔpepem to one million and ɔpepepem to one billion; ICU instead assigns ɔpepepem to one million and ɔpepepepem to one billion, a sourced magnitude-label disagreement requiring native resolution. Ka ho is the mathematical plus term in the New York State Education Department's Twi glossary. Using it systematically between high groups and remainders is a constructed careful arithmetic register, not an attested banking convention; ordinary ne alone collides for 200,001 and 201,000. Sidi follows CLDR Ghana Sidi; pesewa follows Ghana currency usage. High-scale labels/plurals and all joined amounts need native review.",
      "sources": [
        "https://elias.unix.fas.harvard.edu/languages/twi/beginning/2/counting",
        "https://docs.steinhardt.nyu.edu/pdfs/metrocenter/atn293/elemath/elementary_math_twi.pdf",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ak.xml",
        "https://luminosfund.org/wp-content/uploads/2026/09/Ghana_Phase-3_Teachers-Guide_Luminos-Fund-Asante-Twi.pdf",
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ak.txt"
      ]
    },
    "nativeQuestions": [
      "Are the chosen Asante object forms mienu/miɛnsa/ɛnan/enum and contracted ahaanu/ahaasa appropriate for financial alerts?",
      "Resolve the exact magnitudes: Harvard assigns ɔpepem to 1,000,000 and ɔpepepem to 1,000,000,000, but ICU assigns ɔpepepem and ɔpepepepem respectively. Confirm the chosen Asante forms, multiplier order and plural prefixes.",
      "Is the explicit ka ho boundary acceptable for clear reading? Compare mpem ahaanu ka ho baako (200,001) with mpem ahaanu ne baako (201,000).",
      "Confirm sidi and pesewa, currency-first ordering, ne between major/minor, and the treatment of zero minor units."
    ]
  },
  "ur": {
    "version": "NUMBERS-A",
    "language": "ur",
    "demoProfile": "PKR_DOT",
    "units": [
      "صفر",
      "ایک",
      "دو",
      "تین",
      "چار",
      "پانچ",
      "چھ",
      "سات",
      "آٹھ",
      "نو",
      "دس",
      "گیارہ",
      "بارہ",
      "تیرہ",
      "چودہ",
      "پندرہ",
      "سولہ",
      "سترہ",
      "اٹھارہ",
      "انیس",
      "بیس",
      "اکیس",
      "بائیس",
      "تئیس",
      "چوبیس",
      "پچیس",
      "چھبیس",
      "ستائیس",
      "اٹھائیس",
      "انتیس",
      "تیس",
      "اکتیس",
      "بتیس",
      "تینتیس",
      "چونتیس",
      "پینتیس",
      "چھتیس",
      "سینتیس",
      "اڑتیس",
      "انتالیس",
      "چالیس",
      "اکتالیس",
      "بیالیس",
      "تینتالیس",
      "چوالیس",
      "پینتالیس",
      "چھیالیس",
      "سینتالیس",
      "اڑتالیس",
      "انچاس",
      "پچاس",
      "اکیاون",
      "باون",
      "تریپن",
      "چون",
      "پچپن",
      "چھپن",
      "ستاون",
      "اٹھاون",
      "انسٹھ",
      "ساٹھ",
      "اکسٹھ",
      "باسٹھ",
      "تریسٹھ",
      "چونسٹھ",
      "پینسٹھ",
      "چھیاسٹھ",
      "سڑسٹھ",
      "اڑسٹھ",
      "انہتر",
      "ستر",
      "اکہتر",
      "بہتر",
      "تہتر",
      "چوہتر",
      "پچہتر",
      "چھہتر",
      "ستہتر",
      "اٹھہتر",
      "انیاسی",
      "اسی",
      "اکیاسی",
      "بیاسی",
      "تراسی",
      "چوراسی",
      "پچاسی",
      "چھیاسی",
      "ستاسی",
      "اٹھاسی",
      "نواسی",
      "نوے",
      "اکیانوے",
      "بانوے",
      "ترانوے",
      "چورانوے",
      "پچانوے",
      "چھیانوے",
      "ستانوے",
      "اٹھانوے",
      "ننانوے"
    ],
    "tens": [],
    "scales": [
      {
        "value": 10000000,
        "singular": "کروڑ",
        "plural": "کروڑ",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100000,
        "singular": "لاکھ",
        "plural": "لاکھ",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 1000,
        "singular": "ہزار",
        "plural": "ہزار",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      },
      {
        "value": 100,
        "singular": "سو",
        "plural": "سو",
        "order": "coefficient-first",
        "omitOne": false,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true
      }
    ],
    "amount": {
      "join": " اور ",
      "order": "number-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "PKR": {
        "major": [
          "روپیہ",
          "روپے"
        ],
        "minor": [
          "پیسہ",
          "پیسے"
        ]
      }
    },
    "nativeQuestions": [
      "Are ہزار, لاکھ and کروڑ the preferred Pakistani banking and radio group words, including recursively counted کروڑ rather than ارب/کھرب at higher values?",
      "Is اور correct between rupees and paisa, with no and inside integer groups? Is a zero paisa component best omitted?",
      "Confirm روپیہ/روپے and پیسہ/پیسے after zero, one, two and compound counts, and whether minor amounts should still be spoken as paisa in account balances."
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "ICU 0–99 atoms; hundred/thousand/lakh/crore grouping; Pakistani rupee/paisa agreement.",
      "note": "0–99 atoms match the installed ICU4J 79.1 formatter exactly. High values recursively retain lakh/crore as requested instead of the ICU arab/kharab scales. PKR_DOT speaks accounting hundredths as paisa, without asserting that paisa coins currently circulate. Companion notes map each rule and inference to sources.",
      "sources": [
        "https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/ur.txt",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/ur.xml",
        "https://archive.sbp.org.pk/finance/Coins.asp",
        "https://www.sbp.org.pk/our-operations/rupay-ko-pehchano",
        "https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml"
      ],
      "license": "../unicode/LICENSE.txt"
    }
  },
  "zu": {
    "version": "NUMBERS-A",
    "language": "zu",
    "demoProfile": "ZAR_DOT",
    "units": [
      "iqanda",
      "kunye",
      "kubili",
      "kuthathu",
      "kune",
      "kuhlanu",
      "yisithupha",
      "yisikhombisa",
      "yisishiyagalombili",
      "yisishiyagalolunye",
      "yishumi",
      "yishumi nanye",
      "yishumi nambili",
      "yishumi nantathu",
      "yishumi nane",
      "yishumi nanhlanu",
      "yishumi nesithupha",
      "yishumi nesikhombisa",
      "yishumi nesishiyagalombili",
      "yishumi nesishiyagalolunye",
      "amashumi amabili",
      "amashumi amabili nanye",
      "amashumi amabili nambili",
      "amashumi amabili nantathu",
      "amashumi amabili nane",
      "amashumi amabili nanhlanu",
      "amashumi amabili nesithupha",
      "amashumi amabili nesikhombisa",
      "amashumi amabili nesishiyagalombili",
      "amashumi amabili nesishiyagalolunye",
      "amashumi amathathu",
      "amashumi amathathu nanye",
      "amashumi amathathu nambili",
      "amashumi amathathu nantathu",
      "amashumi amathathu nane",
      "amashumi amathathu nanhlanu",
      "amashumi amathathu nesithupha",
      "amashumi amathathu nesikhombisa",
      "amashumi amathathu nesishiyagalombili",
      "amashumi amathathu nesishiyagalolunye",
      "amashumi amane",
      "amashumi amane nanye",
      "amashumi amane nambili",
      "amashumi amane nantathu",
      "amashumi amane nane",
      "amashumi amane nanhlanu",
      "amashumi amane nesithupha",
      "amashumi amane nesikhombisa",
      "amashumi amane nesishiyagalombili",
      "amashumi amane nesishiyagalolunye",
      "amashumi amahlanu",
      "amashumi amahlanu nanye",
      "amashumi amahlanu nambili",
      "amashumi amahlanu nantathu",
      "amashumi amahlanu nane",
      "amashumi amahlanu nanhlanu",
      "amashumi amahlanu nesithupha",
      "amashumi amahlanu nesikhombisa",
      "amashumi amahlanu nesishiyagalombili",
      "amashumi amahlanu nesishiyagalolunye",
      "amashumi ayisithupha",
      "amashumi ayisithupha nanye",
      "amashumi ayisithupha nambili",
      "amashumi ayisithupha nantathu",
      "amashumi ayisithupha nane",
      "amashumi ayisithupha nanhlanu",
      "amashumi ayisithupha nesithupha",
      "amashumi ayisithupha nesikhombisa",
      "amashumi ayisithupha nesishiyagalombili",
      "amashumi ayisithupha nesishiyagalolunye",
      "amashumi ayisikhombisa",
      "amashumi ayisikhombisa nanye",
      "amashumi ayisikhombisa nambili",
      "amashumi ayisikhombisa nantathu",
      "amashumi ayisikhombisa nane",
      "amashumi ayisikhombisa nanhlanu",
      "amashumi ayisikhombisa nesithupha",
      "amashumi ayisikhombisa nesikhombisa",
      "amashumi ayisikhombisa nesishiyagalombili",
      "amashumi ayisikhombisa nesishiyagalolunye",
      "amashumi ayisishiyagalombili",
      "amashumi ayisishiyagalombili nanye",
      "amashumi ayisishiyagalombili nambili",
      "amashumi ayisishiyagalombili nantathu",
      "amashumi ayisishiyagalombili nane",
      "amashumi ayisishiyagalombili nanhlanu",
      "amashumi ayisishiyagalombili nesithupha",
      "amashumi ayisishiyagalombili nesikhombisa",
      "amashumi ayisishiyagalombili nesishiyagalombili",
      "amashumi ayisishiyagalombili nesishiyagalolunye",
      "amashumi ayisishiyagalolunye",
      "amashumi ayisishiyagalolunye nanye",
      "amashumi ayisishiyagalolunye nambili",
      "amashumi ayisishiyagalolunye nantathu",
      "amashumi ayisishiyagalolunye nane",
      "amashumi ayisishiyagalolunye nanhlanu",
      "amashumi ayisishiyagalolunye nesithupha",
      "amashumi ayisishiyagalolunye nesikhombisa",
      "amashumi ayisishiyagalolunye nesishiyagalombili",
      "amashumi ayisishiyagalolunye nesishiyagalolunye"
    ],
    "tens": [],
    "scales": [
      {
        "value": 1000000000,
        "singular": "isigidigidi",
        "plural": "izigidigidi",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " kanye ",
        "coefficientTerminal": true,
        "coefficientContext": "class10",
        "remainderContext": "additive"
      },
      {
        "value": 1000000,
        "singular": "isigidi",
        "plural": "izigidi",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " kanye ",
        "coefficientTerminal": true,
        "coefficientContext": "class10",
        "remainderContext": "additive"
      },
      {
        "value": 1000,
        "singular": "inkulungwane",
        "plural": "izinkulungwane",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " kanye ",
        "coefficientTerminal": true,
        "coefficientContext": "class10",
        "remainderContext": "additive"
      },
      {
        "value": 100,
        "singular": "ikhulu",
        "plural": "amakhulu",
        "order": "scale-first",
        "omitOne": true,
        "join": " ",
        "remainderJoin": " ",
        "coefficientTerminal": true,
        "remainderContext": "additive",
        "coefficientWords": {
          "1": "elilodwa",
          "2": "amabili",
          "3": "amathathu",
          "4": "amane",
          "5": "amahlanu",
          "6": "ayisithupha",
          "7": "ayisikhombisa",
          "8": "ayisishiyagalombili",
          "9": "ayisishiyagalolunye"
        }
      }
    ],
    "contexts": {
      "class10": {
        "yisishiyagalolunye": "eziyisishiyagalolunye",
        "yisishiyagalombili": "eziyisishiyagalombili",
        "izinkulungwane": "eziyizinkulungwane",
        "inkulungwane": "eziyinkulungwane",
        "yisikhombisa": "eziyisikhombisa",
        "izigidigidi": "eziyizigidigidi",
        "isigidigidi": "eziyisigidigidi",
        "yisithupha": "eziyisithupha",
        "amakhulu": "ezingamakhulu",
        "amashumi": "ezingamashumi",
        "kuthathu": "ezintathu",
        "izigidi": "eziyizigidi",
        "isigidi": "eziyisigidi",
        "yishumi": "eziyishumi",
        "kuhlanu": "ezinhlanu",
        "ikhulu": "eziyikhulu",
        "kubili": "ezimbili",
        "kunye": "eyodwa",
        "kune": "ezine"
      },
      "class6-money": {
        "yisishiyagalolunye": "ayisishiyagalolunye",
        "yisishiyagalombili": "ayisishiyagalombili",
        "izinkulungwane": "ayizinkulungwane",
        "inkulungwane": "ayinkulungwane",
        "yisikhombisa": "ayisikhombisa",
        "izigidigidi": "ayizigidigidi",
        "isigidigidi": "ayisigidigidi",
        "yisithupha": "ayisithupha",
        "amakhulu": "angamakhulu",
        "amashumi": "angamashumi",
        "kuthathu": "amathathu",
        "izigidi": "ayizigidi",
        "isigidi": "ayisigidi",
        "yishumi": "ayishumi",
        "kuhlanu": "amahlanu",
        "ikhulu": "ayikhulu",
        "kubili": "amabili",
        "iqanda": "ayiqanda",
        "kunye": "elilodwa",
        "kune": "amane"
      },
      "additive": {
        "yisishiyagalolunye": "nesishiyagalolunye",
        "yisishiyagalombili": "nesishiyagalombili",
        "izinkulungwane": "nezinkulungwane",
        "inkulungwane": "nenkulungwane",
        "yisikhombisa": "nesikhombisa",
        "izigidigidi": "nezigidigidi",
        "isigidigidi": "nesigidigidi",
        "yisithupha": "nesithupha",
        "amakhulu": "namakhulu",
        "amashumi": "namashumi",
        "kuthathu": "nantathu",
        "izigidi": "nezigidi",
        "isigidi": "nesigidi",
        "yishumi": "neshumi",
        "kuhlanu": "nanhlanu",
        "ikhulu": "nekhulu",
        "kubili": "nambili",
        "iqanda": "neqanda",
        "kunye": "nanye",
        "kune": "nane"
      }
    },
    "amount": {
      "join": " kanye ",
      "order": "currency-first",
      "singularValues": [
        1
      ]
    },
    "currencies": {
      "ZAR": {
        "major": [
          "irandi",
          "amarandi"
        ],
        "minor": [
          "nesenti",
          "namasenti"
        ],
        "majorContext": "class6-money",
        "minorContext": "class6-money"
      }
    },
    "nativeQuestions": [
      "Confirm the class-6 hundred/tens concord, class-10 thousand/million/billion concord, and isigidi/izigidi versus isigidigidi/izigidigidi for the two high groups.",
      "At thousand/million/billion boundaries this careful canonical register adds kanye before the ordinary additive form to distinguish 20,001 from 21,000 without punctuation. Is that natural and reliably distinct in banking or radio speech? If not, supply a spoken, unambiguous alternative.",
      "Confirm irandi elilodwa / amarandi amabili, the higher ayikhulu / angamakhulu / ayinkulungwane concords, the zero form amarandi ayiqanda, and the contracted minor names nesenti / namasenti after kanye. Is a zero minor component best dropped?"
    ],
    "review": {
      "status": "needs-native-speaker",
      "features": "Abstract counting atoms; class-6 tens/hundreds; class-10 large-group coefficients; class-5/6 currency concord; explicit high-group join.",
      "note": "Zulu has no ICU4J 79.1 spellout resource; English fallback must be rejected. Primary university and government materials establish core counting and noun concord. Contextual prefix replacements encode agreement in rule data, not language-specific interpreter code. Systematic kanye at high-group boundaries is a deliberate, provisional disambiguating register; large-count currency concord, zero and joined cents require native validation.",
      "sources": [
        "https://www.unisa.ac.za/static/corporate_web/Content/UnisaOpen/freeOnlineCourse/PDF/Zulu/Learn%20online%20Zulu%20-%20Theme%203.pdf",
        "https://humanities.nwu.ac.za/sites/humanities.nwu.ac.za/files/files/music/Terminologies/Zulu-Counting.pdf",
        "https://catalog.ldc.upenn.edu/docs/LDC2017S19/LSP_206_final.pdf",
        "https://www.education.gov.za/Portals/0/Documents/MTbBE/2025_IsiZulu_Grade%204_Mathematics_Term%201_%20Worksheet.pdf",
        "https://archive.treasury.gov.za/documents/National%20Budget/2025May/PeoplesGuide/2025%20Budget%20Update%20-%20Peoples%20Guide%20-%20IsiZulu.pdf",
        "https://emandulo.apc.uct.ac.za/collection/FHYA%20Depot/Books%20and%20Published%20Records/Lewis_Grout_The_Isizulu.pdf",
        "https://www.education.gov.za/Portals/0/Documents/Manuals/2025%20Workbooks/Vol%202/Maths/grade%203/Num%20zul%20gr3%20vol2%20low%20res.pdf?ver=2024-09-01-170618-000",
        "https://www.gov.za/zu/PresidentRamaphosaOPA2024"
      ]
    }
  }
} as const;
export const NUMBER_AMOUNT_PROFILES = {
  "CNY_DOT": {
    "currency": "CNY",
    "minorDigits": 2
  },
  "EGP_DOT": {
    "currency": "EGP",
    "minorDigits": 2
  },
  "MXN_DOT": {
    "currency": "MXN",
    "minorDigits": 2
  },
  "BRL_COMMA": {
    "currency": "BRL",
    "minorDigits": 2
  },
  "BDT_DOT": {
    "currency": "BDT",
    "minorDigits": 2
  },
  "IDR_DOT": {
    "currency": "IDR",
    "minorDigits": 0
  },
  "ETB_DOT": {
    "currency": "ETB",
    "minorDigits": 2
  },
  "SOS_DOT": {
    "currency": "SOS",
    "minorDigits": 0
  },
  "GHS_DOT": {
    "currency": "GHS",
    "minorDigits": 2
  },
  "PKR_DOT": {
    "currency": "PKR",
    "minorDigits": 2
  },
  "ZAR_DOT": {
    "currency": "ZAR",
    "minorDigits": 2
  }
} as const;
