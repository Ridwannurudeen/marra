package xyz.marra.p1

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

class DeviceSerialPrivacyTest {
    @Test fun gateReceiptsRedactEveryDeviceSerial() {
        for (name in listOf("TeachingGateTest.kt", "P1GateTest.kt")) {
            val source = File("src/androidTest/kotlin/xyz/marra/p1/$name").readText()
            val serialFields = Regex("""put\s*\(\s*"serial"\s*,\s*([^)]*)\)""").findAll(source).toList()
            assertTrue("$name must record a redacted serial field", serialFields.isNotEmpty())
            assertTrue("$name must redact every receipt serial", serialFields.all { it.groupValues[1].trim() == "\"redacted\"" })
        }
    }
}
