# Bangla number-rule notes

Status: **needs native-speaker review**. Demo: `BDT_DOT`, Bangladesh taka / poisha, two accounting decimals.

<!-- Rule map: units[0..99], including all irregular atoms, come from ICU %spellout-cardinal; the 100 atoms were compared to the installed ICU4J 79.1 formatter and match byte for byte. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/bn.txt -->
<!-- Rule map: scales[100] uses the source's coefficient + শো with no intervening space; scales[1000,100000,10000000] use হাজার, লাখ, কোটি, coefficient first, retained এক, and a space before each remainder, exactly as the same ICU rules specify. Source: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/bn.txt -->
<!-- Rule map: selecting only thousand/lakh/crore and recursively counting crore above 10^7 is the requested hi-style grouping policy. ICU instead has আরব at 10^9 and খরব at 10^11. This is a deliberate profile choice; it is not an assertion that larger named scales do not exist. Source for the alternate named scales: https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/bn.txt -->
<!-- Rule map: currency BDT major টাকা follows CLDR bn; the legal taka/100-poisha subdivision is Article 9 of the Bangladesh Coinage Order. Sources: https://raw.githubusercontent.com/unicode-org/cldr/main/common/main/bn.xml and https://bdlaws.minlaw.gov.bd/act-print-405/section-print-8967.html -->
<!-- Rule map: amount.singularValues [0,1] follows the CLDR bn cardinal category; both noun forms deliberately remain টাকা / পয়সা. Source: https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/plurals.xml -->
<!-- Inference: number-first major/minor nouns, the uninflected পয়সা spelling, এবং between the two components and zero-minor omission are provisional joined-amount choices. The statutory source establishes the monetary unit, not this whole phrase. No source is being represented as a native approval. -->

The interpreter requires the exact canonical script and spelling. It does not accept spoken variants or normalize alternate spellings. Source-derived 0–99 forms are frozen rather than silently regularized.

Native questions: confirm lakh/crore and high recursive grouping; একশো versus একশ; the source's irregular spellings; এবং placement; the form and pronunciation of পয়সা; and zero-major/nonzero-minor readings. The generated `engine/NUMBERS-REVIEW.md` contains twenty produced amounts.
