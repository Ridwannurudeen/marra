package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

internal val debitAnchors = listOf("Public bank posted debit ", " to ", " balance ", " end")
internal val parties = listOf("Ada", "Bo Shop Town", "Cy", "Eko")
internal val teachingSamples =
    parties.mapIndexed { i, party ->
        "Public bank posted debit ${(i + 1) * 10} to $party balance ${100 + i * 10} end"
    }

internal fun typing(slots: List<String>, direction: String = "none") =
    obj(
        "version" to "TYPING-A",
        "moneyProfile" to "NGN_DOT",
        "direction" to direction,
        "slots" to slots,
    )

internal val debitTyping = typing(listOf("amount", "counterparty", "balance"), "debit")

class StructureProperties {
    @Test
    fun sampleCountPartitionAndDiscriminatorOccurrenceGuards() {
        rejects("sample-count") { buildStructure(teachingSamples.take(3) + teachingSamples[0]) }
        val sixteen = (0..15).map { "Public institution debit $it end" }
        assertEquals(16, buildStructure(sixteen).array("samples").size)
        rejects("sample-count") { buildStructure(sixteen + "Public institution debit 16 end") }
        rejects("optional-gap") {
            buildStructure(
                teachingSamples.mapIndexed { i, text ->
                    if (i == 0) text.replace("Public bank", "Public optional bank") else text
                },
            )
        }
        val groups =
            partitionSamples(
                array(
                    teachingSamples.map { obj("sender" to "app:com.kite.bank", "text" to it) } +
                        teachingSamples.map {
                            obj(
                                "sender" to "app:com.kite.bank",
                                "text" to it.replace("debit", "credit"),
                            )
                        } +
                        listOf(obj("sender" to "app:com.other.bank", "text" to teachingSamples[0]))
                )
            )
        assertEquals(3, groups.size)
        val debit =
            groups.map(JsonElement::jsonObject).first {
                it.str("sender") == "app:com.kite.bank" &&
                    it.strings("signature") == listOf("debit")
            }
        assertEquals(debitAnchors, buildStructure(debit.strings("samples")).strings("anchors"))
        rejects("discriminator-erased") {
            buildStructure(
                listOf(
                    "Public A X debit 10 end",
                    "Public debit A X 20 end",
                    "Public debit A X 30 end",
                    "Public debit A X 40 end",
                )
            )
        }
    }

    @Test
    fun exhaustiveLcsPairOrdering() {
        val sequences =
            listOf(emptyList<String>()) +
                (1..4).flatMap { length ->
                    (0 until (1 shl length)).map { bits ->
                        (0 until length).map { if (bits and (1 shl it) != 0) "A" else "B" }
                    }
                }
        for (left in sequences) for (right in sequences) {
            val all = mutableListOf<List<Pair<Int, Int>>>()
            fun visit(pairs: List<Pair<Int, Int>>, a: Int, b: Int) {
                all.add(pairs)
                for (i in a until left.size) for (k in b until right.size) if (left[i] == right[k])
                    visit(pairs + (i to k), i + 1, k + 1)
            }
            visit(emptyList(), 0, 0)
            val comparator =
                Comparator<List<Pair<Int, Int>>> { a, b ->
                    var order = b.size.compareTo(a.size)
                    if (order == 0)
                        for (i in a.indices) {
                            order = a[i].first.compareTo(b[i].first)
                            if (order == 0) order = a[i].second.compareTo(b[i].second)
                            if (order != 0) break
                        }
                    order
                }
            assertEquals(all.minWith(comparator), lcsPairs(left, right))
        }
    }

    @Test
    fun permutationsDuplicatesAndTeacherConvergence() {
        fun permutations(values: List<String>): List<List<String>> =
            if (values.isEmpty()) listOf(emptyList())
            else
                values.flatMapIndexed { index, value ->
                    permutations(values.filterIndexed { i, _ -> i != index }).map {
                        listOf(value) + it
                    }
                }
        for (order in permutations(teachingSamples)) {
            val result = buildStructure(order + order[0])
            assertEquals(debitAnchors, result.strings("anchors"))
            assertEquals(4, result.array("samples").size)
            assertEquals(
                "Bo Shop Town",
                result.array("captures")[1].jsonArray[1].jsonPrimitive.content,
            )
        }
        val teachers =
            listOf(listOf("Ada", "Bo", "Cy", "Eko"), listOf("Al", "Baba", "Chika", "Dayo"))
        val hashes =
            teachers.map { names ->
                skeletonHash(
                    buildStructure(
                            names.mapIndexed { i, n ->
                                "Public bank posted debit ${i+1} to $n balance ${i+100} end"
                            }
                        )
                        .strings("anchors")
                )
            }
        assertEquals(hashes[0], hashes[1])
    }

