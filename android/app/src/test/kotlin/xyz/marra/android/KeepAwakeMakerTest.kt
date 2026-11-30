package xyz.marra.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class KeepAwakeMakerTest {
    @Test fun xiaomiFamilyMatchesEitherFieldIgnoringCaseAndSurroundingWords() {
        for (maker in listOf("XIAOMI", "Redmi", "POCO")) {
            assertEquals("xiaomi", keepAwakeMaker("$maker Corporation", "unknown"))
            assertEquals("xiaomi", keepAwakeMaker("unknown", "$maker phone"))
        }
        assertEquals("xiaomi", keepAwakeMaker("other OPPO", "Redmi"))
    }

    @Test fun otherRestrictedMakersMatchEitherFieldIgnoringCase() {
        for (maker in listOf("TECNO MOBILE LIMITED", "Infinix", "itel", "OPPO", "realme",
            "OnePlus", "vivo", "iQOO", "Huawei", "HONOR")) {
            assertEquals("other", keepAwakeMaker(maker, "unknown"))
            assertEquals("other", keepAwakeMaker("unknown", maker))
        }
    }

    @Test fun ordinaryAndEmptyMakersNeedNoExtraStep() {
        assertNull(keepAwakeMaker("Google", "google"))
        assertNull(keepAwakeMaker("Samsung", "samsung"))
        assertNull(keepAwakeMaker("", ""))
    }
}
