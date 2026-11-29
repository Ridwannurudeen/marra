# Brazilian Portuguese (`pt`) number rules

Status: **needs native-speaker review**. The demo is `BRL_COMMA`: real/reais and
centavo/centavos, Brazilian short scale (10^9 = bilhão).

<!-- Rule: Brazilian 0–99 lexicon, catorze/dezesseis/dezessete/dezenove,
cem versus cento, irregular hundreds, mil without um, milhão/milhões and
bilhão/bilhões. Primary maintained written rule source:
https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/pt.txt
(%spellout-cardinal-masculine). Yale's Bom Dia, Brasil lesson 2 independently
supplies the classroom number forms. The data selects catorze; quatorze is
not accepted as a parser alias and remains a native preference question. -->

<!-- Rule: e inside hundreds/tens; e at a group boundary when the following
remainder is below 100 or ends in an exact hundred; otherwise a plain space.
Primary authored textbook: Rejane de Oliveira Slade, Bom Dia, Brasil,
3rd edition, revised by Marta Almeida and Elizabeth Jackson, Yale University
Press, lesson 2, printed page 22 (PDF page 39):
https://drupal.yalebooks.yale.edu/sites/default/files/files/Media/9780300116311_Bom_dia_excerpt.pdf
The examples contrast 2101 with 2100 and 2100001 with 2100000. They establish
when e is suppressed across groups and retained before a round remainder.
The JSON's ordered remainderJoins implement that convention recursively.
Punctuation is not used as an audible disambiguator. -->

<!-- Rule: real/reais and 100 centavos per real. Primary public educational
source: Goiânia municipal education department, Contando o dinheiro do cofrinho:
https://sme.goiania.go.gov.br/conexaoescola/ensino_fundamental/contando-o-dinheiro-do-cofrinho/
Primary public worksheet explicitly writing amounts with e and a decimal comma:
https://educacao.pmp.pr.gov.br/assets/pdf/materiais/8c75e335c48e291b123e618e5907b5e0.pdf
Its 35.27 example is thirty-five reais plus twenty-seven centavos. This
supports the two spoken components. Singular labels are selected only at one;
zero minor components are omitted under this engine's amount contract. -->

<!-- Rule: exact million/billion multiples followed by de reais.
Primary Brazilian editorial style source: Federal Senate Manual de Comunicação,
Dinheiro, whose examples include 2 bilhões de reais:
https://www12.senado.leg.br/manualdecomunicacao/estilos/dinheiro
The numeric input still uses the engine's canonical unsigned minor-unit string;
the COMMA profile does not place decimal punctuation into the spoken text. -->

The generated report compares the actual pinned ICU4J 79.1 results, not an
assumption that the consulted upstream file exactly equals that release.
The chosen register is Brazilian Portuguese. European bilião, dezasseis and
other regional alternatives are outside this canonical profile.

Native questions and 20 generated amounts are in `engine/NUMBERS-REVIEW.md`:
approve milhão/bilhão, conditional e and nested group joins, catorze, real/reais,
centavo/centavos, de reais, and dropping a zero minor component.