    @Test
    fun everyNumberScalarIsBlanked() {
        var count = 0
        for (cp in 0..0x10ffff) if (category(cp) in listOf("Nd", "Nl", "No")) {
            val token = "X${fromScalars(listOf(cp))}Y"
            val result = buildStructure(parties.map { "Public bank notice $token to $it end" })
            assertEquals(listOf("Public bank notice ", " to ", " end"), result.strings("anchors"))
            assertTrue(
                result.array("captures").all { it.jsonArray[0].jsonPrimitive.content == token }
            )
            assertFalse(hasNumber(serialize(result.strings("anchors"))))
            rejects("number-literal") { serialize(listOf("Public bank notice $token ", " end")) }
            count++
        }
        assertTrue(count > 1000)
    }

    @Test
    fun numberBlankingAtEveryPosition() {
        for (number in
            listOf(
                "0",
                "A7",
                "XX**12",
                "١٢",
                "۱۲",
                "१२",
                "１２",
                "𝟙𝟚",
                "²",
                "①",
                "Ⅻ",
                "½",
            )) for (position in 0..5) {
            val samples =
                teachingSamples.map {
                    val tokens = it.split(' ').toMutableList()
                    tokens.add(position, "fixed$number")
                    tokens.joinToString(" ")
                }
            val built = buildStructure(samples)
            assertFalse(built.strings("anchors").any(::hasNumber))
            assertTrue(
                built.array("captures").all { row ->
                    row.jsonArray.any { it.jsonPrimitive.content.contains("fixed$number") }
                }
            )
        }
    }

    @Test
    fun canonicalRoundTripsAllEdges() {
        val fragments =
            listOf(
                "Café",
                "👩‍💻",
                "🇳🇬",
                "किरण",
                "Straße",
                "İ",
                "العربية",
                "a\u200bb",
                "[]{}\\.*+?^$()|",
            )
        for (seed in 0..255) {
            val literal =
                fragments[seed % fragments.size] + fragments[(seed * 7 + 2) % fragments.size]
            val anchors = mutableListOf("Public bank $literal ", " middle $literal ", " closing")
            if (seed % 4 in listOf(1, 3)) {
                anchors[0] = " " + anchors[0]
                anchors.add(0, "")
            }
            if (seed % 4 in listOf(2, 3)) {
                anchors[anchors.lastIndex] += " "
                anchors.add("")
            }
            val wire = serialize(anchors)
            assertEquals(anchors, parseCanonical(wire))
            assertEquals(anchors, parseCanonical(utf8(wire)))
            assertEquals(wire, serialize(parseCanonical(wire)))
            assertFalse(hasNumber(wire))
        }
    }

    @Test
    fun completeLexiconSafety() {
        for ((role, entries) in DISCRIMINATORS) for (entry in entries) {
            assertTrue(role in detectDiscriminators(entry).strings("roles"))
            if (role == "otp") {
                assertTrue(isOtp("$entry 123456"))
                rejects("otp") {
                    buildStructure(listOf("10", "20", "30", "40").map { "$entry $it" })
                }
                assertEquals(
                    entry.split(' ').indices.toList(),
                    detectDiscriminators(entry).ints("tokenIndices"),
                )
            }
        }
        for (word in
            listOf(
                "mot",
                "de",
                "passe",
                "lambar",
                "sirri",
                "kalmar",
                "tabbatarwa",
                "mot de passe:",
            )) assertFalse(isOtp(word))
        for (word in listOf("Drake", "Unpaid", "unpaid.shop")) assertEquals(
            emptyList<String>(),
            detectDiscriminators(word).strings("roles"),
        )
        assertTrue("account" in PUBLIC_WORDS)
        assertFalse("taluvin" in PUBLIC_WORDS)
    }

    @Test
    fun auditDuplicateVetoUsesWholeFoldedTokens() {
        for ((verified, duplicate) in listOf("Kigali" to "Kigali", "Kigali" to "KIGALI", "Stra\u00dfe" to "STRASSE")) {
            val samples = listOf(10, 20, 30, 40).map { "Bank of $verified debit $it branch $duplicate end" }
            rejects("audit") { buildStructure(samples, listOf("Bank of $verified")) }
        }
        for (duplicate in listOf("Kigali,", "Kigalina")) {
            val samples = listOf(10, 20, 30, 40).map { "Bank of Kigali debit $it branch $duplicate end" }
            val result = buildStructure(samples, listOf("Bank of Kigali"))
            assertTrue(result.strings("anchors").any { "Kigali" in it })
            assertTrue(result.array("captures").all { row -> JsonPrimitive(duplicate) in row.jsonArray })
        }
    }

    @Test
    fun literalOccurrenceMappingsAndMalformedVerifiedNames() {
        val initial = buildStructure(teachingSamples)
        for (token in
            initial.array("literalTokens").map(JsonElement::jsonObject)) for (occurrence in
            token.array("occurrences").map(JsonElement::jsonObject)) assertEquals(
            token.str("text"),
            fromScalars(
                scalarValues(initial.strings("samples")[occurrence.int("sampleIndex")])
                    .subList(occurrence.int("start"), occurrence.int("end"))
            ),
        )
        rejects("sender-name") { buildStructure(teachingSamples, listOf("Invalid7")) }
    }
}
