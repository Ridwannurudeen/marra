package xyz.marra.android.data

import org.junit.Assert.*
import org.junit.Test

class RemoteTeachingPolicyTest {
    @Test fun evaluatesPublicBlocklistOnlyLocally() {
        val policy = parseTeachingPolicy("true", "[\"sms-id:KITE\",\"app:example.bank\"]")
        assertFalse(policy.allows("sms-id:KITE"))
        assertTrue(policy.allows("sms-id:CEDAR"))
        assertTrue(policy.allows(null))
    }
    @Test fun disabledAndMalformedPoliciesNeverEnableTeaching() {
        assertFalse(parseTeachingPolicy("false", "[]").allows("sms-id:KITE"))
        assertThrows(IllegalArgumentException::class.java) { parseTeachingPolicy("yes", "[]") }
        assertThrows(Exception::class.java) { parseTeachingPolicy("true", "{}") }
        assertThrows(Exception::class.java) { parseTeachingPolicy("true", "[\"+12345678901\"]") }
        assertThrows(IllegalArgumentException::class.java) { parseTeachingPolicy("true", "[\"sms-id:KITE\",\"sms-id:KITE\"]") }
    }
}
